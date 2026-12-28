/**
 * SQLite paged read path for flat library lists.
 *
 * One lightweight (id, sortKey) snapshot is built per query generation. Exact
 * ordering uses the same comparator as media-query.service.ts, because SDK 58
 * expo-sqlite has no custom collation API. Pages then fetch full rows by ID.
 * It reads the local SQLite index only and never touches the filesystem.
 */
import type { SQLiteBindValue, SQLiteStatement } from 'expo-sqlite';

import { enqueueDbTask } from '@/lib/db/queue';
import { getDb } from '@/lib/db/schema';
import { getInvalidationEpoch } from '@/lib/db/invalidation';
import { flushPlaybackCacheToDb } from '@/lib/db/store';
import { publicTracksFrom } from '@/lib/vault/vault-paths';
import { perfTime } from '@/lib/perf';

import type {
  MediaFilter,
  MediaItem,
  MediaListContext,
  MediaSortField,
  MediaType,
  SortConfig,
} from '../types';
import { applyMediaFilter, matchesNormalizedQuery } from './media-query.service';

export const PAGED_PAGE_SIZE = 100;
export const MAX_PAGED_ROWS = 2000;
const CHUNK_SIZE = 500;
const OVERSCAN_FACTOR = 3;
const SCAN_WINDOW_SIZE = PAGED_PAGE_SIZE * OVERSCAN_FACTOR;
const MAX_STATEMENTS = 8;
const MAX_SNAPSHOTS = 8;

export type PagedMediaQuery = {
  mediaType: MediaType;
  sort?: SortConfig;
  filter?: MediaFilter;
  search?: string;
  /** Optional override; SQLite vaultFolders is the cold start source of truth. */
  vaultKeys?: readonly string[];
  context?: MediaListContext;
  limit?: number;
  offset?: number;
};

/** Raw provider columns needed for exact sort, filter and search parity. */
export type SortKeyRow = {
  id: string;
  title: string;
  filename: string | null;
  uri: string;
  artist: string;
  album: string;
  albumArtist: string;
  genre: string;
  mimeType: string | null;
  mediaType: string;
  favorite: number;
  durationMs: number;
  size: number;
  addedAt: number;
  dateModified: number;
  width: number;
  height: number;
  lastPlayedAt: number | null;
  playCount: number | null;
  positionMs: number | null;
};

export type MediaPage = {
  items: MediaItem[];
  total: number;
  nextOffset: number;
  hasMore: boolean;
};

type OrderedSnapshot = {
  orderedIds: string[];
  total: number;
};

const statements = new Map<string, SQLiteStatement>();
const snapshots = new Map<string, OrderedSnapshot>();
let snapshotEpoch = -1;
let cachedVaultEpoch = -1;
let cachedVaultKeys: string[] | null = null;
let nextContextId = 1;
const contextIds = new WeakMap<MediaListContext, number>();

