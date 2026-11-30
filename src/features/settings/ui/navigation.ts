import { router } from 'expo-router';

/** Opens the global offline settings search from any settings surface. */
export function openSettingsSearch(): void {
  router.push('/settings/search' as never);
}
