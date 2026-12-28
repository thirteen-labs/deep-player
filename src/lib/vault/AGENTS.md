# Private vault

## Overview

Owns the path normalization and privacy predicates that keep vault folders out of ordinary library views, plus the in memory unlock flag checked by vault reads and mutations. The vault is a folder key boundary over SQLite rows, not a separate database.

## Key files

| File | Owns |
|---|---|
| `src/lib/vault/vault-paths.ts` | `folderKeyFromUri`, ancestor checks, public and vault track filters, stale key detection, eligible folder list |
| `src/lib/vault/vault-access.ts` | In memory `unlocked` flag, listeners, `requireVaultUnlocked` |

## Conventions

- `folderKeyFromUri` is the single source for vault folder keys. Use it instead of parsing URIs again.
- A `null` folder key (opaque URIs such as `content://`) stays public and never enters the vault.
- Folder keys use `/` separators and compare case sensitively. A key is at or below a vault folder only when equal or separated by `/`.
- `publicTracksFrom` is the JavaScript privacy filter. Paged SQL reads also apply vault predicates, so both layers must hide vault rows.
- `vault-access.ts` is the only lock flag. `AppLockGate` is its only writer. Vault reads and mutations call `requireVaultUnlocked`.
- Stale vault keys are pruned only when at least one track URI remains. An empty library snapshot never prunes.

## Gotchas

- `folderKeyFromUri` rejects root paths, opaque URIs, and encoded path separators and returns `null`. Do not loosen this or a crafted path can escape the vault boundary.
- `isPathAtOrBelow` includes the folder itself and its descendants. Do not replace it with a plain string prefix check, because sibling folder names can share a prefix.
- `listEligibleFolders` skips hidden tracks and excludes folders already at or below a vault key.
- `publicTracksFrom` returns the input array unchanged when there are no vault keys. Callers must not mutate the result as if it were always a copy.

## Related specs

- [Private vault spec](../../../docs/specs/0002-private-vault.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
