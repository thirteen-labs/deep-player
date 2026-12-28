# 0004. Paged SQLite library reads: rationale

## Context

The app currently loads every visible and hidden track from `deep-player.db` into `useDbStore` at startup (`src/lib/db/store.ts:234`), duplicates them into `publicTracks`, and runs search, filter and sort in JavaScript over the full arrays (`src/features/media-lists/services/media-query.service.ts:217`). At 10,000 plus files this keeps thousands of records in React state and rebuilds derived views on every scan publish. The Instant File Discovery Engine finalization requires that large libraries stay smooth without loading thousands of records into React state unnecessarily.

Two SDK 58 facts shape the design. First, `expo-sqlite` has no API to register a custom SQLite collation, so SQLite cannot natively reproduce the app's `localeCompare` ordering for title, artist and album. Second, vault folder matching uses `folderKeyFromUri` (`src/lib/vault/vault-paths.ts:22`), which rejects opaque `content://` URIs; the existing `tracks.folderPath` column does not follow that rule, so SQL cannot currently reproduce vault exclusion exactly. `playCount` sorting also has no data source in SQLite or MMKV today, so every row evaluates to zero.

The read path must preserve exact ordering, vault privacy, hidden row exclusion, debounced local search, FlashList recycling, playback queue behavior and fail closed error states. Pass 1 of the instant discovery work already made scanning progressive; this decision addresses the remaining read side. It is one decision, and full text search remains a separate decision.

> ⚠️ Premise note: the next plan gates this scale work on physical Android baseline numbers from Step 1, which do not exist yet. Designing ahead is useful, but implementation should start only after the Step 1 baseline is recorded, and should use the strangler approach below so the existing working snapshot stays intact until the paged path is proven on 10,000 plus files.

## Options considered

### Option 1: Full SQLite paging with NOCASE collation

Push filters, sorting and keyset cursors entirely into SQLite using `COLLATE NOCASE`, accepting small ordering differences on accented and punctuated titles. (basis: SDK 58 `expo-sqlite` documented API)

**Pros**:
- One query per page, no sort key list in memory.
- Fastest native path and simplest cursor logic.

**Cons**:
- Title, artist and album order can differ from `localeCompare`, violating the current sort contract.
- Collation differences also make SQL keyset predicates disagree with user visible order.

### Option 2: Normalized lowercase sort key columns

Store precomputed lowercase sort keys for text columns and page entirely in SQLite. (basis: SQLite indexing practice)

**Pros**:
- Fast and indexable without custom collation support.
- Avoids sorting in JavaScript.

**Cons**:
- Adds several columns and write maintenance to the discovery upsert.
- Still differs from `localeCompare` on accents and punctuation, so exact parity is not achieved.

### Option 3: SQL key pairs, exact JavaScript sort, ID based row fetch

Once per query generation, SQLite returns lightweight `(id, sortKey)` pairs plus filter columns. JavaScript applies the exact `sortMedia` comparator to build one ordered ID snapshot, then each page fetches full `Track` rows only for its 100 IDs. (basis: exact `sortMedia` contract in `src/features/media-lists/services/media-query.service.ts`, SDK 58 `expo-sqlite` prepared statements and parameter binding)

**Pros**:
- Exact sort parity without a custom collation, including accents, punctuation, null placement and `favoritesFirst`.
- Loaded pages are anchored to a snapshot of ordered IDs, so concurrent inserts during a scan cannot shift or duplicate them.
- Keeps thousands of `(id, sortKey)` pairs rather than thousands of full track objects in memory.

**Cons**:
- Two SQL steps per page plus an ID list rebuild on invalidation.
- Complex filters need overscan and JavaScript evaluation on fetched windows.

## Rationale

The sort contract is user visible and already deterministic with `localeCompare` and an id tie break. Because SDK 58 `expo-sqlite` offers no custom collation, any SQL only text ordering introduces a real behavioral regression on accented or punctuated titles. Fetching lightweight key pairs and sorting them in JavaScript keeps exact parity with minimal memory (an id and one sort value per row, not a full track object) and gives a stable ID snapshot that is immune to offset drift while scans insert files.

Exact vault filtering cannot come from the current `folderPath` column because `folderKeyFromUri` deliberately ignores opaque URIs such as `content://`. Adding `vaultFolderKey` computed through the same helper keeps one source of truth, while the JavaScript `publicTracksFrom` double filter protects against backfill gaps during migration. `playCount` sorting had no source at all, so adding a column incremented in `recordPlayback` closes an existing value sourcing gap rather than inventing new behavior. (basis: exact sort parity, vault privacy invariant, strangler pattern for live migrations)

## References

**Project sources**:
- `AGENTS.md`: Expo SDK 58 stack, Tracer Bullet build approach, serialized `enqueueDbTask` queue
- `src/lib/db/AGENTS.md`, `src/features/media-lists/AGENTS.md`: SQLite and list architecture conventions
- `instant-discovery-next-plan.md`: Step 1 baseline gate and Step 3 scale work
- `docs/reviews/2026-12-27-instant-discovery-audit.md`: audit and pass 1 changes
- `src/lib/vault/vault-paths.ts`, `src/features/media-lists/services/media-query.service.ts`, `src/lib/db/store.ts`: vault, sort and snapshot contracts

**Practices & standards**:
- Strangler pattern for live migrations
- Keyset stability with an ordered ID snapshot to avoid offset drift during concurrent writes
- Fail closed public snapshots for private content

**Links** (web verified):
- Expo SDK 58 SQLite: https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/
- Expo SDK 58 MediaLibrary: https://docs.expo.dev/versions/v58.0.0/sdk/media-library/
