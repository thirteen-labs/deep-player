import { useWindowDimensions } from 'react-native';

/** Phone-friendly default with tablet/large-screen expansion and user override. */
export function useAdaptiveColumns(preferred?: number): number {
  const { width } = useWindowDimensions();
  const maxColumns = width >= 900 ? 4 : width >= 640 ? 3 : 2;
  return preferred ? Math.min(preferred, maxColumns) : maxColumns;
}
