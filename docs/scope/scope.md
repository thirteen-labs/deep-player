# Scope: Deep Player

Deep Player is an Expo and React Native player for local music and video libraries.

**Build approach:** Tracer Bullet (close each gap end to end through storage, native bridge, screen, and verification). This replaces the earlier assumed Skateboard note after you chose Tracer Bullet for the whole roadmap.
**Workflow:** Beta (after /develop, /check verify then /test). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag, for example `· GA`, to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is done._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| A | Code reuse standard | Foundations | existing |
| B | Playback and player screens | Existing product | existing |
| C | Library scan and cache | Existing product | existing |
| D | Music and video browsing | Existing product | existing |
| E | Playlists and smart lists | Existing product | existing |
| F | Folders and hidden media | Existing product | existing |
| G | Settings system | Existing product | existing |
| H | Appearance and themes | Existing product | existing |
| I | Notifications and media controls | Existing product | existing |
| J | Backup, database, and search | Existing product | existing |
| K | App lock | Existing product | existing |
| L | Private vault | Slice 1 | in-progress |
| M | Audio effects that really apply | Slice 2 | in-progress |
| N | Smoke coverage | Slice 3 | in-progress |
| 1 | Interruption handling | Slice 3 | in-progress |
| 2 | Accessibility and readability pass | Slice 4 | planned |
| 3 | Placeholder route cleanup | Slice 4 | done |
| 4 | Release readiness pass | Slice 5 | planned |

## Foundations

### A. Code reuse standard · existing

One home for behavior that appears in more than one place, with a stable contract test and named exceptions.
**Done when:** shared helpers and components have one owner, retained copies are named, and reviewers apply the contract check.
- [x] Decide the standard (spec): `/architect code reuse standard`
Spec [0001](../specs/0001-code-reuse-standard.md) · code in `src/utils`, `src/components/ui`, `src/components/settings`

## Existing product

### B. Playback and player screens · existing

Audio player with queue, seek, speed, volume, shuffle, repeat, and retry, plus an immersive video screen with PiP, fullscreen, and saved resume position.
**Done when:** a user can start, control, and resume music or video from the local library.
code in `src/app/player.tsx`, `src/app/videos/[id].tsx`, `src/components/player-engine.tsx`, `src/stores/player-store.ts`

### C. Library scan and cache · existing

Batched media library scan with metadata, thumbnails, serialized SQLite upserts, startup scan, and manual retry.
**Done when:** newly added media appears after a scan and a scan never corrupts a concurrent library load.
code in `src/lib/library/scan.ts`, `src/lib/library/cache.ts`, `src/lib/db/queue.ts`

### D. Music and video browsing · existing

Music and Videos tabs with songs, favorites, albums, artists, video sections, sorting, filtering, selection, and detail routes.
**Done when:** a user can browse and open every scanned song or video from the main tabs.
code in `src/app/(tabs)/music.tsx`, `src/app/(tabs)/videos.tsx`, `src/components/music/`, `src/components/videos/`

### E. Playlists and smart lists · existing

Create, rename, and delete playlists and custom smart lists, with rules that evaluate across music and video.
**Done when:** saved lists survive restart and show the right media when their rules match.
code in `src/features/media-lists/`, `src/app/playlists/[id].tsx`, `src/app/smart-lists/[id].tsx`, `src/lib/db/store.ts`

### F. Folders and hidden media · existing

Folder browsing, series derived smart folders, and a hidden track blacklist.
**Done when:** a user can browse folders and keep excluded media out of ordinary lists.
code in `src/app/(tabs)/folders.tsx`, `src/app/folders/[id].tsx`, `src/app/settings/hidden.tsx`, `src/lib/library/series.ts`

### G. Settings system · existing

Registry driven screens, Zod validation, migrations, MMKV persistence, offline settings search, reset, and one native bridge.
**Done when:** settings load after validation and migration, apply through SettingsRuntime, and reset cleanly.
code in `src/features/settings/`, `src/app/settings/`, `src/components/settings/`

### H. Appearance and themes · existing

Theme picker, colors, interface and player appearance, font scale, system bars, and alternate app icons.
**Done when:** appearance choices persist and apply consistently across screens and the player.
code in `src/components/theme-picker.tsx`, `src/app/settings/appearance/`, `src/constants/theme.ts`, `app.json`

### I. Notifications and media controls · existing

Permission and channel setup, notification preferences, lock screen controls, artwork, and progress controls for audio and video.
**Done when:** playback can be controlled from the notification and lock screen with the chosen options.
code in `src/lib/notifications.ts`, `src/app/settings/notifications/`, `src/stores/player-store.ts`

