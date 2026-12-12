import { ArrowRightUpIcon } from '@solar-icons/react-native/linear/arrow-right-up';
import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import type { StyleProp, ViewStyle } from 'react-native';

import { IconSize } from '@/constants/typography';
import type { Folder as LibraryFolder } from '@/lib/db/schema';

import { InfoRow } from './info-row';
import { ThemedIcon, type AppIcon } from './themed-icon';

type FolderRowProps = {
  folder: LibraryFolder;
  /** Override the default "Music" / "Video" subtitle. */
  subtitle?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Icon that represents a folder or generated smart list. */
export function folderIcon(folder: LibraryFolder): AppIcon {
  if (folder.smartlistType === 'series') return StarsIcon;
  if (folder.mediaType === 'video') return VideoLibraryIcon;
  return folder.kind === 'smartlist' ? MusicNoteIcon : FolderIcon;
}

/** Right-aligned marker for a smart folder/list. */
export function SmartIndicator() {
  return <ThemedIcon icon={ArrowRightUpIcon} size={IconSize.md} color="textSecondary" />;
}

/** A library folder/smartlist row. */
export function FolderRow({ folder, subtitle, onPress, style }: FolderRowProps) {
  const isVideo = folder.mediaType === 'video';

  return (
    <InfoRow
      label={folder.name}
      subtitle={subtitle ?? (isVideo ? 'Video' : 'Music')}
      value={folder.kind === 'smartlist' ? <SmartIndicator /> : undefined}
      valueColor="textSecondary"
      icon={folderIcon(folder)}
      onPress={onPress}
      style={style}
    />
  );
}