function normalize(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function fileName(uri: string): string {
  const clean = uri.split(/[?#]/, 1)[0];
  return decodeURIComponent(clean.split('/').pop() ?? clean);
}

function compareValues(a: string | number | undefined, b: string | number | undefined): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'string' && typeof b === 'string') return a.localeCompare(b);
  return Number(a) - Number(b);
}

/** Derives the exact key used by sortValue in media-query.service.ts. */
export function sortKeyFor(
  field: MediaSortField,
  row: SortKeyRow,
  context: MediaListContext = {},
): string | number | undefined {
  switch (field) {
    case 'title':
      return normalize(row.title || fileName(row.uri));
    case 'artist':
      return normalize(row.artist || row.albumArtist);
    case 'album':
      return normalize(row.album);
    case 'duration':
      return row.durationMs;
    case 'dateAdded':
      return row.addedAt;
    case 'dateModified':
      return row.dateModified ?? row.addedAt;
    case 'lastPlayedAt':
      return context.lastPlayedAt?.[row.id] ?? row.lastPlayedAt ?? 0;
    case 'playCount':
      return context.playCounts?.[row.id] ?? row.playCount ?? 0;
    case 'size':
      return row.size;
    case 'resolution':
      return row.width && row.height ? row.width * row.height : undefined;
    default:
      return undefined;
  }
}

/** Applies the exact sortMedia comparator with decorate-sort-undecorate. */
function sortKeyRows(
  rows: SortKeyRow[],
  sort: SortConfig | undefined,
  context: MediaListContext,
): SortKeyRow[] {
  if (!sort) return [...rows].sort((a, b) => a.id.localeCompare(b.id));
  if (sort.field === 'favoritesFirst') {
    const decorated = rows.map((row) => ({ row, title: normalize(row.title) }));
    decorated.sort((a, b) => {
      const favorites = Number(b.row.favorite) - Number(a.row.favorite);
      if (favorites !== 0) return favorites;
      return compareValues(a.title, b.title) || a.row.id.localeCompare(b.row.id);
    });
    return decorated.map(({ row }) => row);
  }
  const direction = sort.direction === 'desc' ? -1 : 1;
  const decorated = rows.map((row) => ({ row, key: sortKeyFor(sort.field, row, context) }));
  decorated.sort((a, b) => {
    const primary = compareValues(a.key, b.key);
    if (primary !== 0) return primary * direction;
    return a.row.id.localeCompare(b.row.id);
  });
  return decorated.map(({ row }) => row);
}

async function loadVaultKeysFromDb(): Promise<string[]> {
  return enqueueDbTask(async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<{ folderKey: string }>('SELECT folderKey FROM vaultFolders');
    return rows.map((row) => row.folderKey);
  });
}

function resetSnapshotsForEpoch(epoch: number): void {
  if (epoch === snapshotEpoch) return;
  snapshots.clear();
  snapshotEpoch = epoch;
  cachedVaultKeys = null;
  cachedVaultEpoch = -1;
}

async function vaultKeysFor(
  epoch: number,
  explicit: readonly string[] | undefined,
): Promise<readonly string[]> {
  if (explicit !== undefined) return explicit;
  if (cachedVaultEpoch === epoch && cachedVaultKeys) return cachedVaultKeys;
  const keys = await loadVaultKeysFromDb();
  if (getInvalidationEpoch() === epoch) {
    cachedVaultEpoch = epoch;
    cachedVaultKeys = keys;
  }
  return keys;
}

function contextCacheKey(context: MediaListContext | undefined): number {
  if (!context) return 0;
  const existing = contextIds.get(context);
  if (existing !== undefined) return existing;
  const id = nextContextId;
  nextContextId += 1;
  contextIds.set(context, id);
  return id;
}

async function runPrepared<T>(sql: string, params: SQLiteBindValue[]): Promise<T[]> {
  return enqueueDbTask(async () => {
    const db = await getDb();
    let prepared = statements.get(sql);
    if (!prepared) {
      if (statements.size >= MAX_STATEMENTS) {
        const oldestKey = statements.keys().next().value;
        if (oldestKey !== undefined) {
          const oldest = statements.get(oldestKey);
          statements.delete(oldestKey);
          await oldest?.finalizeAsync();
        }
      }
      prepared = await db.prepareAsync(sql);
      statements.set(sql, prepared);
    }
    const statement = prepared;
    const result = await statement.executeAsync<T>(params);
    try {
      return await result.getAllAsync();
    } finally {
      await result.resetAsync();
    }
  });
}

/** Finalizes cached prepared statements, for teardown or diagnostics. */
export async function finalizePagedStatements(): Promise<void> {
  await enqueueDbTask(async () => {
    const pending = [...statements.values()];
    statements.clear();
    await Promise.all(pending.map((statement) => statement.finalizeAsync()));
  });
}

/**
 * Reads all matching lightweight key rows. Simple SQL predicates mirror the
 * first stage of queryMedia; search and complex filters run after sorting so
 * exact order is preserved.
 */
