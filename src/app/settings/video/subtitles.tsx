import { settingsScreen } from '@/components/settings/route-factories';

/** Subtitle language, appearance and timing (spec §4.4). */
export default settingsScreen({
  title: 'Subtitles',
  subtitle: 'Language, appearance and timing',
  route: '/settings/video/subtitles',
  section: 'video',
});
