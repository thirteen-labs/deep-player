# 0002. Private vault for library folders

**Date**: 2026-12-11
**Status**: In Progress

## Summary

This design turns the placeholder vault into a real area that hides chosen library folders from everyday browsing. A vault entry is a normalized folder path taken from a track URI, stored in SQLite, and tracks under that path are filtered from public lists in one place. Opening the vault always asks for device authentication, even when the app lock setting is off. This is a privacy filter for normal screens, not file encryption.

## Context

Deep Player scans media into a local SQLite database. The Folders tab currently shows seeded virtual folders and generated video series folders, not device directories. Real directories can still be identified from the parent path of each track URI. The scope asks for a private area that hides selected folders from ordinary browsing and opens only through app lock.

Two placeholder screens exist for this idea. `src/app/settings/private-vault.tsx` is linked from the User tab and shows an empty placeholder. `src/app/settings/privacy/private-folders.tsx` is linked from the privacy category and from four settings search entries. The `privacy.hidePrivateFolders` setting exists but has no behavior, and `system.privateFolders` is reported as false. Without a decision here, these two routes and one dead setting keep promising a feature that does not exist.

The app already has the pieces this needs. `AppLockGate` calls `expo-local-authentication` in one place and relocks on background. SQLite writes are serialized through `enqueueDbTask`. The media list engine works over a detached snapshot, so a store level public view can be added without changing every screen's data source. The build approach recorded in `docs/scope/scope.md` is Tracer Bullet, so the plan stands up a thin working thread through storage, gate, and screen before thickening the edges.

> ⚠️ Premise note: The name private vault suggests protected data, but this design hides folders from normal screens rather than encrypting files. Anyone with direct access to device storage can still read the media. The right framing is a privacy filter for everyday browsing, gated by the device lock, not a secure store. The engineer chose this scope explicitly.

## Requirements

**User stories**:

- As a user, I want to move a folder out of ordinary lists so casual browsing does not show it.
- As a user, I want to open my vault with my device lock so nobody who picks up my phone can see those folders.
- As a user, I want to browse and play hidden tracks from the vault so moving a folder does not lose my media.

**Acceptance criteria** (the contract, each criterion is independently checkable):

- **AC-1**: A user can add any eligible library folder from the vault picker. Eligible folders are normalized parent paths from non hidden tracks, excluding paths already vaulted, root paths, and opaque URIs. The entry persists in SQLite and survives a restart.
- **AC-2**: A Remove from vault control on each vault folder row removes the folder after a confirmation. Its row is deleted and its tracks return to all ordinary lists immediately.
- **AC-3**: Ordinary lists, folder counts, smart lists, universal search, and recently played exclude tracks whose normalized folder path equals or sits below a vault folder path. The tracks themselves remain in SQLite, and every public aggregate is derived from the same public track list.
- **AC-4**: Opening `/settings/private-vault` requires device authentication on iOS and Android, even when `privacy.appLockEnabled` is false. A successful unlock sets an in memory vault unlocked flag that every vault read and mutation checks. Leaving the route, backgrounding the app, or turning app lock on clears that flag, and a device with no usable authentication keeps the vault closed.
- **AC-5**: While unlocked, the vault lists its folders in `addedAt` order and tapping one shows its tracks through the existing list components. Those tracks play normally and record history, and the queue and up next list come from that vault track list.
- **AC-6**: While locked, the vault shows the overlay with the heading Vault is locked, the body Authenticate to open your private vault, and an Unlock vault button with the matching accessibility label. A failed authentication leaves a Try again button and the operating system passcode fallback.
- **AC-7**: The Add folders action opens a picker that lists distinct parent paths from non hidden tracks with a display name and non hidden track count, sorted by name then key. Vaulted folders, root paths, and opaque URIs are absent. Seeded virtual folders and generated smart folders are never offered.
- **AC-8**: On a successful load, vault entries with no matching tracks are removed inside one queued transaction. An empty or failed load never prunes. Tracks added by a later scan under a surviving folder path are hidden automatically.
- **AC-9**: Every vault write goes through `enqueueDbTask`. The public track list starts empty before the first successful load and never falls back to the full library, so a scan or library load overlapping a vault change cannot briefly expose hidden tracks.
- **AC-10**: The vault has its own search field that finds hidden tracks only while unlocked. Universal search never returns them, and cached search results are cleared when the vault locks or its membership changes.
- **AC-11**: An empty vault shows the heading Your vault is empty, explains that the vault hides folders from the app but not from someone with access to the device storage, and offers an Add folders action.
- **AC-12**: `system.privateFolders` reports true on iOS and Android and false on web. When it is false, the vault route shows Private vault is available on iOS and Android only, and every vault entry point, including the User tab link and related settings search entries, is hidden.
- **AC-13**: `/settings/privacy/private-folders` uses a replace redirect to `/settings/private-vault`. The `privacy.hidePrivateFolders` field stays in the schema and its stored value is ignored. Only its settings UI entry is removed.
- **AC-14**: Vault entries live outside the settings envelope, so settings export and import can never carry or restore them.
- **AC-15**: Vault screens use the themed text already applied across the app, with accessibility labels Add folders, Remove <name> from vault, Unlock vault, and Search hidden tracks on their controls.