### J. Backup, database, and search · existing

Settings JSON export and import with validation, SQLite integrity and totals, universal local search, and settings search.
**Done when:** a user can back up and restore settings, inspect the database, and find local media or settings.
code in `src/components/settings/BackupSettings.tsx`, `src/features/settings/backup/`, `src/lib/db/`, `src/app/search.tsx`

### K. App lock · existing

Local authentication gate with passcode fallback and a fresh lock when the app goes to the background.
**Done when:** a locked app blocks entry until authentication succeeds and respects the separate settings auth scope.
code in `src/features/settings/runtime/app-lock.tsx`, `src/app/settings/privacy/app-lock.tsx`

## Slice 1: Private vault path

### L. Private vault · in-progress

Turn the placeholder vault into a real private area that hides selected folders from ordinary browsing and opens only through app lock.
**Done when:** a user can add and remove folders from the vault, ordinary lists exclude them, and vault access requires authentication.
- [x] Design it (spec): `/architect private vault`
Spec [0002](../specs/0002-private-vault.md) · code in `src/app/settings/private-vault.tsx`, `src/features/settings/capabilities/runtime-capabilities.ts`, `src/lib/db/store.ts`
- [x] Build it: `/develop private vault`
  - [x] Storage and lock thread: SQLite folder keys, fail closed public snapshot, vault lock scope (AC-1, AC-3, AC-4, AC-6, AC-8, AC-9, AC-12, AC-13, AC-14)
  - [x] Vault screen: folder list, add picker, remove confirmation, empty state (AC-1, AC-2, AC-7, AC-11, AC-15)
  - [x] Ordinary consumers and derived values switch to the public snapshot (AC-3, AC-9)
  - [x] Vault browsing, playback, and vault only search (AC-5, AC-10)
  - [x] Edge hardening, web state, and honest privacy wording (AC-8, AC-12, AC-15)
- [ ] Verify it: `/check verify private vault`
- [ ] Test it: `/test private vault`

## Slice 2: Audio effects path

### M. Audio effects that really apply · in-progress · blocked by engine

Make equalizer presets, bass boost, and crossfade real playback behavior instead of preference only UI.
**Done when:** a user can choose an effect and hear it apply during playback, and unsupported engines show a clear disabled state.
- [x] Design it (spec): `/architect audio effects that really apply`
Spec [0003](../specs/0003-audio-effects.md) · code in `src/components/settings/EqualizerSettings.tsx`, `src/stores/equalizer-store.ts`, `src/app/settings/audio/effects.tsx`, `src/features/settings/capabilities/runtime-capabilities.ts`
- [x] Honest disabled state: every effect the engine cannot apply names the engine gap instead of a generic reason (`capabilityForSetting`).
- [ ] Apply the effects: needs an engine with a filter stage (`react-native-audio-api`). Not possible with `expo-audio`; see spec 0003.

**Decision taken (spec 0003):** keep `expo-audio` for this release, disable what it cannot do, and ship no fake effect. Saved values stay so a later engine can apply them. Crossfade is deferred with the engine work, because two players with a stepped ramp rewrites the transport path and needs device testing.

## Slice 3: Playback reliability and smoke coverage

### N. Smoke coverage · in-progress

Expand Maestro flows beyond tab labels and one folder assertion to cover the main library and playback paths.
**Done when:** smoke flows open the app, find media, play a track, open search, and pass through the private vault guard.
- [ ] Extend the flows: `/develop smoke coverage`
code in `.maestro/smoke-tabs.yaml`, `.maestro/smoke-folders.yaml`

### 1. Interruption handling · in-progress

Handle calls, headset events, and audio focus changes so playback pauses or resumes predictably.
**Done when:** an interruption pauses playback and a completed interruption resumes only when the app was playing before it.
code in `src/lib/audio/interruption.ts`, `src/stores/player-store.ts`
- [x] Design it: `expo-audio` emits only `playbackStatusUpdate`, so a stop the app did not ask for is the interruption signal. A ledger records the last play intent, whether the user paused, and whether a resume is owed.
  - Grace window (1500 ms) after a play or replace, so the first `playing: false` tick is not read as an interruption.
  - A user pause is never resumed automatically.
  - Resume happens once: on app foreground, or after 1200 ms while the app stays in front, and only when "continue after interruption" is on.
- [x] Fix the resume that could never fire: the background handler now records whether playback was running when the app left the foreground, instead of relying on a flag that the pause path cleared.
- [ ] Verify on a device: call, headset unplug, and another app taking audio focus.

