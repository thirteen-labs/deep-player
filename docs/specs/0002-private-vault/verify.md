# Verify: Private vault · spec 0002 · updated 2026-12-11
_Build gates passed 2026-12-11 (`npm run lint`, `npm run typecheck`). The steps below still need a device run; `/check verify private vault` can run them._

## UI / manual
- [ ] With app lock off, add a folder from the vault picker, restart the app, unlock the vault, confirm the folder persisted, open it, play a track, then remove the folder with confirmation and confirm its tracks are back in Music → AC-1, AC-2, AC-5
- [ ] Search a vaulted track title, and check folder counts, smart lists, playlists, recently played, and seeded folders before and after vaulting → vault tracks appear only before, never after → AC-3, AC-7, AC-10
- [ ] Open a fresh vault → heading "Your vault is empty", storage honesty explanation, and an "Add folders" action are shown; check the accessibility labels "Add folders", "Remove <name> from vault", "Unlock vault", and "Search hidden tracks" → AC-11, AC-15
- [ ] Vault a folder, then rescan so its tracks are gone and new tracks land under a surviving vault path → the gone entry is pruned after a successful load, the new tracks stay hidden, and a failed or empty load prunes nothing → AC-8
- [ ] Cold start with a vault entry present → ordinary lists show nothing until the first successful load finishes, never the full library → AC-9
- [ ] Open the vault with app lock off → device prompt appears, a failed attempt leaves "Try again", the OS passcode fallback unlocks, leaving the route relocks, and a device with no passcode stays closed → AC-4, AC-6
- [ ] While a vault track is playing with a queue behind it, vault its folder (or leave the vault) → the current track finishes, pending vault items leave the queue, and up next shows only public tracks → AC-5, AC-9
- [ ] Search from inside the unlocked vault → hidden tracks are found there only; universal search still never returns them, including after locking and unlocking again → AC-10
- [x] On web, open the vault route → "Private vault is available on iOS and Android only", and the User tab tile, privacy category card, and related settings search entries are hidden → AC-12
- [x] Open `/settings/privacy/private-folders` → it replace-redirects to the vault with no content at the old path; the retired hide setting has no UI entry → AC-13
- [ ] Export settings with a vault entry present, then import → the entry is neither written into the backup nor removed by the import → AC-14
- [ ] On a real Android device, confirm whether scanned media URIs expose usable parent paths; if they are opaque, the picker stays empty by design and says so → AC-1, AC-7

## Commands
- [x] `npm run lint` → clean → AC-1 to AC-15 (build health)
- [x] `npm run typecheck` → clean → AC-1 to AC-15 (build health)

## Acceptance-criteria coverage
- AC-1 covered by manual steps 1, 3, 12 · AC-2 by step 1 · AC-3 by step 2 · AC-4 by step 6 · AC-5 by steps 1, 7 · AC-6 by step 6 · AC-7 by steps 2, 12 · AC-8 by step 4 · AC-9 by steps 5, 7 · AC-10 by steps 2, 8 · AC-11 by step 3 · AC-12 by step 9 · AC-13 by step 10 · AC-14 by step 11 · AC-15 by step 3