## Options considered

### Option 1: SQLite folder keys with a public track snapshot

Store one row per normalized folder path in a new SQLite table. On load, derive a public track list from all tracks minus tracks at or below vault folder paths, and point ordinary screens at it. The vault reads the full list behind the lock.

**Pros**:

- One enforcement point for every ordinary screen.
- Entries survive restarts and stay out of settings backup.
- New tracks under a vault path are hidden without extra bookkeeping.

**Cons**:

- Adds a store field and a consumer audit across screens.
- Path matching must be identical at write time and read time.

### Option 2: Mark vault tracks with the existing hidden flag

Set `tracks.hidden` for tracks in a vault folder and reuse the blacklist path.

**Pros**:

- No new table and no second snapshot.
- Every existing query that filters hidden tracks works at once.

**Cons**:

- Collides with the hidden track blacklist and its unhide flow.
- No record of which folder was vaulted, so the vault cannot show its folders.
- Unhiding a single blacklisted track could expose a whole vault folder.

### Option 3: Persist vault entries in the settings blob

Add folder paths to the privacy section of settings, validated by the existing Zod schema.

**Pros**:

- Reuses validation, migration, and storage already in place.
- Smallest new persistence surface.

**Cons**:

- Settings reset would clear the vault.
- Backup rules would need special handling for private paths.
- Mixes a library concept into preference state.

### Option 4: Use `folders.id` as the vault key

Store the id of a row in the existing `folders` table.

**Pros**:

- Reuses an existing identifier and its display name.

**Cons**:

- The table holds virtual folders and generated video series, not device directories.
- Most music folders could not be vaulted, which defeats the user goal.

## Decision

**Chosen option**: Option 1: SQLite folder keys with a public track snapshot.

A vault entry is a normalized folder path from a track URI. Ordinary screens read a public snapshot derived from that list, and the vault reads the full snapshot only behind a checked device lock.

## Rationale

The app has no device folder entity, so the only stable way to identify a real directory is the track URI. The existing `folders` table cannot carry this feature, and the hidden flag already has a different job. Keeping entries in SQLite also respects the rule that library data belongs in SQLite while settings hold preferences only.

A public snapshot is chosen over per screen filters because there are many track consumers, including search, continue watching, playlists, and smart lists. Adding a predicate to each one invites drift, which is exactly the failure the code reuse standard is meant to prevent. The snapshot starts empty and is rebuilt from the loaded tracks, so the first frame cannot show hidden tracks by accident. The cost is bounded by the library size.

Calls made for the remaining details. Normalization decodes the path, strips query and fragment, collapses repeated separators, and trims trailing separators while preserving case. The runner up, lowercasing keys, would merge distinct directories on case sensitive filesystems. A vault folder hides its whole subtree, with a separator boundary so a folder named Music does not match Music2. Root paths and opaque URIs are rejected because they cannot name a real directory. The display name is derived from the last path segment of the key at render, with the full key as fallback. The runner up, storing a user supplied label, adds a field and UI for little value. `addedAt` is Unix milliseconds stamped at insert time, and the vault lists folders by that value in ascending order. The runner up, no timestamp, leaves entries with no stable order. Stale cleanup derives folder paths from all rows in `tracks`, including hidden ones, so blacklisting every track in a folder does not silently delete its vault entry. The runner up, deriving from loaded public tracks, would do exactly that. Cleanup runs only after a successful load, inside one queued transaction. `system.privateFolders` is true only on native platforms, because local authentication is a native API. The runner up, true everywhere, would promise a guarantee web cannot deliver. The second placeholder route becomes a replace redirect, because two homes for one feature will drift. The runner up, keeping two screens, duplicates navigation and splits the privacy toggles from the vault they describe.

