import { defineBoot } from '#q-app';
import { initApp } from '@/services/session/sessionManager';

/**
 * Loads local data, restores the Supabase session, wires synchronization and
 * schedules local reminders before the first screen is rendered.
 */
export default defineBoot(async () => {
  await initApp();
});
