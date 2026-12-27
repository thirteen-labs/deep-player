import { useScanProgressStore } from '@/stores/scan-progress-store';
import { readMediaMetadataBatch } from '@/lib/metadata';
import { generateVideoThumbnails } from '@/lib/library/thumbnails';
import { mapLimit } from '@/utils/async';
import type { FolderMediaType, Track } from '@/lib/db/schema';
import { loadPendingEnrichmentBatch, upsertTracks } from './indexer';
import { publishPatch } from './publish';
import { readFileSize } from './discovery';

/** Starting concurrency for metadata extraction (tune per device). */
const METADATA_CONCURRENCY = 4;
/** Bounded size stats, computed once for rows that did not reuse a stored size. */
const SIZE_CONCURRENCY = 16;
/** Rows enriched per batch so first paint is never held up by tags or thumbnails. */
export const ENRICHMENT_BATCH_SIZE = 100;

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

/**
 * Deferred enrichment stage. Runs after essential discovery rows are already
 * indexed and published, so tag reads, thumbnail generation and file size
 * stats never delay first visible results. Processes small keyset batches and
 * publishes each one incrementally. Rows left with metadataStatus = 0 by a
 * cancelled run are picked up automatically on the next scan.
 */
export async function enrichPendingRows(
  mediaType: FolderMediaType,
  shouldCancel: () => boolean = () => false,
): Promise<void> {
  let afterId: string | null = null;

  for (;;) {
    if (shouldCancel()) return;
    const batch = await loadPendingEnrichmentBatch(
      mediaType,
      afterId,
      ENRICHMENT_BATCH_SIZE,
    );
    if (batch.length === 0) return;
    afterId = batch[batch.length - 1].id;

    const needSize = batch.filter((track) => track.size <= 0 && track.uri);
    if (needSize.length > 0) {
      await mapLimit(
        needSize,
        SIZE_CONCURRENCY,
        async (track) => {
          track.size = readFileSize(track.uri);
        },
        () => !shouldCancel(),
      );
    }
    if (shouldCancel()) return;

    await enrichChanged(mediaType, batch, shouldCancel);
    if (shouldCancel()) return;

    await upsertTracks(batch);
    await publishPatch(batch.map((track) => track.id));
  }
}
