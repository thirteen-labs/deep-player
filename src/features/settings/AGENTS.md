# Settings subsystem

## Overview

Owns everything about app settings: the canonical schema, defaults, persistence, versioned migrations, runtime validation, offline search, capability detection, and the one component that applies settings to native modules. The routes themselves live in `src/app/settings/`.

## Key files

| File | Owns |
|---|---|
| `src/features/settings/types/settings.types.ts` | Single source of truth for the settings shape (`DeepPlayerSettings`, `SettingsSection`) |
| `src/features/settings/defaults/settings.defaults.ts` | Defaults, deep frozen; never mutated in place |
| `src/features/settings/store/settings.store.ts` | Zustand store: read, update, reset by dotted id, `hydrated` flag |
| `src/features/settings/store/settings.persistence.ts` | Zustand persist layer, `SETTINGS_STORAGE_KEY`, shared storage adapter |
| `src/features/settings/store/setting-path.ts` | Get/set a nested value by dotted id, e.g. `video.subtitles.autoLoad` |
| `src/features/settings/migrations/index.ts` | Versioned migrations; rejects unknown future versions |
| `src/features/settings/validation/settings.schema.ts` | Runtime Zod validation before hydration completes |
| `src/features/settings/runtime/settings-runtime.tsx` | The single native bridge, mounted from `src/app/_layout.tsx` |
| `src/features/settings/capabilities/capability.registry.ts` | Playback engine capability detection with conservative defaults |
| `src/features/settings/search/settings.registry.ts` | Registry backing global offline settings search |
| `src/features/settings/ui/categories.ts` | Landing page category navigation metadata |
| `src/features/settings/ui/unified-settings.ts` | Settings landing page metadata: registry-derived category rows (each with its page route) and dedicated-tool shortcuts for the Extra settings section |
| `src/components/settings/UnifiedSettingsScreen.tsx` | The `/settings` landing screen (also the Settings tab): category rows linking to per-category pages, plus the Extra settings section |
| `src/features/settings/ui/navigation.ts` | Shared settings search navigation callback |
| `src/features/settings/backup/export-settings.ts`, `import-settings.ts` | Settings backup envelope, validated by `validation/backup.schema.ts` |
| `src/app/settings/**` | The screens; `src/app/settings/legacy/` holds three legacy screens |

## Conventions

- Settings screens never call native modules. Audio session, orientation, keep awake, video cache size, font scale, wake lock, and capability reporting all go through `SettingsRuntime`. A screen reads state, writes the store, and the runtime component reacts after hydration.
- Address settings by dotted id through `setSetting` / `getSetting` / `resetSetting` rather than reaching into the state object.
- Defaults are immutable and cloned; storage errors fall back to defaults instead of throwing.
- `hydrated` only turns true after the storage read, migrations, and validation have all finished. The root layout blocks the navigator until then, so do not read settings before it.
- Adding a setting means touching several files in order: `types/settings.types.ts` (shape), `defaults/settings.defaults.ts` (default), `validation/settings.schema.ts` (Zod), `types/settings.enums.ts` (constrained options), then the search registry and `ui/control-config.ts` for the UI, then a route entry in `ui/categories.ts`.
- Component files under `src/components/settings/` are mostly PascalCase (`SettingRow.tsx`), unlike the kebab case used everywhere else in the repo. Follow the file you are editing.
- Reuse the shared settings components in `src/components/settings/` before adding another local wrapper. Category resets and the landing page global reset share `SettingsResetAction`.

## Gotchas

- `src/app/settings/legacy/` (appearance, music, video) is still linked from `ui/categories.ts`, `src/app/(tabs)/user.tsx`, and `src/app/settings/folders/exclusions.tsx`. Do not delete a legacy route without repointing every link.
- The Settings tab (`src/app/(tabs)/user.tsx`) is the settings landing page: `UnifiedSettingsScreen` lists one row per registry category linking to that category's page, and an “Extra settings” section holds the dedicated-tool rows. `/settings` renders the same screen (with a back button) for deep links. Settings search opens the entry's own route with `?focus=<id>` (see `src/app/settings/search.tsx`); `SettingsScreen` and `SettingsCategoryScreen` scroll the highlighted row in. Do not point search back at the landing page: it renders no controls inline, so a focus param there highlights nothing.
- Many file headers cite "spec §N" section numbers. That settings spec is not in this repo. `docs/` now holds workflow files under `docs/specs/` and `docs/scope/` in addition to `PLAYERS.md` and `DEPLOYMENT.md`, so treat those citations as historical pointers, not as a document you can open.
- Migrations run before hydration is considered complete, and a stored `schemaVersion` newer than `SETTINGS_SCHEMA_VERSION` is refused (falling back to defaults) rather than imported, to avoid corrupting preferences.
- `SettingsRuntime` deliberately owns the native calls after hydration to avoid startup races, and it is also where the Reanimated logger gets silenced. Put new behavioral side effects there, not in screens.
- `runtime/app-lock.tsx` enforces `privacy.appLockEnabled` and `privacy.requireAuthForSettings` outside the settings screens, so those two values are read in more than one place.

## Related specs

The code reuse standard is in `docs/specs/0001-code-reuse-standard.md`. Store new ones under `docs/specs/` as `NNNN-title.md`.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
