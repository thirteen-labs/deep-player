# Deep Player

Deep Player is a local-first music and video player for iOS, Android, and web. It scans the device media library into an on-device SQLite database and provides browsing, playback, playlists, favorites, queue management, and offline playback without a backend.

## Features

- **Library scanning** — paginated import of audio and video from the device media library into SQLite, with delta sync, resumable checkpoints, background scans, deferred metadata enrichment, and incremental publishing
- **Tabs** — Folders, Music, Videos, and Settings (native tabs on iOS/Android, custom tab bar on web)
- **Continue watching** — bottom-right button resumes the most recent unfinished video
- **Music playback** — shared `expo-audio` engine, compact now-playing bar and full-screen player with lock-screen controls, background playback, queue, repeat, shuffle, speed, and volume
- **Audio effects settings** — equalizer presets and effect preferences persist; effects the current `expo-audio` engine cannot apply show an explicit disabled reason instead of pretending to work
- **Universal search** — top-bar search opens one page that finds songs, videos, artists, albums, playlists and folders
- **Browsing** — search, artists, albums, track lists, folders, and video smartlists (FlashList-backed), with paged SQLite reads for Music Songs and Videos All, and filters for media type, folder, date added, favorites, duration, size, and format/resolution
- **Per-list sorting** — artist, album, playlist, and folder detail screens expose the universal sort control and keep their own persisted sort order
- **Playlists** — create, rename, delete, and reorder collections; add tracks from any list
- **Favorites and history** — favorite tracks and recently played items
- **Private vault** — selected folders stay out of ordinary library lists, vault browsing requires app lock, and vault content is excluded from search and generated folders
- **Queue** — play next, add to queue, and remove from queue
- **Videos** — video library and immersive `expo-video` player with auto-hiding controls, ±10s seek, speed, fullscreen, Picture-in-Picture and background playback
- **Offline playback** — downloads tracks and artwork to the app document directory, warms the cache app-wide for music and video in the background, and persists local URIs
- **Settings** — unified Settings tab with registry driven category pages, offline settings search, backup and restore, database tools, and app lock controls
- **Theming and permissions** — Solar and Iconoir icons, palette-adaptive screens and overlays, theme picker, flex/grid list layout setting, media-library and notification permission controls, file picker
- **App icons** — runtime picker with 8 optional icons on iOS and Android
- **CI** — lint, typecheck, and release APK build via GitHub Actions

## Recent changes

### 2026-12-28

- Added paged SQLite reads for Music Songs and Videos All: 100 row pages up to a 2,000 row cap, exact sort parity with the in memory engine, vault filtering in SQL and JavaScript, and cached sort snapshots invalidated by store mutations.
- Reworked media discovery for faster first paint: small first page, page prefetch, reuse of unchanged rows, batched upserts, deferred metadata/thumbnail/size enrichment, delta sync markers, resumable checkpoints, pruned missing rows, and background scans.
- Added the private vault: vault folders are hidden from ordinary lists, search, and generated series folders, and vault browsing sits behind app lock.
- Unified settings into the Settings tab with registry driven category pages, offline settings search, backup/import, database tools, and removal of placeholder routes.
- Added player interruption handling, session restore, default shuffle, and a queue bottom sheet.
- Added honest audio effect capability states: equalizer and effect preferences persist, and unsupported effects show why they are disabled with `expo-audio`.

### 2026-11-27

- Set the app display name to **Deep Player** (`expo.name` in `app.json`); the slug, package name, EAS project, and database filename are unchanged.
- Extended the media filter sheet with media-type and folder chips and a validated `YYYY-MM-DD` date-added range. Music and video lists only offer types they can display, and virtual folders are excluded from folder filters.
- Added per-list, persisted sorting to artist, album, playlist, and folder detail screens (including video folders) through the shared universal sort control.
- Moved offline cache warming to a root-level component so the whole library is warmed regardless of the active tab; music and video downloads now use separate `cached-audio` and `cached-video` directories.
- Replaced plain "Smart"/"Smartlist" labels with a consistent arrow indicator on smart folder rows and sections.

## Tech stack

- Expo SDK 58 / React Native 0.88 / React 19
- Expo Router for file-based navigation
- `expo-sqlite` for local persistence
- `expo-media-library` for device scanning
- `expo-audio` and `expo-video` for playback
- Zustand for app and player state
- Zod for settings and persisted state validation
- FlashList for long lists
- NativeWind 5 / Tailwind 4 for styling, with Solar and Iconoir icons

## Getting started

Prerequisites: Node 24 and npm. Android builds also require JDK 17 and Android SDK 36; iOS builds require Xcode.

```bash
npm ci
cp .env.example .env   # optional; see "Environment" below
npm start
```

Because the app uses native modules, full functionality requires a development build rather than Expo Go:

