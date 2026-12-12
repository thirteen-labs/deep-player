# UI component library

Import everything from the barrel:

```tsx
import { AppButton, EmptyState, Screen, SectionCard } from '@/components/ui';
```

## Principles

- All components read the active palette from `useTheme()` — no hardcoded light/dark colors.
- All screens use `Screen`, which provides the themed background, ScrollView, safe-area padding and a centered max-width page.
- All pressable components use `PressableScale` for consistent pressed feedback.
- Presentational components live in `src/components/ui`. Components that read stores are thin wrappers elsewhere (see `src/components/track-row.tsx`).

## Layout

| Component | Use |
| --- | --- |
| `Screen` | Root of every tab/stack screen. Props: `title`, `description`, `headerAction`, `header`, `contentContainerStyle`, `pageStyle`. |
| `ScreenHeader` | Standalone title + description when `Screen`'s automatic header is not enough. |
| `TopBar` | Shared app bar: logo at far start, title, sort triggers, and search/bell actions. Search is on by default and navigates to `/search`; pass `onSearchPress` to override or `showSearch={false}` to hide it. |
| `AppLogo` | Brand mark + wordmark; optionally pressable (navigates to the library from `TopBar`). |
| `SortMenuButton` | Triggers the root-level universal or smart-list sort sheet. |
| `SectionCard` / `GlassCard` | Glass card with `title`, `subtitle`, `action`, `footer`, `padding`, `gap`, `radius` (default 22dp). `GlassCard` is the design-spec alias. |
| `SearchBar` | 48dp library search field (surface-input fill, clear action). |
| `VideoCard` | 16:9 cinematic video grid card with duration badge and optional play indicator / more-actions. |
| `Skeleton` (+ presets) | Pulsing loading placeholders: `VideoCardSkeleton`, `SongRowSkeleton`, `SmartListCardSkeleton`. |
| `CollectionList` / `CollectionTile` | Library collection rows or two-column tiles, driven by the Appearance list-layout setting. |
| `GlassView` | Low-level glass surface (native liquid glass / blur / web backdrop filter). |

## Data display

| Component | Use |
| --- | --- |
| `InfoRow` | Label + value (+ subtitle/icon), optionally pressable (`onPress`). |
| `FolderRow` | Library folder/smartlist row built on `InfoRow`. |
| `TrackRow` | Presentational track row; pass `onPress` and `onMorePress` (opens the shared track options sheet). |
| `TrackList` | Tracks + loading/empty states in one component. |
| `MediaArtwork` | Square artwork with themed fallback icon. |
| `EmptyState` / `LoadingState` | Consistent placeholders. |
| `Loader` | Branded animated spinner; props `size`, `label`, `color`, `trackColor`. |
| `LoadingOverlay` | Full-screen blocking loader; use with `visible` / `label`. |

## Controls

| Component | Use |
| --- | --- |
| `AppButton` | `variant="primary" \| "secondary" \| "ghost" \| "gradient"`, `size="small" \| "medium"`, optional icon, `labelStyle`. The gradient variant is the primary action gradient — one per surface. |
| `IconButton` | Icon-only button (min 44dp); `variant`, `active`, `size`, `iconSize`. |
| `SegmentedControl` | Generic segmented selector: `<SegmentedControl options={[{value, label, icon?}]} value={...} onValueChange={...} />`. `variant="gradient"` fills segments evenly with the primary gradient when selected (Folders header). |
| `Scrubber` | Tap-to-seek progress bar with time labels. |
| `PressableScale` | Base pressable with scale + opacity feedback. |
| `ThemedIcon` | Iconoir icon with a palette key or explicit color. |
| `PermissionRow` | Label + status + request button for system permissions. |
| `NowPlayingCard` | Compact now-playing bar that opens `/player`. Reads the player store itself; no props needed. |
| `AppBottomSheet` | Themed `@gorhom/bottom-sheet` wrapper rendered as a `BottomSheetModal` (renders nothing until presented, so it is safe inside scroll content); control via ref (`present()`, `dismiss()`). Supports `icon`, `scrollable`, and `scrollToTopKey` for long action lists. |

## Typography and sizing

- Use `ThemedText` with a semantic `type`: `display`, `title`, `subtitle`, `heading`, `callout`, `body`, `bodySmall`, `label`, `footnote`, `caption`, `eyebrow`, `numeric`, `link`, `code`, `metadata` (12dp regular), or `navLabel` (11dp medium, floating-nav labels).
- Styles come from `src/constants/typography.ts`; do not hardcode `fontSize` or `lineHeight` in screens.
- Use `Spacing`, `Radius`, and `IconSize` from `src/constants` for layout, corner radii, and icon dimensions. Prefer the design-spec names (`Spacing.xs/sm/md/base/lg/xl/twoXl/threeXl/fourXl`, `Radius.iconButton/input/card/cardLarge/sheet/nav`, `IconSize.meta/smallAction/action/nav`) — see `new-design.md`.
- Colors come from the `useTheme()` palette tokens (`surfaceInput`, `surfaceSheet`, `surfaceGlass`, `primaryLight`, `textMuted`, `textAccent`, `success`, `danger`, …). Never scatter hex values in components. The default (Midnight) theme is the spec-exact Deep Player palette; other themes derive the same token ladder in `theme.ts`.
- `ThemedText` applies the user's Font size choice from Settings → Appearance on top of the base scale. Raw `TextInput`s should use `getTypographyStyles(useFontScale())` rather than spreading `Typography` directly.
- Font scaling follows system text-size settings; do not set `allowFontScaling={false}`.

## Hooks / utils

- `useScreenBottomInset()` — bottom padding for tab screens (used by `Screen`).
- `formatTime(seconds)` / `formatCount(value)` — display formatting.

## Adding a component

1. Create a kebab-case file in `src/components/ui/`.
2. Use `useTheme()` for colors and `Spacing` constants for dimensions.
3. Accept `style?: StyleProp<ViewStyle>` on layout components so callers can override.
4. Export it from `src/components/ui/index.ts`.
