import { create } from 'zustand';

export type SortSheetKind = 'universal' | 'smart' | 'music' | null;

type SortSheetStore = {
  open: SortSheetKind;
  /** List key for the `music` kind, so the root sheet sorts the right Music section. */
  musicListKey: string;
  openSheet: (kind: Exclude<SortSheetKind, null>, musicListKey?: string) => void;
  closeSheet: () => void;
};

/** Controls the single root-level sort sheet, so it is never clipped by a screen ScrollView. */
export const useSortSheetStore = create<SortSheetStore>((set) => ({
  open: null,
  musicListKey: 'music:songs',
  openSheet: (open, musicListKey) =>
    set({ open, musicListKey: musicListKey ?? 'music:songs' }),
  closeSheet: () => set({ open: null }),
}));
