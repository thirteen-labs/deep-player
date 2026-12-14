import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { Radius } from '@/constants/typography';
import { reportError } from '@/lib/errors';

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Root-level boundary. A render error in any screen shows a retry card
 * instead of blanking the whole app (fix-list C3).
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError('render', `${error.message}\n${info.componentStack ?? ''}`);
  }

  private retry = () => this.setState({ error: null });

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <ThemedView type="background" style={styles.root}>
        <View style={styles.card}>
          <ThemedText type="title">Something went wrong</ThemedText>
          <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.message}>
            {error.message || 'An unexpected error stopped this screen.'}
          </ThemedText>
          <ThemedText type="caption" themeColor="textMuted" style={styles.hint}>
            Your library and playback position are saved. Try again to return to the app.
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try again"
            onPress={this.retry}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
            <ThemedText type="body" themeColor="text">
              Try again
            </ThemedText>
          </Pressable>
        </View>
      </ThemedView>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.35)',
  },
  message: {
    marginTop: Spacing.one,
  },
  hint: {
    marginBottom: Spacing.one,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: Radius.input,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.5)',
  },
  buttonPressed: {
    opacity: 0.7,
  },
});