## Feature design

**Data model sketch**:

| Entity | Key | Fields | Notes |
|---|---|---|---|
| `vaultFolders` new SQLite table | `folderKey TEXT PRIMARY KEY` | `addedAt INTEGER NOT NULL`, Unix milliseconds | No foreign key and no stored display name. A track is linked when its normalized folder path equals or sits below `folderKey`. |
| `tracks` existing table | `id TEXT PRIMARY KEY` | Unchanged | `hidden` keeps its blacklist meaning. Vault operations never write this table. |
| `folders` existing table | `id TEXT PRIMARY KEY` | Unchanged | Virtual and generated series folders. Never eligible for the vault. |
| `DbStore` in memory | Not persisted | `tracks`, `publicTracks`, `vaultFolders` | `tracks` is the full non blacklisted library. `publicTracks` starts empty and becomes the filtered view only after a successful load. |
| `vault-access` in memory | Not persisted | `vaultUnlocked` boolean | Set by `AppLockGate` after successful vault authentication. Every vault read and mutation checks it. |

**State transitions**:

- Vault folder: absent, then vaulted on add, then absent on remove or on stale cleanup at load. There is no archived state.
- Vault lock: locked on route entry, unlocked after successful authentication, locked again on route exit, on app background, or when app lock is turned on. Authentication does not depend on `privacy.appLockEnabled`.
- Playback: a track already playing when its folder is vaulted keeps playing to the end. Its pending up next items are replaced with public tracks when the vault locks, so the player cannot show hidden tracks from a normal screen.

**API surface**:

| Function or surface | Inputs | Outputs | Auth | Key errors |
|---|---|---|---|---|
| `loadVaultFolders` in `useDbStore` | none | Populates `vaultFolders` and rebuilds `publicTracks`, prunes stale keys only after success | none, called after hydration | SQLite failure keeps `publicTracks` empty and surfaces in screen error state |
| `addVaultFolder(folderKey)` | eligible folder key, required | New row, refreshed `publicTracks` | `vaultUnlocked` checked before mutation | Locked call is rejected; duplicate key is a no op; empty or opaque key is rejected; SQLite failure surfaces in screen |
| `removeVaultFolder(folderKey)` | existing folder key, required | Row deleted, refreshed `publicTracks` | `vaultUnlocked` checked before mutation | Locked call is rejected; missing key is a no op; SQLite failure surfaces in screen |
| `getEligibleFolders` | loaded `tracks` and `vaultFolders` | Folders with key, derived name, and non hidden count | `vaultUnlocked` checked | Empty library returns an empty list |
| `getVaultTracks` | loaded `tracks` and vault keys | Tracks at or below a vault folder path | `vaultUnlocked` checked | Locked call returns empty; empty vault returns an empty list |
| `isVaultUnlocked` and `setVaultUnlocked` in `vault-access` | boolean from `AppLockGate` | Current vault lock state | native auth only | Failure or no passcode leaves the flag false |
| `AppLockGate` vault scope | pathname, settings, app state | Locked or unlocked view, updates the vault flag | `LocalAuthentication` with passcode fallback | Auth failure keeps the gate visible with Try again |
| `detectRuntimeCapabilities` | `Platform.OS` | `system.privateFolders` true on native, false on web | none | Probe failure keeps conservative false |
| `/settings/private-vault` | route | Vault screen, locked overlay, or web unsupported state | device auth on native | Locked users see the gate, not vault content |
| `/settings/privacy/private-folders` | route | Replace redirect to the vault route | inherited | No content is rendered at the old path |

**Value sourcing**:

