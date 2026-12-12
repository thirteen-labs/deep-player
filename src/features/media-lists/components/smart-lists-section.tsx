import { AddIcon } from '@solar-icons/react-native/linear/add';
import { AltArrowDownIcon } from '@solar-icons/react-native/linear/alt-arrow-down';
import { AltArrowUpIcon } from '@solar-icons/react-native/linear/alt-arrow-up';
import { EyeIcon } from '@solar-icons/react-native/linear/eye';
import { PenIcon } from '@solar-icons/react-native/linear/pen';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';

import { AppBottomSheet, AppButton, EmptyState, InfoRow, SectionCard, SmartListCardSkeleton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useDbStore } from '@/lib/db/store';
import { useSortStore } from '@/stores/sort-store';

import { evaluateSmartList, getSystemSmartLists } from '../services';
import { useMediaListStore } from '../store';
import { useLibraryMediaContext } from '../hooks';
import type { MediaItem, SmartList } from '../types';

import { SmartListCard } from './smart-list-card';
import { SmartListEditorSheet } from './smart-list-editor-sheet';

function orderSmartLists(
  lists: SmartList[],
  pinnedIds: string[],
  order: string[],
  sort: 'name' | 'recent' | 'type',
): SmartList[] {
  const pinned = new Set(pinnedIds);
  return [...lists].sort((a, b) => {
    const aPinned = pinned.has(a.id);
    const bPinned = pinned.has(b.id);
    if (aPinned !== bPinned) return aPinned ? -1 : 1;

    const aOrder = order.indexOf(a.id);
    const bOrder = order.indexOf(b.id);
    if (aOrder >= 0 || bOrder >= 0) {
      if (aOrder < 0) return 1;
      if (bOrder < 0) return -1;
      return aOrder - bOrder;
    }

    if (sort === 'recent') return b.createdAt - a.createdAt || a.name.localeCompare(b.name);
    if (sort === 'type') return a.section.localeCompare(b.section) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
}

/**
 * Smart-list collection (new-design.md §4): full-width horizontal cards with
 * a prominent gradient "New List" action after the collection.
 */
export function SmartListsSection() {
  const tracks = useDbStore((s) => s.publicTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const error = useDbStore((s) => s.error);
  const context = useLibraryMediaContext();

  const customLists = useMediaListStore((s) => s.customSmartLists);
  const hiddenIds = useMediaListStore((s) => s.hiddenSmartListIds);
  const pinnedIds = useMediaListStore((s) => s.pinnedSmartListIds);
  const listOrder = useMediaListStore((s) => s.smartListOrder);
  const createSmartList = useMediaListStore((s) => s.createSmartList);
  const updateSmartList = useMediaListStore((s) => s.updateSmartList);
  const toggleHidden = useMediaListStore((s) => s.toggleSmartListHidden);
  const togglePinned = useMediaListStore((s) => s.toggleSmartListPinned);
  const setListOrder = useMediaListStore((s) => s.setSmartListOrder);
  const deleteSmartList = useMediaListStore((s) => s.deleteSmartList);
  const smartSort = useSortStore((s) => s.smartListSort);
  const longVideoMinutes = useSettingsStore((s) => s.settings.folders.longVideoMinutes);

  const [showHidden, setShowHidden] = useState(false);
  const [actionList, setActionList] = useState<SmartList | null>(null);
  const [editingList, setEditingList] = useState<SmartList | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  const actionsRef = useRef<ComponentRef<typeof AppBottomSheet>>(null);
  const editorRef = useRef<ComponentRef<typeof AppBottomSheet>>(null);

  const allLists = useMemo(
    () => [...getSystemSmartLists(longVideoMinutes), ...customLists],
    [customLists, longVideoMinutes],
  );

  const visibleLists = useMemo(
    () =>
      orderSmartLists(
        allLists.filter((list) => showHidden || !hiddenIds.includes(list.id)),
        pinnedIds,
        listOrder,
        smartSort,
      ),
    [allLists, hiddenIds, listOrder, pinnedIds, showHidden, smartSort],
  );

  const evaluated = useMemo(() => {
    const byId = new Map<string, MediaItem[]>();
    for (const list of visibleLists) byId.set(list.id, evaluateSmartList(tracks, list, context));
    return byId;
  }, [context, tracks, visibleLists]);

  const openList = (id: string) => router.push(`/smart-lists/${encodeURIComponent(id)}`);
  const openActions = (list: SmartList) => {
    setActionList(list);
    actionsRef.current?.present();
  };
  const openEditor = (target?: SmartList) => {
    setEditingList(target ?? null);
    setEditorVersion((value) => value + 1);
    editorRef.current?.present();
  };

  const moveList = (direction: 'up' | 'down') => {
    if (!actionList) return;
    const index = visibleLists.findIndex((list) => list.id === actionList.id);
    const target = index + (direction === 'up' ? -1 : 1);
    if (index < 0 || target < 0 || target >= visibleLists.length) {
      actionsRef.current?.dismiss();
      return;
    }
    const next = [...visibleLists];
    [next[index], next[target]] = [next[target], next[index]];
    setListOrder(next.map((list) => list.id));
    actionsRef.current?.dismiss();
  };

  const hasAnyHidden = hiddenIds.length > 0;
  const isEmpty = visibleLists.length === 0;

  return (
    <SectionCard flush padding={Spacing.half} gap={Spacing.half}>
      {!isLoaded ? (
        <View style={styles.skeletonList} accessibilityLabel="Loading smart lists" accessible>
          {Array.from({ length: 3 }, (_, index) => (
            <SmartListCardSkeleton key={index} />
          ))}
        </View>
      ) : error ? (
        <EmptyState message="Couldn't load smart lists" description={error} />
      ) : isEmpty ? (
        <EmptyState
          icon={StarsIcon}
          message="No smart lists visible"
          description="Create one, or restore the lists you hid."
          action={
            hasAnyHidden ? (
              <AppButton label="Show hidden lists" variant="ghost" onPress={() => setShowHidden(true)} />
            ) : undefined
          }
        />
      ) : (
        <>
          <FlashList
            style={styles.list}
            data={visibleLists}
            keyExtractor={(list) => list.id}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <SmartListCard
                  list={item}
                  items={evaluated.get(item.id) ?? []}
                  context={context}
                  hidden={hiddenIds.includes(item.id)}
                  onPress={() => openList(item.id)}
                  onMorePress={() => openActions(item)}
                />
              </View>
            )}
            extraData={{ hiddenIds, pinnedIds }}
          />
          <View style={styles.footer}>
            <AppButton
              label="New list"
              icon={AddIcon}
              variant="gradient"
              onPress={() => openEditor()}
              style={styles.newListButton}
              labelStyle={styles.newListLabel}
            />
            {hasAnyHidden ? (
              <AppButton
                label={showHidden ? 'Hide restored' : 'Show hidden'}
                variant="ghost"
                onPress={() => setShowHidden((value) => !value)}
              />
            ) : null}
          </View>
        </>
      )}

      <AppBottomSheet
        ref={editorRef}
        title={editingList ? `Edit ${editingList.name}` : 'New smart list'}
        icon={editingList ? PenIcon : AddIcon}
        scrollable
        snapPoints={['90%']}>
        <SmartListEditorSheet
          key={editorVersion}
          list={editingList ?? undefined}
          onSave={(list) => {
            if (editingList) updateSmartList(list);
            else createSmartList(list);
            editorRef.current?.dismiss();
          }}
          onCancel={() => editorRef.current?.dismiss()}
        />
      </AppBottomSheet>

      <AppBottomSheet ref={actionsRef} title={actionList?.name ?? 'List options'} icon={StarsIcon}>
        {actionList ? (
          <>
            <InfoRow
              label={pinnedIds.includes(actionList.id) ? 'Unpin list' : 'Pin list'}
              icon={StarsIcon}
              onPress={() => {
                togglePinned(actionList.id);
                actionsRef.current?.dismiss();
              }}
            />
            <InfoRow
              label={hiddenIds.includes(actionList.id) ? 'Show list' : 'Hide list'}
              icon={EyeIcon}
              onPress={() => {
                toggleHidden(actionList.id);
                actionsRef.current?.dismiss();
              }}
            />
            <InfoRow label="Move up" icon={AltArrowUpIcon} onPress={() => moveList('up')} />
            <InfoRow label="Move down" icon={AltArrowDownIcon} onPress={() => moveList('down')} />
            {!actionList.isSystem ? (
              <InfoRow
                label="Edit list"
                icon={PenIcon}
                onPress={() => {
                  const list = actionList;
                  actionsRef.current?.dismiss();
                  openEditor(list);
                }}
              />
            ) : null}
            {!actionList.isSystem ? (
              <InfoRow
                label="Delete list"
                valueColor="tint"
                onPress={() => {
                  deleteSmartList(actionList.id);
                  actionsRef.current?.dismiss();
                }}
              />
            ) : null}
          </>
        ) : null}
      </AppBottomSheet>
    </SectionCard>
  );
}

const styles = {
  skeletonList: {
    paddingVertical: Spacing.one,
    gap: Spacing.one,
  },
  list: {
    minHeight: 240,
    flexGrow: 0,
  },
  listItem: {
    width: '100%',
    paddingVertical: Spacing.one,
  },
  footer: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  newListButton: {
    height: 54,
    borderRadius: 28,
    alignSelf: 'stretch',
  },
  newListLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
} as const;