export async function querySortKeyRows(query: PagedMediaQuery): Promise<SortKeyRow[]> {
  const vaultKeys = query.vaultKeys ?? (await loadVaultKeysFromDb());
  const filter = query.filter;

  let sql = `SELECT t.id, t.title, t.filename, t.uri, t.artist, t.album, t.albumArtist,
    t.genre, t.mimeType, t.mediaType, t.favorite, t.durationMs, t.size, t.addedAt,
    t.dateModified, t.width, t.height, p.lastPlayedAt, p.playCount, p.positionMs
    FROM tracks t
    LEFT JOIN playbackState p ON p.trackId = t.id
    WHERE t.mediaType = ? AND t.hidden = 0`;

  const params: SQLiteBindValue[] = [query.mediaType];

  if (vaultKeys.length > 0) {
    // Opaque URIs have a null key and stay public, matching publicTracksFrom.
    // Case-sensitive prefix via substr avoids SQLite LIKE's case folding.
    sql += ' AND (t.vaultFolderKey IS NULL OR (';
    for (let i = 0; i < vaultKeys.length; i += 1) {
      if (i > 0) sql += ' AND ';
      sql += '(t.vaultFolderKey <> ? AND substr(t.vaultFolderKey, 1, length(?) + 1) <> ?)';
      params.push(vaultKeys[i], vaultKeys[i], `${vaultKeys[i]}/`);
    }
    sql += '))';
  }

  if (filter?.favoritesOnly != null) {
    sql += ' AND t.favorite = ?';
    params.push(filter.favoritesOnly ? 1 : 0);
  }
  if (filter?.minDuration != null) {
    // Divide like durationSeconds() so floating point boundaries match JS.
    sql += ' AND (CASE WHEN t.durationMs < 0 THEN 0 ELSE t.durationMs END) / 1000.0 >= ?';
    params.push(filter.minDuration);
  }
  if (filter?.maxDuration != null) {
    sql += ' AND (CASE WHEN t.durationMs < 0 THEN 0 ELSE t.durationMs END) / 1000.0 <= ?';
    params.push(filter.maxDuration);
  }
  if (filter?.minSize != null) {
    sql += ' AND t.size >= ?';
    params.push(filter.minSize);
  }
  if (filter?.maxSize != null) {
    sql += ' AND t.size <= ?';
    params.push(filter.maxSize);
  }
  if (filter?.dateAddedFrom != null) {
    sql += ' AND t.addedAt >= ?';
    params.push(filter.dateAddedFrom);
  }
  if (filter?.dateAddedTo != null) {
    sql += ' AND t.addedAt <= ?';
    params.push(filter.dateAddedTo);
  }

  return perfTime('media:keys', () => runPrepared<SortKeyRow>(sql, params));
}

/** Fetches full normalized rows by ID in statements under SQLite's bind limit. */
export async function queryTracksByIds(ids: readonly string[]): Promise<MediaItem[]> {
  if (ids.length === 0) return [];
  return perfTime('media:rows', () =>
    enqueueDbTask(async () => {
      const db = await getDb();
      const rows: MediaItem[] = [];
      for (let offset = 0; offset < ids.length; offset += CHUNK_SIZE) {
        const chunk = ids.slice(offset, offset + CHUNK_SIZE);
        const marks = chunk.map(() => '?').join(',');
        const fetched = await db.getAllAsync<MediaItem>(
          `SELECT * FROM tracks WHERE id IN (${marks})`,
          ...chunk,
        );
        for (const row of fetched) {
          rows.push({ ...row, favorite: Boolean(row.favorite), hidden: Boolean(row.hidden) });
        }
      }
      return rows;
    }),
  );
}

function hasComplexWork(query: PagedMediaQuery): boolean {
  const filter = query.filter;
  return Boolean(
    query.search?.trim() ||
      filter?.completed != null ||
      filter?.formats?.length ||
      filter?.resolutions?.length ||
      filter?.folderIds?.length,
  );
}

function filterBySearchAndComplex(
  rows: MediaItem[],
  query: PagedMediaQuery,
): MediaItem[] {
  const normalized = normalize(query.search);
  const searched = normalized
    ? rows.filter((row) => matchesNormalizedQuery(row, normalized))
    : rows;
  return query.filter ? applyMediaFilter(searched, query.filter, query.context) : searched;
}

