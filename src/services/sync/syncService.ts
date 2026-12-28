import {
  EPOCH_ISO,
  META_LAST_SYNCED_AT,
  META_PREFER_REMOTE_PREFS,
} from '@/services/local/localStore';
import {
  GUEST_OWNER_ID,
  type Preferences,
  type RemoteWaterEntryRow,
  type SyncResult,
  type WaterEntry,
} from '@/types/models';
import {
  fromRemoteEntryRow,
  fromRemoteReminders,
  toPreferencesPayload,
  toProfilePayload,
  toRemoteEntryRow,
} from './mappers';
import { AuthExpiredError, type SyncBackend, type SyncLocalRepository } from './types';

const PUSH_CHUNK_SIZE = 100;

export interface SyncNowOptions {
  /** Authenticated Supabase user id, or null for guest mode. */
  userId: string | null;
  /** Allows tests to simulate connectivity. Defaults to true. */
  isOnline?: boolean;
}

/** Parses an ISO timestamp to epoch milliseconds; invalid values sort first. */
function timeValue(iso: string | null | undefined): number {
  if (!iso) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

function maxIso(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return timeValue(b) > timeValue(a) ? b : a;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

function isAuthError(error: unknown): boolean {
  return (
    error instanceof AuthExpiredError ||
    (typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      (error as { name?: string }).name === 'AuthExpiredError')
  );
}

/**
 * Pulls account preferences/profile from the remote, pushes pending local
 * entries, then pulls and merges remote entries.
 *
 * Merge rules (last-write-wins without duplicates):
 * - Records are upserted by their client-generated UUID, so retries are idempotent.
 * - Remote rows updated since the last sync watermark are merged by id.
 * - Synced local rows yield to remote rows with an equal or newer client timestamp.
 * - Pending local rows are kept when their client timestamp is newer than the remote one.
 * - Deletions are soft deletes (tombstones) synced like any other update.
 * - Preferences: the account's remote preferences are adopted unless local has
 *   unsynced changes at least as new as the remote version. A fresh guest
 *   migration yields to existing remote preferences of the account.
 */
export async function syncNow(
  options: SyncNowOptions,
  local: SyncLocalRepository,
  backend: SyncBackend,
): Promise<SyncResult> {
  const { userId } = options;
  if (!userId) {
    return { outcome: 'guest', pushedEntries: 0, pulledEntries: 0 };
  }
  if (options.isOnline === false) {
    return { outcome: 'offline', pushedEntries: 0, pulledEntries: 0 };
  }

  let pushedEntries = 0;
  let pulledEntries = 0;

  try {
    // --- Preferences & profile -------------------------------------------------
    const [remoteProfile, remotePreferences, localPreferences, preferRemoteMeta] =
      await Promise.all([
        backend.fetchProfile(userId),
        backend.fetchPreferences(userId),
        local.getPreferences(),
        local.getMeta(META_PREFER_REMOTE_PREFS),
      ]);

    if (localPreferences) {
      const preferRemote = preferRemoteMeta === '1';
      const localPrefs: Preferences =
        localPreferences.ownerId === userId
          ? localPreferences
          : { ...localPreferences, ownerId: userId, dirty: true };
      const remoteUpdatedAt = maxIso(
        remotePreferences?.updated_at ?? null,
        remoteProfile?.updated_at ?? null,
      );
      // A profile row may exist from the sign-up trigger without preferences yet,
      // so only a remote preferences row counts as an existing remote state.
      const hasRemotePreferences = remotePreferences !== null;

      const shouldPushLocal =
        !hasRemotePreferences ||
        (!preferRemote &&
          localPrefs.dirty &&
          remoteUpdatedAt !== null &&
          timeValue(remoteUpdatedAt) <= timeValue(localPrefs.updatedAt));

      if (shouldPushLocal) {
        await backend.upsertProfile(toProfilePayload(localPrefs));
        await backend.upsertPreferences(toPreferencesPayload(localPrefs));

        const latest = await local.getPreferences();
        if (latest && latest.updatedAt === localPreferences.updatedAt) {
          await local.putPreferences({ ...localPrefs, ownerId: userId, dirty: false });
        }
        if (preferRemote) await local.setMeta(META_PREFER_REMOTE_PREFS, '0');
      } else if (remotePreferences) {
        const adopted: Preferences = {
          ...localPrefs,
          ownerId: userId,
          displayName: remoteProfile?.display_name ?? localPrefs.displayName,
          dailyGoalMl: remotePreferences.daily_goal_ml,
          onboardingCompleted:
            remoteProfile?.onboarding_completed ?? localPrefs.onboardingCompleted,
          theme: remotePreferences.theme,
          reminders: fromRemoteReminders(remotePreferences),
          timezone: remoteProfile?.timezone ?? localPrefs.timezone,
          updatedAt: remoteUpdatedAt ?? remotePreferences.updated_at,
          dirty: false,
        };
        const latest = await local.getPreferences();
        if (latest && latest.updatedAt === localPreferences.updatedAt) {
          await local.putPreferences(adopted);
        }
        if (preferRemote) await local.setMeta(META_PREFER_REMOTE_PREFS, '0');
      }
    }

    // --- Push pending entries --------------------------------------------------
    const entries = await local.getEntries();
    const pending = entries.filter(
      (entry) =>
        (entry.syncStatus !== 'synced' || entry.ownerId !== userId) &&
        (entry.ownerId === userId || entry.ownerId === GUEST_OWNER_ID),
    );

    for (const batch of chunk(pending, PUSH_CHUNK_SIZE)) {
      const rows: RemoteWaterEntryRow[] = batch.map((entry) =>
        toRemoteEntryRow({ ...entry, ownerId: userId }, userId),
      );
      await backend.upsertEntries(rows);
      pushedEntries += rows.length;

      // Re-read local state so concurrent edits made during the push stay pending.
      const freshEntries = await local.getEntries();
      const freshById = new Map(freshEntries.map((entry) => [entry.id, entry]));
      const confirmed: WaterEntry[] = [];
      for (const pushed of batch) {
        const current = freshById.get(pushed.id);
        if (
          current &&
          current.updatedAt === pushed.updatedAt &&
          current.deletedAt === pushed.deletedAt &&
          current.amountMl === pushed.amountMl
        ) {
          confirmed.push({ ...current, ownerId: userId, syncStatus: 'synced' });
        }
      }
      if (confirmed.length > 0) await local.putEntries(confirmed);
    }

    // --- Pull remote entries since the last watermark -------------------------
    const since = (await local.getMeta(META_LAST_SYNCED_AT)) ?? EPOCH_ISO;
    const remoteEntries = await backend.fetchEntriesSince(userId, since);

    if (remoteEntries.length > 0) {
      let newestRemoteTimestamp = since;
      const localById = new Map((await local.getEntries()).map((entry) => [entry.id, entry]));
      const merged: WaterEntry[] = [];

      for (const row of remoteEntries) {
        const rowUpdatedAt = row.updated_at ?? row.client_updated_at;
        if (timeValue(rowUpdatedAt) > timeValue(newestRemoteTimestamp)) {
          newestRemoteTimestamp = rowUpdatedAt;
        }

        const incoming = fromRemoteEntryRow(row, userId);
        const existing = localById.get(row.id);

        if (!existing) {
          merged.push(incoming);
          pulledEntries += 1;
          continue;
        }

        const incomingWins =
          existing.syncStatus === 'synced'
            ? timeValue(incoming.updatedAt) >= timeValue(existing.updatedAt)
            : timeValue(incoming.updatedAt) > timeValue(existing.updatedAt);

        if (incomingWins) {
          const changed =
            incoming.amountMl !== existing.amountMl ||
            incoming.consumedAt !== existing.consumedAt ||
            incoming.deletedAt !== existing.deletedAt ||
            incoming.updatedAt !== existing.updatedAt;
          merged.push(incoming);
          if (changed) pulledEntries += 1;
        }
      }

      if (merged.length > 0) await local.putEntries(merged);
      if (timeValue(newestRemoteTimestamp) > timeValue(since)) {
        await local.setMeta(META_LAST_SYNCED_AT, newestRemoteTimestamp);
      }
    }

    return { outcome: 'synced', pushedEntries, pulledEntries };
  } catch (error) {
    if (isAuthError(error)) {
      return {
        outcome: 'auth_expired',
        pushedEntries,
        pulledEntries,
        message: error instanceof Error ? error.message : 'Session expired',
      };
    }
    return {
      outcome: 'error',
      pushedEntries,
      pulledEntries,
      message: error instanceof Error ? error.message : 'Unknown synchronization error',
    };
  }
}