| Action | Value produced or displayed | Source |
|---|---|---|
| Add folder | `folderKey` | Derived from `track.uri` parent path by the normalization rule in Rationale |
| Add folder | `addedAt` | Device clock in Unix milliseconds at insert time |
| Picker and vault render | Display name | Derived from the last segment of `folderKey` at render, full key as fallback |
| Picker render | Eligible folders | Derived from non hidden tracks, excluding vaulted, root, and opaque paths, sorted by name then key |
| Picker render | Track count | Non hidden tracks whose normalized path equals or sits below the folder key |
| Load | `vaultFolders` | `SELECT * FROM vaultFolders ORDER BY addedAt ASC` through the database queue |
| Load | Stale folder set | Parent paths from every row of `tracks`, including hidden rows, read only after a successful load |
| Load and every vault edit | `publicTracks` | `tracks` minus tracks at or below any vault key. Empty before the first successful load. |
| Vault list | Folder contents | `tracks` filtered by vault keys in one helper, sorted by name then key |
| Vault search | Search results | Existing `matchesSearch` over `getVaultTracks` while unlocked, cache cleared on lock or membership change |
| Locked screen | Overlay copy and Retry state | Fixed strings in AC-6 and the `AppLockGate` auth result |
| Empty screen | Heading, explanation, and action | Fixed strings in AC-11 |
| Web route | Unsupported message | Fixed string in AC-12, selected by `system.privateFolders` |
| Vault control labels | Accessibility labels | Fixed strings in AC-15 |
| Playback from vault | Track id and queue order | Selected row and displayed order in the vault track list |
| Ordinary playback | Queue, up next, and media session metadata | Public track list, rebuilt when vault membership changes or the vault locks |
| History behavior | Saved position and last played time | Existing `recordPlayback` path, unchanged |

**Consumer matrix**:

- Must read `publicTracks`: music and video tabs, folders tab and folder detail, search, continue watching, artists, albums, playlists, video playlist, smart lists, library lists, ordinary queue, up next, public aggregates, and media session metadata.
- Keep reading `tracks`: vault screens behind the lock, the offline cache warmer, and database diagnostics. Those are not ordinary browsing surfaces and need the full library.

**Key invariants**:

- `vaultFolders.folderKey` is unique. A track is public if and only if its normalized folder path is not equal to and does not sit below a key in that table.
- The vault unlocked flag is false by default. Vault reads and mutations fail closed when it is false.
- `publicTracks` is empty until the first successful load. No screen falls back to `tracks` while the vault state is unknown.
- Stale pruning runs only after a successful load, inside one queued transaction. An empty result never triggers pruning on its own.
- All vault writes go through `enqueueDbTask`. Reads used by the snapshot come from the store, not from ad hoc queries in screens.
- Vault operations never touch `tracks.hidden`, playback history, or media files.
- The normalization and subtree matching helpers are the only places that compare folder paths. Screens never compare raw URIs.
- Cached search results and pending up next items sourced from vault tracks are cleared when the vault locks or its membership changes.
- Settings export and import never carry vault rows.
- No role model exists. Any user who can unlock the device can enter the vault.

**Security model**:

Device owner only. `AppLockGate` owns authentication through `LocalAuthentication` with the operating system passcode as fallback. A device with no usable biometrics or passcode cannot open the vault and sees Try again. The vault does not encrypt files and does not create an application PIN. A person with direct access to device storage can still read the media, and the empty state says so plainly. Screenshots and app switcher snapshots taken while the vault is unlocked are controlled by the operating system and cannot be suppressed by this feature. No regulated data is in scope.

**Critical test scenarios**:

- Happy path: add a folder from the picker, restart the app, unlock the vault, open the folder, play a track, then remove the folder with confirmation and find its tracks back in music. Verifies **AC-1**, **AC-2**, **AC-5**.
- Exclusion: search for a track before and after vaulting its folder, and check folder counts, smart lists, playlists, recently played, and seeded folders. Verifies **AC-3**, **AC-7**, **AC-10**.
- Empty and copy: open a fresh vault and check the empty heading, explanation, action, and accessibility labels. Verifies **AC-11**, **AC-15**.
- Pruning safety: a rescan removes vaulted tracks and adds new ones under a surviving path, then a failed load must not prune anything. Verifies **AC-8**.
- Concurrency and cold start: start a library scan and a vault edit together, and check that the public list is empty before the first successful load. Verifies **AC-9**.
- Auth: open the vault with app lock off, fail authentication, retry with the passcode, then leave the route and confirm a fresh prompt on return. Check a device with no passcode stays closed. Verifies **AC-4**, **AC-6**.
- Platform and routes: open the route on web, check the unsupported message and hidden entry points, then open the old private folders path and confirm the redirect. Verifies **AC-12**, **AC-13**.
- Backup: export and import settings with a vault entry present and confirm the entry is neither written nor removed. Verifies **AC-14**.

