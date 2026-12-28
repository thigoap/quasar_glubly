import { computed, type ComputedRef } from 'vue';
import { t } from '@/i18n';
import { useSyncStore } from '@/stores/sync';

export interface SyncPresentation {
  label: string;
  icon: string;
  color: string;
  spinning: boolean;
}

/** Maps the synchronization state to a localized label and icon. */
export function useSyncPresentation(): ComputedRef<SyncPresentation> {
  const sync = useSyncStore();
  return computed(() => {
    switch (sync.state) {
      case 'syncing':
        return { label: t('sync.syncing'), icon: 'sync', color: 'primary', spinning: true };
      case 'synced':
        return { label: t('sync.synced'), icon: 'cloud_done', color: 'positive', spinning: false };
      case 'offline':
        return {
          label: t('sync.offline'),
          icon: 'cloud_off',
          color: 'warning',
          spinning: false,
        };
      case 'auth_expired':
        return {
          label: t('sync.auth_expired'),
          icon: 'lock_outline',
          color: 'warning',
          spinning: false,
        };
      case 'error':
        return {
          label: t('sync.error'),
          icon: 'sync_problem',
          color: 'negative',
          spinning: false,
        };
      case 'guest':
        return {
          label: t('sync.guest'),
          icon: 'person_outline',
          color: 'grey-7',
          spinning: false,
        };
      default:
        return { label: t('sync.guest'), icon: 'cloud_queue', color: 'grey-7', spinning: false };
    }
  });
}
