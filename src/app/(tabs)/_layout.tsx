import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { ContinueWatchingFab } from '@/components/continue-watching-fab';
import { perfMeasure } from '@/lib/perf';

/**
 * Tab navigator for the main app sections. AppTabs renders a floating,
 * frosted tab pill on every platform; the resume button is layered above it.
 */
export default function TabsLayout() {
  const pathname = usePathname();
  const mounted = useRef(false);

  // Press → committed pathname change is the tab-switch latency measured by C2.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    perfMeasure('tab:switch', 'tab:press');
  }, [pathname]);

  return (
    <View style={styles.root}>
      <AppTabs />
      <ContinueWatchingFab />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
