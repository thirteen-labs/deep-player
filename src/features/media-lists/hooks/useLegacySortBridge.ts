import { useEffect, useRef } from 'react';

import { useSortStore } from '@/stores/sort-store';

import { trackSortKeyToConfig } from '../adapters';
import { useMediaSort } from './useMediaSort';
import type { MediaSection } from '../types';

/**
 * One-way bridge: `useSortStore.universalSort` is the single sort authority.
 *
 * The old bridge also copied a list's persisted sort back into the universal
 * store on first mount, which gave the app two sources of truth (fix-list M3).
 * The root sort sheet and the folder settings are now the only writers; a list
 * follows the universal value instead of overwriting it.
 */
export function useLegacySortBridge(listKey: string, section: MediaSection) {
  const { sort, setSortConfig } = useMediaSort(listKey, section);
  const universalSort = useSortStore((state) => state.universalSort);
  const lastSynced = useRef(universalSort);

  useEffect(() => {
    if (universalSort === lastSynced.current) return;
    lastSynced.current = universalSort;
    setSortConfig(trackSortKeyToConfig(universalSort));
  }, [setSortConfig, universalSort]);

  return { sort, setSortConfig };
}
