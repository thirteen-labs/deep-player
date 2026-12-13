import { EyeClosedIcon } from '@solar-icons/react-native/linear/eye-closed';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, EmptyState, LoadingState } from '@/components/ui';
import type { AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { MediaListStateKind } from '../types';

const DEFAULT_COPY: Record<
  Exclude<MediaListStateKind, 'loading'>,
  { message: string; description: string; icon: AppIcon }
> = {
  error: {
    message: "Couldn't load this list",
    description: 'The local library could not be read. Try again in a moment.',
    icon: InfoCircleIcon,
  },
  empty: {
    message: 'Nothing here yet',
    description: 'Add media to your library or choose another collection.',
    icon: InfoCircleIcon,
  },
  search: {
    message: 'No matches',
    description: 'Try a different search term or clear your filters.',
    icon: MagnifierIcon,
  },
  permission: {
    message: 'Access needed',
    description: 'Allow media access in Settings to see your library.',
    icon: EyeClosedIcon,
  },
  missing: {
    message: 'Some files are unavailable',
    description: 'These items are no longer on this device. Remove them from the library.',
    icon: InfoCircleIcon,
  },
  'no-thumbnail': {
    message: 'No thumbnail available',
    description: 'A themed placeholder is shown until artwork is available.',
    icon: EyeClosedIcon,
  },
};

type MediaListStateViewProps = {
  kind: MediaListStateKind;
  message?: string;
  description?: string;
  icon?: AppIcon;
  action?: ReactNode;
};

/** One shared presentation for every list-level state. */
export function MediaListStateView({
  kind,
  message,
  description,
  icon,
  action,
}: MediaListStateViewProps) {
  if (kind === 'loading') {
    return (
      <View style={styles.loading}>
        <LoadingState message={message ?? 'Loading media…'} variant="block" />
      </View>
    );
  }

  const copy = DEFAULT_COPY[kind];
  return (
    <EmptyState
      icon={icon ?? copy.icon}
      message={message ?? copy.message}
      description={description ?? copy.description}
      action={action}
    />
  );
}

type MediaListStatePanelProps = {
  kind: Exclude<MediaListStateKind, 'loading'>;
  /** Collection name, used for the empty message. */
  title: string;
  error?: string | null;
  filterActive: boolean;
  query: string;
  onRetry?: () => void;
  onClearFilters: () => void;
};

/**
 * Panel for a non-loading list state, with the retry and clear-filters actions
 * every library list offers.
 */
export function MediaListStatePanel({
  kind,
  title,
  error,
  filterActive,
  query,
  onRetry,
  onClearFilters,
}: MediaListStatePanelProps) {
  const canClear = kind === 'search' || (kind === 'empty' && (filterActive || query.length > 0));

  return (
    <MediaListStateView
      kind={kind}
      message={kind === 'empty' ? `No ${title.toLowerCase()} yet.` : undefined}
      description={kind === 'error' ? (error ?? undefined) : undefined}
      action={
        kind === 'error' && onRetry ? (
          <AppButton label="Retry" variant="ghost" size="small" onPress={onRetry} />
        ) : canClear ? (
          <AppButton label="Clear filters" variant="ghost" size="small" onPress={onClearFilters} />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    minHeight: 200,
    justifyContent: 'center',
    paddingVertical: Spacing.four,
  },
});
