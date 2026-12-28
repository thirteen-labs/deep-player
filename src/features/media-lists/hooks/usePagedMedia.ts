import { useCallback, useEffect, useRef, useState } from 'react';

import { useDebouncedValue } from './useDebouncedValue';
import { useLibraryQueryContext } from './useLibraryMediaContext';
import {
  MAX_PAGED_ROWS,
  PAGED_PAGE_SIZE,
  queryPagedMedia,
  type PagedMediaQuery,
} from '../services/paged-media-query.service';
import { subscribeInvalidation } from '@/lib/media-engine/publish';
import type { MediaFilter, MediaItem, MediaType, SortConfig } from '../types';

export type UsePagedMediaOptions = {
  mediaType: MediaType;
  sort?: SortConfig;
  filter?: MediaFilter;
  search?: string;
  /** When false, no SQLite reads are issued. */
  enabled?: boolean;
};

export type PagedMediaState = {
  items: MediaItem[];
  total: number;
  hasMore: boolean;
  isLoadingPage: boolean;
  status: 'notReady' | 'ready' | 'error';
  error: string | null;
  loadMore: () => void;
  refresh: () => void;
};

const INVALIDATION_DEBOUNCE_MS = 150;
const SEARCH_DEBOUNCE_MS = 250;

/**
 * Owns one paged SQLite snapshot. Query changes and scan publishes increment
 * a generation token so responses from superseded requests are ignored.
 */
export function usePagedMedia(options: UsePagedMediaOptions): PagedMediaState {
  const context = useLibraryQueryContext();
  const debouncedSearch = useDebouncedValue(options.search ?? '', SEARCH_DEBOUNCE_MS);
  const contextRef = useRef(context);
  const optionsRef = useRef({ ...options, search: debouncedSearch });

  useEffect(() => {
    contextRef.current = context;
    optionsRef.current = { ...options, search: debouncedSearch };
  }, [context, options, debouncedSearch]);

  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [status, setStatus] = useState<'notReady' | 'ready' | 'error'>('notReady');
  const [error, setError] = useState<string | null>(null);

  const generationRef = useRef(0);
  const loadedCountRef = useRef(0);
  const nextOffsetRef = useRef(0);
  const loadingRef = useRef(false);
  const itemsRef = useRef<MediaItem[]>([]);
  const hasMoreRef = useRef(false);
  const signature = JSON.stringify({
    mediaType: options.mediaType,
    sort: options.sort,
    filter: options.filter,
    search: debouncedSearch,
    enabled: options.enabled,
  });

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  const runInitial = useCallback(async (preserveCount: boolean) => {
    const generation = ++generationRef.current;
    const current = optionsRef.current;
    if (!current.enabled) {
      loadingRef.current = false;
      loadedCountRef.current = 0;
      nextOffsetRef.current = 0;
      itemsRef.current = [];
      hasMoreRef.current = false;
      setItems([]);
      setTotal(0);
      setHasMore(false);
      setIsLoadingPage(false);
      setStatus('notReady');
      setError(null);
      return;
    }
    const previousLoaded = Math.max(loadedCountRef.current, nextOffsetRef.current);
    if (!preserveCount) {
      loadedCountRef.current = 0;
      nextOffsetRef.current = 0;
      itemsRef.current = [];
      hasMoreRef.current = false;
      setItems([]);
      setTotal(0);
      setHasMore(false);
      setStatus('notReady');
      setError(null);
    }
    const limit = preserveCount
      ? Math.min(Math.max(previousLoaded, PAGED_PAGE_SIZE), MAX_PAGED_ROWS)
      : PAGED_PAGE_SIZE;
    loadingRef.current = true;
    setIsLoadingPage(true);
    try {
      const page = await queryPagedMedia({
        mediaType: current.mediaType,
        sort: current.sort,
        filter: current.filter,
        search: current.search,
        context: contextRef.current,
        limit,
        offset: 0,
      } satisfies PagedMediaQuery);
      if (generation !== generationRef.current) return;
      const capped = page.items.length < MAX_PAGED_ROWS && page.hasMore;
      itemsRef.current = page.items;
      loadedCountRef.current = page.items.length;
      nextOffsetRef.current = page.nextOffset;
      hasMoreRef.current = capped;
      setItems(page.items);
      setTotal(page.total);
      setHasMore(capped);
      setStatus('ready');
      setError(null);
    } catch (cause) {
      if (generation !== generationRef.current) return;
      // Fail closed: never leave stale rows (possibly vault rows) on screen.
      loadedCountRef.current = 0;
      nextOffsetRef.current = 0;
      itemsRef.current = [];
      hasMoreRef.current = false;
      setItems([]);
      setTotal(0);
      setHasMore(false);
      setStatus('error');
      setError(String(cause));
    } finally {
      if (generation === generationRef.current) {
        loadingRef.current = false;
        setIsLoadingPage(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    // Defer past the effect body so the synchronous reset inside runInitial
    // does not trigger cascading renders in the same commit.
    void Promise.resolve().then(() => {
      if (active) void runInitial(false);
    });
    return () => {
      active = false;
    };
  }, [runInitial, signature]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeInvalidation(() => {
      if (!optionsRef.current.enabled) return;
      // Ignore any in-flight page from the superseded snapshot immediately;
      // the debounced refetch below is the only response allowed to land.
      generationRef.current += 1;
      loadingRef.current = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void runInitial(true);
      }, INVALIDATION_DEBOUNCE_MS);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [runInitial]);

  useEffect(
    () => () => {
      generationRef.current += 1;
      loadingRef.current = false;
    },
    [],
  );

  const loadMore = useCallback(() => {
    const current = optionsRef.current;
    if (
      !current.enabled ||
      loadingRef.current ||
      !hasMoreRef.current ||
      itemsRef.current.length >= MAX_PAGED_ROWS
    ) {
      return;
    }
    const generation = generationRef.current;
    const offset = nextOffsetRef.current;
    loadingRef.current = true;
    setIsLoadingPage(true);
    void queryPagedMedia({
      mediaType: current.mediaType,
      sort: current.sort,
      filter: current.filter,
      search: current.search,
      context: contextRef.current,
      limit: PAGED_PAGE_SIZE,
      offset,
    } satisfies PagedMediaQuery)
      .then((page) => {
        if (generation !== generationRef.current) return;
        const loaded = itemsRef.current;
        const seen = new Set(loaded.map((item) => item.id));
        const appended = page.items.filter((item) => !seen.has(item.id));
        const next = [...loaded, ...appended];
        const capped = page.hasMore && next.length < MAX_PAGED_ROWS;
        itemsRef.current = next;
        loadedCountRef.current = next.length;
        nextOffsetRef.current = page.nextOffset;
        hasMoreRef.current = capped;
        setItems(next);
        setTotal(page.total);
        setHasMore(capped);
        setStatus('ready');
        setError(null);
      })
      .catch((cause) => {
        if (generation !== generationRef.current) return;
        // Keep already loaded rows and show the retry footer for this page.
        setStatus('error');
        setError(String(cause));
      })
      .finally(() => {
        if (generation === generationRef.current) {
          loadingRef.current = false;
          setIsLoadingPage(false);
        }
      });
  }, []);

  const refresh = useCallback(() => {
    void runInitial(false);
  }, [runInitial]);

  return {
    items,
    total,
    hasMore,
    isLoadingPage,
    status,
    error,
    loadMore,
    refresh,
  };
}