```bash
npm run android        # local Android dev build (expo run:android)
npm run ios            # local iOS dev build (expo run:ios)
```

Or use EAS to create a cloud development build:

```bash
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
```

Install the build on a device or emulator, then start Metro with `npm start`.

## Scripts

| Script              | Command            | Purpose                  |
| ------------------- | ------------------ | ------------------------ |
| `npm start`         | `expo start`       | Start Metro              |
| `npm run android`   | `expo run:android` | Build and launch Android |
| `npm run ios`       | `expo run:ios`     | Build and launch iOS     |
| `npm run web`       | `expo start --web` | Run the web target       |
| `npm run lint`      | `expo lint`        | ESLint                   |
| `npm run typecheck` | `tsc --noEmit`     | TypeScript check         |

Run `npm run lint && npm run typecheck` before submitting changes.

## Environment

Public variables are bundled into the app. See `.env.example`:

| Variable                           | Default                      | Purpose                             |
| ---------------------------------- | ---------------------------- | ----------------------------------- |
| `EXPO_PUBLIC_APP_ENV`              | `development` / `production` | Environment shown in About & more   |
| `EXPO_PUBLIC_API_URL`              | empty                        | Reserved for future remote services |
| `EXPO_PUBLIC_ENABLE_NOTIFICATIONS` | `true`                       | Notification feature flag           |
| `EXPO_PUBLIC_ENABLE_ANALYTICS`     | `false`                      | Analytics feature flag              |
| `EXPO_PUBLIC_LOG_LEVEL`            | `debug` / `info`             | Client log level                    |

## Permissions

The app requests media library access to scan audio/video, optional notification permission for playback controls, and device authentication for app lock and the private vault. Missing permissions are requested automatically on launch; if access is permanently denied, use the Settings tab to open system settings. Settings pages also let you request permissions, pick individual files, scan or refresh the library, change the theme, and switch between the bundled app icons.

## Data and offline behavior

All metadata lives in a local SQLite database (`deep-player.db`), including folders, tracks, playlists, favorites, playback positions and play counts, scan markers, hidden rows, and vault folder keys. Music and video lists read pages from SQLite for flat library views and keep an in memory snapshot for the remaining views. Scans upsert device assets into `tracks` in batches and defer tag, thumbnail, and size work so results appear early. Offline caching downloads audio and video into separate `cached-audio` and `cached-video` directories under `Paths.document`, plus artwork alongside them, and stores local URIs. A root-level warmer covers the whole library with bounded concurrency, so cached items keep playing without network access.

## Project structure

```text
src/app/                      Expo Router routes (screens and layouts)
src/components/               Shared components and connected rows
src/components/ui/            Presentational UI primitives
src/config/                   Environment/config helpers
src/db/                       Local preference database helpers
src/features/media-lists/     Universal list engine: queries, paging, filters, sorting, layouts
src/features/settings/        Settings schema, store, migrations, runtime bridge, search, backup
src/hooks/                    Reusable hooks
src/lib/audio/                Shared expo-audio engine and interruption ledger
src/lib/db/                   SQLite schema, migrations, store, queue, invalidation bus
src/lib/library/              Scan facade and offline cache
src/lib/media-engine/         Paginated discovery, enrichment, indexing, publishing
src/lib/storage/              MMKV adapters, playback cache, player session
src/lib/vault/                Vault folder keys, filters, and unlock flag
src/stores/                   Player, sort, scan progress, and UI state stores
src/utils/                    Formatting, sorting, and async helpers
```

Non-route code stays outside `src/app/`. Native `ios/` and `android/` directories are generated by Expo prebuild and are not committed.

## Builds and CI

The EAS project is `@cadmus_labs/deep-player` (`bf15c266-ce64-45e4-8d43-4e3832be8c67` in `app.json`). Profiles in `eas.json`:

| Profile       | Purpose                           |
| ------------- | --------------------------------- |
| `development` | Internal development client build |
| `preview`     | Internal distribution build       |
| `production`  | Store build                       |

`.github/workflows/ci.yml` runs on pushes to `main`/`master`, pull requests, and manual dispatch. It runs lint and typecheck, then regenerates the Android project with `npx expo prebuild --platform android --clean`, runs `./gradlew :app:assembleRelease`, and uploads the resulting APK as the `deep-player-apk` artifact. This APK is debug-signed so it is installable; a production-signed release needs keystore secrets.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for EAS build, submit, OTA update, backup, and Maestro instructions, and [docs/PLAYERS.md](docs/PLAYERS.md) for the audio/video player design, configuration, and keyboard shortcuts.

## Smoke tests

Maestro flows live in `.maestro/`:

```bash
npx maestro test .maestro/smoke-tabs.yaml
npx maestro test .maestro/smoke-folders.yaml
```

The flows use the Android application id `com.deep.player`.