async function buildSnapshot(
  query: PagedMediaQuery,
  vaultKeys: readonly string[],
  context: MediaListContext,
): Promise<OrderedSnapshot> {
  const mediaTypes = query.filter?.mediaTypes?.map(normalize);
  if (mediaTypes?.length && !mediaTypes.includes(normalize(query.mediaType))) {
    return { orderedIds: [], total: 0 };
  }

  if (query.sort?.field === 'lastPlayedAt') {
    await flushPlaybackCacheToDb();
  }

  const keyRows = await querySortKeyRows({ ...query, vaultKeys, context });
  const sortedRows = sortKeyRows(keyRows, query.sort, context);

  if (!hasComplexWork(query)) {
    const orderedIds = sortedRows.map((row) => row.id);
    return { orderedIds, total: orderedIds.length };
  }

  const matchedIds: string[] = [];
  let scanned = 0;

  for (
    let start = 0;
    start < sortedRows.length && scanned < MAX_PAGED_ROWS;
    start += SCAN_WINDOW_SIZE
  ) {
    const take = Math.min(SCAN_WINDOW_SIZE, MAX_PAGED_ROWS - scanned, sortedRows.length - start);
    const window = sortedRows.slice(start, start + take);
    scanned += window.length;
    const rows = await queryTracksByIds(window.map((row) => row.id));
    const byId = new Map(rows.map((row) => [row.id, row]));
    const orderedWindow = window
      .map((row) => byId.get(row.id))
      .filter((row): row is MediaItem => row != null);
    const matching = filterBySearchAndComplex(orderedWindow, { ...query, context });
    for (const row of matching) matchedIds.push(row.id);
  }

  return { orderedIds: matchedIds, total: Math.min(matchedIds.length, MAX_PAGED_ROWS) };
}

function snapshotKey(
  query: PagedMediaQuery,
  vaultKeys: readonly string[],
  contextId: number,
  epoch: number,
): string {
  return JSON.stringify({
    epoch,
    contextId,
    mediaType: query.mediaType,
    sort: query.sort ?? null,
    filter: query.filter ?? null,
    search: normalize(query.search),
    vaultKeys,
  });
}

function getSnapshot(key: string): OrderedSnapshot | undefined {
  const snapshot = snapshots.get(key);
  if (!snapshot) return undefined;
  snapshots.delete(key);
  snapshots.set(key, snapshot);
  return snapshot;
}

function setSnapshot(key: string, snapshot: OrderedSnapshot): void {
  snapshots.delete(key);
  snapshots.set(key, snapshot);
  while (snapshots.size > MAX_SNAPSHOTS) {
    const oldestKey = snapshots.keys().next().value;
    if (oldestKey === undefined) break;
    snapshots.delete(oldestKey);
  }
}

/**
 * Builds one exact ordered snapshot per query generation, then returns one page.
 * Search and complex filters run on the sorted snapshot with capped overscan so
 * a filter with no matches never scans the entire library.
 */
export async function queryPagedMedia(query: PagedMediaQuery): Promise<MediaPage> {
  const limit = Math.min(Math.max(1, query.limit ?? PAGED_PAGE_SIZE), MAX_PAGED_ROWS);
  const offset = Math.max(0, query.offset ?? 0);
  const context = query.context ?? {};
  const epoch = getInvalidationEpoch();
  resetSnapshotsForEpoch(epoch);
  const vaultKeys = await vaultKeysFor(epoch, query.vaultKeys);
  const key = snapshotKey(query, vaultKeys, contextCacheKey(query.context), epoch);

  let snapshot = getSnapshot(key);
  if (!snapshot) {
    snapshot = await buildSnapshot({ ...query, context }, vaultKeys, context);
    if (getInvalidationEpoch() === epoch) setSnapshot(key, snapshot);
  }

  const orderedIds = snapshot.orderedIds.slice(offset, Math.min(offset + limit, MAX_PAGED_ROWS));
  const rows = await queryTracksByIds(orderedIds);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const publicRows = publicTracksFrom(
    orderedIds.map((id) => byId.get(id)).filter((row): row is MediaItem => row != null),
    [...vaultKeys],
  );
  // Advance by the consumed slice so a row dropped by the double filter never stalls paging.
  const nextOffset = offset + orderedIds.length;
  const total = snapshot.total;

  return {
    items: publicRows,
    total,
    nextOffset,
    hasMore: orderedIds.length > 0 && nextOffset < Math.min(total, MAX_PAGED_ROWS),
  };
}
