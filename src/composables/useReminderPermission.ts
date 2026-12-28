import { useQuasar } from 'quasar';
import { t } from '@/i18n';
import { getNotificationScheduler } from '@/services/notifications';

/**
 * Gracefully requests local notification permission:
 * 1. Explains why notifications are needed before triggering the system prompt.
 * 2. Requests the platform permission (web Notification API or Capacitor native).
 * 3. Reports denied/unsupported states with friendly pt-BR feedback.
 */
export function useReminderPermission() {
  const $q = useQuasar();

  async function ensurePermission(): Promise<boolean> {
    const scheduler = await getNotificationScheduler();
    const current = await scheduler.getPermission();

    if (current === 'granted') return true;

    if (current === 'unsupported') {
      $q.notify({
        type: 'info',
        message: t('notifications.permission_unsupported'),
        multiLine: true,
      });
      return false;
    }

    if (current === 'denied') {
      $q.dialog({
        title: t('notifications.permission_denied_title'),
        message: t('notifications.permission_denied'),
        ok: { label: t('common.ok'), unelevated: true, color: 'primary' },
      });
      return false;
    }

    const confirmed = await new Promise<boolean>((resolve) => {
      $q.dialog({
        title: t('notifications.permission_title'),
        message: t('notifications.permission_message'),
        persistent: true,
        cancel: { label: t('notifications.permission_later'), flat: true, color: 'primary' },
        ok: { label: t('notifications.permission_allow'), unelevated: true, color: 'primary' },
      })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false));
    });
    if (!confirmed) return false;

    const result = await scheduler.requestPermission();
    if (result === 'granted') return true;

    if (result === 'unsupported') {
      $q.notify({
        type: 'info',
        message: t('notifications.permission_unsupported'),
        multiLine: true,
      });
    } else {
      $q.notify({
        type: 'warning',
        message: t('notifications.permission_denied'),
        multiLine: true,
        timeout: 5000,
      });
    }
    return false;
  }

  return { ensurePermission };
}
