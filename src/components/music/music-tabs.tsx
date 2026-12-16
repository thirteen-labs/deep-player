import { AlbumIcon } from '@solar-icons/react-native/linear/album';
import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { UserIcon } from '@solar-icons/react-native/linear/user';

import { CategoryPills, type CategoryPillOption } from '@/components/ui';

export type MusicSection = 'songs' | 'playlists' | 'albums' | 'artists' | 'favorites';

const SECTIONS: readonly CategoryPillOption<MusicSection>[] = [
  { value: 'songs', label: 'Songs', icon: MusicNoteIcon },
  { value: 'playlists', label: 'Playlists', icon: PlaylistIcon },
  { value: 'albums', label: 'Albums', icon: AlbumIcon },
  { value: 'artists', label: 'Artists', icon: UserIcon },
  { value: 'favorites', label: 'Favorites', icon: HeartIcon },
];

type MusicTabsProps = {
  value: MusicSection;
  onValueChange: (section: MusicSection) => void;
};

/** Icon category pills that switch the Music library section. */
export function MusicTabs({ value, onValueChange }: MusicTabsProps) {
  return (
    <CategoryPills
      options={SECTIONS}
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel="Music categories"
      scrollable
    />
  );
}