## Build plan

The order follows Tracer Bullet. The first three tasks carry a thin working thread from SQLite through the gate to the screen. Later tasks thicken one surface at a time while keeping the thread runnable.

- [x] 1. Add the `vaultFolders` table and its type with `folderKey` and `addedAt` in Unix milliseconds. Extend `useDbStore` to start `publicTracks` empty, rebuild it with subtree matching after a successful load, and prune stale keys in one queued transaction. Keep display names derived at render. The migration is one small schema addition, landed with this thin thread. Satisfies **AC-1**, **AC-3**, **AC-8**, **AC-9**, **AC-14**.
- [x] 2. Add the vault scope to `AppLockGate` and the `vault-access` flag, check that flag in vault reads and mutations, set `system.privateFolders` true on native builds, use a replace redirect for the old route, and hide every vault entry point when the capability is false. Satisfies **AC-4**, **AC-6**, **AC-12**, **AC-13**.
- [x] 3. Replace the placeholder vault screen with a folder list ordered by `addedAt`, an Add folders picker that excludes vaulted, root, and opaque paths, a confirmation on Remove from vault, the fixed empty state, and the accessibility labels. Do not touch the settings envelope. Satisfies **AC-1**, **AC-2**, **AC-7**, **AC-11**, **AC-14**, **AC-15**.
- [x] 4. Switch every ordinary consumer listed in the consumer matrix from `tracks` to `publicTracks`, including queue, up next, public aggregates, and media session metadata. Clear cached search results and pending up next items on lock or membership change. Satisfies **AC-3**, **AC-9**.
- [x] 5. Add the vault folder track list, playback from that list with its own queue, and the vault only search field. Satisfies **AC-5**, **AC-10**.
- [x] 6. Harden the edges: new tracks under a vault path, a track playing while its folder is vaulted, the web unsupported state, the honest privacy wording, and the case where a device exposes no usable folder paths. Satisfies **AC-8**, **AC-12**, **AC-15**.

## Consequences

**Positive**:

- One place decides which tracks are visible, so lists cannot drift apart.
- The vault survives restarts and stays out of settings backup.
- Existing player, list, and authentication components are reused rather than copied.

**Negative / tradeoffs**:

- The app still offers no file encryption, so the vault protects casual browsing only.
- The public list is empty until the first successful load, so ordinary screens can briefly show no tracks at startup.
- Every screen that reads tracks must be audited once, and a future screen can accidentally use the full list.
- Path keys depend on URI shape. A scan that changes URI roots will treat the folder as new and prune the old entry. Devices that expose only opaque content URIs will have no eligible folders, and the empty state must say so.
- Locking the vault replaces pending up next items sourced from hidden tracks, which changes the upcoming queue while the current track finishes.
- The retired privacy setting leaves a stored value that no longer controls anything.

**Neutral**:

- No new environment variables, credentials, or native modules.
- SQLite gains one table and the store gains one public snapshot field.
- The two vault related routes become one real screen and one replace redirect.

## Follow-up

- [ ] `/sync` should reconcile the build approach in `AGENTS.md` with the Tracer Bullet note in `docs/scope/scope.md`, and add a pointer to this spec from the settings and media list context files.
- [ ] Repoint the `clearHistoryOnExit`, `hideRecentMedia`, and `hideSensitiveThumbnails` entries in `settings.registry.ts` away from the redirected private folders route.
- [ ] Confirm the retired `privacy.hidePrivateFolders` field stays in migrations and validation so older stored values still hydrate safely.
- [ ] Add a Maestro flow for vault add, remove, and locked route entry as part of the smoke coverage slice.
- [ ] Confirm that database diagnostics should count vault tracks in its totals. This spec assumes yes.
- [ ] Verify on a real Android device whether media library URIs expose usable parent paths. If they do not, the picker stays empty by design and the empty state must explain it.
