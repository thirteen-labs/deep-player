import { BackupSettings } from '@/components/settings';
import { settingsScreen } from '@/components/settings/route-factories';

export default settingsScreen({
  title: 'Backup & restore',
  subtitle: 'Portable, local JSON settings backups',
  route: '/settings/storage/backup',
  section: 'storage',
  children: <BackupSettings />,
});