## Slice 4: Usability cleanup

### 2. Accessibility and readability pass · planned

Apply the baseline labels and readable text this product chose, across player controls, library rows, and settings.
**Done when:** controls have useful labels, dynamic text stays readable, and no primary action depends on color alone.
- [ ] Apply the baseline: `/develop accessibility and readability pass`
  - [x] Audit (2026-12-13): the baseline is already wired into the shared primitives. `useLargeControls` sets 44 dp minimum and 56 dp when on (`IconButton`, `AppButton`, `SettingRow`); `useHighContrast` swaps the palette in `useResolvedTheme`; `useMotionEnabled` gates animation in `PressableScale`, `Skeleton`, `Loader`, `FloatingTabs`; `useScreenReaderOptimized` adds hints in `SettingRow` and `ContinueCard`; haptics are gated by `use-setting-haptics`.
  - [x] Every audio and video transport control carries a spoken label and state (`Scrubber`, `VolumeSlider` expose `accessibilityValue` and increment/decrement actions; selected states use `accessibilityState`).
  - [ ] Remaining: the device pass with TalkBack and VoiceOver, after the smoke flows run.

### 3. Placeholder route cleanup · done

Remove or finish the remaining coming soon screens so the app does not advertise unfinished areas.
**Done when:** every reachable settings route either works or is hidden behind a clear decision, and no link lands on a generic placeholder.
- [x] Decide and clean the routes: `/develop placeholder route cleanup`
  - [x] Removed `/settings/become-supporter`, `/settings/send-feedback`, and `/settings/stream-url`. No screen, tab, category, or settings search entry linked to them, so they were dead routes. Supporter payments and streaming URLs stay deferred, so their screens stay gone until a decision is made.
  - [x] Removed `src/components/settings/settings-placeholder.tsx`, the shared "Coming soon" shell that only those three routes used.

**Decisions taken:**
- A route that only says "Coming soon" is deleted, not disabled. Disabling keeps a screen that search and tiles can still reach, which is the problem this item exists to fix.
- Feedback and supporter screens come back as real flows only when their product decisions are made. Until then the app does not offer them.
- The Settings tab keeps the label Settings, and `/settings` gained a back button so the tab is not a dead end. The profile shortcut on that header was removed because it pushed the tab the user just came from.

## Slice 5: Release proof

### 4. Release readiness pass · planned

Run the real gates, smoke flows, and a device walkthrough of the core loop before calling the app finished.
**Done when:** lint, typecheck, and all Maestro flows pass, and the scan, browse, play, and resume path works on a real device or emulator.
- [ ] Run the pass: `/develop release readiness pass`

## Deferred

Out of scope for this build pass, kept so the plan stays honest.
- **Streaming URLs**: remote streams as a first class source · needs a decision
- **Supporter payments**: paid extras and billing · needs a decision · GA
- **Accounts and sync**: preferences and libraries across devices · needs a decision · GA
- **Crash and usage tracking**: error reporting and core events · needs a decision
- **Localization and store legal work**: translations, privacy policy, and data controls · needs a decision

## Legend

**The decision box.** Every feature that needs a decision carries one box, the box whose label ends with `(spec)`. Skills locate it by that suffix, never by an exact label. Every other box is an execution box.

**Feature lifecycle**: the scope updates as a feature moves; each row is what it shows and who sets it.

| State | Set by | The feature shows |
|---|---|---|
| `planned` · needs a decision | `/scope` | one box, `Design it (spec): /architect <feature>` |
| `in-progress` (designed) | **`/architect` at spec capture** | `Design it` ticked; spec linked; `Build it: /develop <feature>` plus 2 to 5 milestones; the tier closing boxes; any surfaced follow up enrolled |
| `in-progress` (building) | `/develop` | milestone sub boxes tick one by one, code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` and milestones ticked, `Verify it` ticked |
| `done` | you, when you decide it is | boxes you ran ticked, skipped ones marked skipped, the tier last stage complete; `/sync` captures conventions |

- **Next step** = the first unticked box, always a command or a tracked milestone.
- **needs a decision** = run `/architect` first, otherwise straight to `/develop`.
- **Atomic build tasks live in the spec**, not here. The scope carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `existing` and `dropped`.
- **Approach tag** beside a heading overrides the project default for that feature, no tag means it inherits.
- **Workflow tier tag** beside a heading sets that feature rigor above or below the project default, no tag inherits.
- **Workflow** is the project default, what runs after `/develop`: Beta means `/check verify` then `/test`. An unratified decision stays flagged but never blocks `done`.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
