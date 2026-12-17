import { useScanProgressStore } from '@/stores/scan-progress-store';
import { readMediaMetadataBatch } from '@/lib/metadata';
import { generateVideoThumbnails } from '@/lib/library/thumbnails';
import type { FolderMediaType, Track } from '@/lib/db/schema';

/** Starting concurrency for metadata extraction (tune per device). */
const METADATA_CONCURRENCY = 4;

/**
 * Fills artist/album/artwork for new/changed files using bounded metadata
 * extraction and (for video) thumbnail generation. Mutates the passed tracks
 * in place. Returns the number of thumbnails generated.
 */
export async function enrichChanged(
  mediaType: FolderMediaType,
  changed: Track[],
  shouldCancel: () => boolean = () => false,
): Promise<void> {
  if (changed.length === 0) return;

  const report = useScanProgressStore.getState().update;

  report({ phase: 'tagging' });
  const extracted = await readMediaMetadataBatch(
    changed.map((track) => track.uri),
    METADATA_CONCURRENCY,
  );
  for (const track of changed) {
    const meta = extracted.get(track.uri);
    if (!meta) {
      track.metadataStatus = 2;
      continue;
    }
    track.title = meta.title || track.title;
    track.artist = meta.artist ?? track.artist;
    track.album = meta.album ?? track.album;
    track.albumArtist = meta.albumArtist ?? track.albumArtist;
    track.genre = meta.genre ?? track.genre;
    track.durationMs = track.durationMs || meta.durationMs || 0;
    track.mimeType = meta.mimeType ?? track.mimeType;
    track.artworkUri = meta.artworkUri ?? track.artworkUri;
    track.metadataStatus = 1;
  }

  if (mediaType === 'video' && !shouldCancel()) {
    // Only fill gaps: embedded artwork (nexa metadata) always wins, and
    // unchanged videos already carry their stored artwork above.
    const needsThumbnail = changed.filter((track) => !track.artworkUri);
    if (needsThumbnail.length > 0) {
      report({ phase: 'thumbnails' });
      const thumbnails = await generateVideoThumbnails(needsThumbnail);
      for (const track of needsThumbnail) {
        const thumbnailUri = thumbnails.get(track.id);
        if (thumbnailUri && !track.artworkUri) track.artworkUri = thumbnailUri;
      }
    }
  }
}
