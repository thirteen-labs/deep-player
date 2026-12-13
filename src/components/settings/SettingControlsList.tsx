import { Fragment, type Ref } from 'react';
import type { ViewInstance } from 'react-native';

import { SettingControl } from './SettingControl';

export interface SettingControlsListProps {
  entries: readonly { id: string }[];
  /** Highlighted result id (from settings search deeplinks). */
  focused?: string;
  /** Attached to the focused row so the parent can scroll it into view. */
  focusedRef?: Ref<ViewInstance>;
}

/** Divider-separated registry controls shared by settings and category screens. */
export function SettingControlsList({ entries, focused, focusedRef }: SettingControlsListProps) {
  return (
    <>
      {entries.map((entry, index) => (
        <Fragment key={entry.id}>
          <SettingControl id={entry.id} focused={entry.id === focused} focusedRef={focusedRef} />
        </Fragment>
      ))}
    </>
  );
}
