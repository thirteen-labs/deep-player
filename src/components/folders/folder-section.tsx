import { useMemo } from 'react';

import {
  CollectionList,
  EmptyState,
  folderIcon,
  LoadingState,
  SectionCard,
  SmartIndicator,
} from '@/components/ui';
import type { CollectionItem } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { Folder, FolderTrackRow, Track } from '@/lib/db/schema';
import { resolveFolderTracks } from '@/utils/folder-tracks';
import { formatBytes, formatDurationMs } from '@/utils/format';

type FolderSectionProps = {
  title: string;
  subtitle?: string;
  folders: Folder[];
  counts: Map<string, number>;
  /** Optional library data used to show a representative thumbnail per folder. */
  tracks?: Track[];
  folderTracks?: FolderTrackRow[];
  unit: 'tracks' | 'videos';
  emptyMessage: string;
  emptyDescription?: string;
  isLoading?: boolean;
  /** Tile columns on wide phones; the Folders screen passes 1 or 2 (§5). */
  columns?: number;
  onOpen: (id: string) => void;
};

/** One titled group of folders/smartlists, shared by every folder category. */
export function FolderSection({
  title,
  subtitle,
  folders,
  counts,
  tracks = [],
  folderTracks = [],
  unit,
  emptyMessage,
  emptyDescription,
  isLoading = false,
  columns,
  onOpen,
}: FolderSectionProps) {
  const items = useMemo<CollectionItem[]>(
    () =>
      folders.map((folder) => {
        const resolved = resolveFolderTracks(folder, tracks, folderTracks);
        const count = counts.get(folder.id) ?? 0;
        const bytes = resolved.reduce((sum, track) => sum + (track.size ?? 0), 0);
        const durationMs = resolved.reduce((sum, track) => sum + Math.max(0, track.durationMs ?? 0), 0);
        const parts = [`${count} ${unit}`];
        if (durationMs > 0) parts.push(formatDurationMs(durationMs));
        if (bytes > 0) parts.push(formatBytes(bytes));
        return {
          key: folder.id,
          label: folder.name,
          subtitle: parts.join(' · '),
          value: folder.smartlistType ? <SmartIndicator /> : undefined,
          icon: folderIcon(folder),
          artworkUri: resolved.find((track) => track.artworkUri)?.artworkUri ?? null,
          onPress: () => onOpen(folder.id),
        };
      }),
    [folders, counts, folderTracks, tracks, unit, onOpen],
  );

  return (
    <SectionCard title={title} subtitle={subtitle} flush padding={Spacing.half} gap={Spacing.half}>
      {isLoading ? <LoadingState message={`Loading ${title.toLowerCase()}…`} /> : null}
      {!isLoading && folders.length > 0 ? (
        <CollectionList items={items} columns={columns} embedded />
      ) : null}
      {!isLoading && folders.length === 0 ? (
        <EmptyState message={emptyMessage} description={emptyDescription} />
      ) : null}
    </SectionCard>
  );
}
