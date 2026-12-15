import { create } from 'zustand';

export type ListActions = {
  /** Key of the list that currently owns the top-bar Select and Filter buttons. */
  listKey: string;
  mediaType: 'music' | 'video';
  selectionMode: boolean;
  filterActive: boolean;
  onToggleSelection: () => void;
  onOpenFilters: () => void;
};

type ListActionsState = {
  listKey: string | null;
  mediaType: 'music' | 'video' | null;
  selectionMode: boolean;
  filterActive: boolean;
  onToggleSelection: () => void;
  onOpenFilters: () => void;
  register: (actions: ListActions) => void;
  unregister: (listKey: string) => void;
};

/**
 * Hands the active list's Select and Filter actions to the universal top bar.
 * The list (TrackBrowser / VideoBrowser) owns the state and the filter sheet;
 * the top bar only renders the buttons.
 */
export const useListActionsStore = create<ListActionsState>((set) => ({
  listKey: null,
  mediaType: null,
  selectionMode: false,
  filterActive: false,
  onToggleSelection: () => undefined,
  onOpenFilters: () => undefined,
  register: (actions) => set(actions),
  unregister: (listKey) =>
    set((state) =>
      state.listKey === listKey
        ? {
            listKey: null,
            mediaType: null,
            selectionMode: false,
            filterActive: false,
            onToggleSelection: () => undefined,
            onOpenFilters: () => undefined,
          }
        : state,
    ),
}));
