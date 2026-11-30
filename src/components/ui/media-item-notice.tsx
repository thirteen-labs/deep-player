import { ThemedText } from '@/components/themed-text';

/** Small inline caption used by media rows with missing files or artwork. */
export function MediaItemNotice({ label }: { label: string }) {
  return (
    <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
      {label}
    </ThemedText>
  );
}
