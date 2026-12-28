This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Stack

- **Language / Runtime**: TypeScript 6 with `strict: true`, Node 24; path aliases `@/*` → `src/*` and `@/assets/*` → `assets/*`.
- **Framework**: Expo SDK 58 / React Native 0.88 / React 19, Expo Router with typed routes and the React Compiler enabled.
- **Key dependencies**: `expo-sqlite` (local database), `expo-audio` + `expo-video` (playback), `expo-media-library` (scanning), `zustand` + `zod`, NativeWind 5 / Tailwind 4, FlashList, `react-native-mmkv`.
- **Package manager**: npm (`package-lock.json`). No `bun.lock` exists in this repo, so use `npx` and never `bunx`.

## Build approach

Tracer Bullet (close each gap end to end through storage, native bridge, screen, and verification).

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions

npm ci                      # install (this repo is npm, not bun)

npm run android             # local Android dev build, required: Expo Go cannot run this app
npm run ios                 # local iOS dev build
npm run web                 # start the web target

npm run lint && npm run typecheck   # the two gates CI enforces

npx maestro test .maestro/smoke-tabs.yaml      # smoke tests, needs a device or emulator
npx maestro test .maestro/smoke-folders.yaml
```

Run lint and typecheck before declaring any task done.

## Specs

Specs live in `docs/specs/` (`NNNN-title.md` or `NNNN-title/index.md`), and the living scope is `docs/scope/scope.md`.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Styling is NativeWind 5 on Tailwind 4 CSS first: `global.css` at the repo root, no `tailwind.config`, and `metro.config.js` wraps Metro with `withNativewind`.
- SQLite `deep-player.db` is the durable store; MMKV mirrors hot values for synchronous reads. Serialize multi table work through `enqueueDbTask` (`src/lib/db/queue.ts`): overlapping a library scan with a library load breaks the app right after the scan.
- Settings screens never call native modules. `SettingsRuntime` (`src/features/settings/runtime/settings-runtime.tsx`) is the single native bridge, so keep every native call behind it.
- `android/` and `ios/` are gitignored and CI regenerates them with `npx expo prebuild --platform android --clean`, so hand edits inside those folders are discarded.
- No unit test runner exists (there is no `test` script). The gates are `npm run lint`, `npm run typecheck`, and the Maestro flows in `.maestro/`.
- Platform variants use the `.web.tsx` suffix only (`app-tabs`, `animated-icon`, `app-icon`); there are no `.ios` or `.android` source variants.
- When the same behavior appears in more than one place and callers share a stable contract, extract it into a small shared helper or component. Keep divergent behavior local. See [docs/specs/0001-code-reuse-standard.md](docs/specs/0001-code-reuse-standard.md).

## Agent skills

- [architect](.agents/skills/architect/): `jsmastery-pro/skills`, design decisions and build specs
- [audit](.agents/skills/audit/): `jsmastery-pro/skills`, bootstrap AI context (AGENTS.md)
- [check](.agents/skills/check/): `jsmastery-pro/skills`, verify behavior and review code before merge
- [debug](.agents/skills/debug/): `jsmastery-pro/skills`, find and fix a bug's root cause
- [develop](.agents/skills/develop/): `jsmastery-pro/skills`, build features from an approved design
- [document](.agents/skills/document/): `jsmastery-pro/skills`, human-facing prose about a change
- [scope](.agents/skills/scope/): `jsmastery-pro/skills`, turn a product idea into a living scope
- [sync](.agents/skills/sync/): `jsmastery-pro/skills`, keep durable knowledge current after a change
- [test](.agents/skills/test/): `jsmastery-pro/skills`, write tests for code you built or changed

## Context files

- [src/features/settings/AGENTS.md](src/features/settings/AGENTS.md): settings subsystem, its store, schema, migrations, and the single native bridge.
- [src/features/media-lists/AGENTS.md](src/features/media-lists/AGENTS.md): unified music, video, and smart list architecture.
- [src/lib/db/AGENTS.md](src/lib/db/AGENTS.md): SQLite schema, migrations, store, and serialized task queue.
- [src/lib/media-engine/AGENTS.md](src/lib/media-engine/AGENTS.md): scan pipeline, discovery, enrichment, pruning, checkpoints, and publish helpers.
- [src/lib/vault/AGENTS.md](src/lib/vault/AGENTS.md): vault folder keys, public and vault track filters, and the unlock flag.
- [src/stores/AGENTS.md](src/stores/AGENTS.md): playback state machine, shared audio engine, interruptions, and session persistence.
