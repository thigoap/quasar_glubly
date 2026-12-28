/**
 * Tiny event bus used to decouple stores from coordinators without circular imports.
 *
 * - `requestSync()` asks the sync coordinator to push/pull pending changes.
 * - `requestReminderRefresh()` asks the reminder coordinator to recompute local
 *   notifications from the current preferences and hydration state.
 */
type Listener = () => void;

const syncListeners = new Set<Listener>();
const reminderListeners = new Set<Listener>();

export function requestSync(): void {
  for (const listener of syncListeners) listener();
}

export function onSyncRequested(listener: Listener): () => void {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

export function requestReminderRefresh(): void {
  for (const listener of reminderListeners) listener();
}

export function onReminderRefreshRequested(listener: Listener): () => void {
  reminderListeners.add(listener);
  return () => reminderListeners.delete(listener);
}
