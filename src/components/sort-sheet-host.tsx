import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { useEffect, useRef, type ComponentRef } from 'react';

import { InfoRow } from '@/components/ui/info-row';
import { ThemedIcon } from '@/components/ui/themed-icon';
import { useTheme } from '@/hooks/use-theme';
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
  const theme = useTheme();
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
    if (!open) {
      sheetRef.current?.dismiss();
      return;
    }
    const id = requestAnimationFrame(() => {
      sheetRef.current?.present();
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  if (!open) return null;

  const resolveNextKey = (selected: string): UniversalSort => {
    const selectedConfig = trackSortKeyToConfig(selected as UniversalSort);
    const currentConfig = trackSortKeyToConfig(value as UniversalSort);
    if (selectedConfig.field === currentConfig.field) {
      const toggled = sortConfigToTrackSortKey({
        field: selectedConfig.field,
        direction: currentConfig.direction === 'asc' ? 'desc' : 'asc',
      });
      if (trackSortKeyToConfig(toggled).field === selectedConfig.field) {
        return toggled;
      }
    }
    return selected as UniversalSort;
  };

  const handleSelect = (selected: string) => {
    if (isUniversal) {
      setUniversalSort(resolveNextKey(selected));
    } else if (isMusic) {
      const key = resolveNextKey(selected);
      // Keep the legacy sort store in sync for any remaining consumers.
      setMusicSort(key);
      setSortConfig(trackSortKeyToConfig(key));
    } else {
      setSmartListSort(selected as SmartListSort);
    }
    closeSheet();
  };

  return (
    <AppBottomSheet
      ref={sheetRef}
      title={isUniversal || isMusic ? 'Sort by' : 'Sort smart lists'}
      snapPoints={['70%']}
      index={0}
      onClose={closeSheet}>
      {options.map((option) => {
        const trackOption = isUniversal || isMusic;
        const optionField = trackOption
          ? trackSortKeyToConfig(option.value as UniversalSort).field
          : option.value;
        const valueField = trackOption
          ? trackSortKeyToConfig(value as UniversalSort).field
          : value;
        const isActive = optionField === valueField;
        const label =
          trackOption && isActive
            ? `${option.label} ${trackSortKeyToConfig(value as UniversalSort).direction === 'asc' ? '\u2191' : '\u2193'}`
            : option.label;
        return (
          <InfoRow
            key={option.value}
            label={label}
            value={
              isActive ? (
                <ThemedIcon icon={CheckCircleIcon} size={20} color={theme.success} />
              ) : undefined
            }
            onPress={() => handleSelect(option.value)}
          />
        );
      })}
    </AppBottomSheet>
  );
}
