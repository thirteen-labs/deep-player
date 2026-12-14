import { create } from 'zustand';

/**
 * The search field lives outside the route so leaving the screen (e.g. opening
 * a result) and coming back keeps the query instead of resetting it.
 */
type SearchQueryState = {
  query: string;
  setQuery: (query: string) => void;
  clear: () => void;
};

export const useSearchQueryStore = create<SearchQueryState>((set) => ({
  query: '',
  setQuery: (query) => set({ query }),
  clear: () => set({ query: '' }),
}));
