import { useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { InfoRow } from '@/components/ui/info-row';
import {
  MUSIC_SORT_OPTIONS,
  SMART_LIST_SORT_OPTIONS,
  UNIVERSAL_SORT_OPTIONS,
  useSortStore,
  type SmartListSort,
  type UniversalSort,
} from '@/stores/sort-store';
import { useSortSheetStore } from '@/stores/sort-sheet-store';

import { AppBottomSheet } from '@/components/ui/app-bottom-sheet';
import { sortConfigToTrackSortKey, trackSortKeyToConfig } from '@/features/media-lists/adapters';
import { useMediaSort } from '@/features/media-lists/hooks';

/**
 * Single root-level sheet for all sort modes. Mounted once in the root layout
 * so it is never clipped inside a screen's ScrollView. The `music` kind sorts
 * the per-section Music list named by the sheet store's list key.
 */
export function SortSheetHost() {
  const open = useSortSheetStore((s) => s.open);
  const closeSheet = useSortSheetStore((s) => s.closeSheet);
  const musicListKey = useSortSheetStore((s) => s.musicListKey);

  const universalSort = useSortStore((s) => s.universalSort);
  const setUniversalSort = useSortStore((s) => s.setUniversalSort);
  const smartListSort = useSortStore((s) => s.smartListSort);
  const setSmartListSort = useSortStore((s) => s.setSmartListSort);
  const setMusicSort = useSortStore((s) => s.setMusicSort);
  const { sort: musicSort, setSortConfig } = useMediaSort(musicListKey, 'music');

  const sheetRef = useRef<ComponentRef<typeof AppBottomSheet>>(null);
  const isUniversal = open === 'universal';
  const isMusic = open === 'music';
  const options = isUniversal
    ? UNIVERSAL_SORT_OPTIONS
    : isMusic
      ? MUSIC_SORT_OPTIONS
      : SMART_LIST_SORT_OPTIONS;
  const value: string = isUniversal
    ? universalSort
    : isMusic
      ? sortConfigToTrackSortKey(musicSort)
      : smartListSort;

  useEffect(() => {
    if (open) {
      sheetRef.current?.snapToIndex(0);
    } else {
      sheetRef.current?.close();
    }
  }, [open]);

  const handleSelect = (selected: string) => {
    if (isUniversal) {
      setUniversalSort(selected as UniversalSort);
    } else if (isMusic) {
      const key = selected as UniversalSort;
      // Keep the legacy sort store in sync for any remaining consumers.
      setMusicSort(key);
      setSortConfig(trackSortKeyToConfig(key));
    } else {
      setSmartListSort(selected as SmartListSort);
    }
    closeSheet();
  };

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <AppBottomSheet
        ref={sheetRef}
        title={isUniversal || isMusic ? 'Sort by' : 'Sort smart lists'}
        index={-1}
        onClose={closeSheet}>
        {options.map((option) => (
          <InfoRow
            key={option.value}
            label={option.label}
            value={option.value === value ? '✓' : undefined}
            valueColor="tint"
            onPress={() => handleSelect(option.value)}
          />
        ))}
      </AppBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
  },
});
