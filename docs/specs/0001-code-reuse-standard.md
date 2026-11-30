# 0001. Code reuse standard

**Date**: 2026-11-29
**Status**: Accepted

## Summary

This decision sets one rule for code reuse in this app. When the same behavior appears in more than one place and its callers share a stable contract, extract it into a small shared helper or component. The team chose this because it is simple and fast, and accepted extra small files as the cost. It applies to new code now, and the current code has been moved over except for the named cases in Exceptions.

## Context

> ⚠️ Premise note: Extracting at two occurrences is an aggressive threshold. It can create shallow abstractions that add indirection without enough proof that the copies will stay alike. The rule is a conditional default: extract when the contract is stable, and keep local behavior when the copies are likely to diverge.

Deep Player is an Expo and React Native app with 287 tracked source files. The settings, media list, and video surfaces had grown separate copies of the same behavior. Examples include number clamps, string guards, SQLite enum preferences, video subtitle formatting, persistence effects, settings controls, selection badges, and card lists.

When two copies drift, a fix lands in one place and not the other. The app then shows different behavior for the same rule, and the cost shows up later as debugging time. A shared pattern gives each rule one home.

The standard had to suit a mobile codebase that values speed of change and stays within the rules in `AGENTS.md`. Those rules keep SQLite writes serialized, keep native calls behind the settings runtime, and keep routing in Expo Router. A reuse pattern that fights those rules would cost more than it saves. The decision is already in force, and the change is still uncommitted in the working tree.

## Options considered

### Option 1: Small shared helpers, applied in one pass

Extract only the behavior that is already duplicated, keep each helper narrow, and move all current copies in one coordinated change.

**Pros**:

* Simple to explain and simple to apply.
* Fast to build, with no new tool or new concept for the team.
* Gives each rule one home, so a fix lands once.

**Cons**:

* Adds extra small files to the tree.
* Adds indirection when reading a screen that uses a shared piece.
* A later change to the rule touches several call sites at once.
* A single pass changes several surfaces at once, so its review and regression impact is larger than a slow rollout.

### Option 2: A broader abstraction layer

Build a larger framework that owns many related behaviors at once, so future duplication is prevented by structure.

**Pros**:

* Stronger consistency across a whole family of rules.
* Fewer places to edit when that family changes.

**Cons**:

* More complex to design, build, and understand.
* Slower to ship, which conflicts with the need for a fast change.
* Risks solving duplication that never arrives.

## Decision

**Chosen option**: Option 1: Small shared helpers, applied in one pass.

Extract a helper or component at the second occurrence when the callers share a stable contract and should change together. Keep it small enough that its contract is obvious at a glance. When those conditions do not hold, keep the behavior local or share only its common core.

## Rationale

The engineer chose simplicity over over complexity, and described the approach as simple and fast. A larger abstraction layer would add design work and new concepts before the app has a proven need for them.

Extra small files are the price. The engineer named that tradeoff directly and accepted it. The extraction threshold is deliberately low, so most extraction decisions are quick. The contract check is the one judgement call, and it keeps shallow abstractions out.

The existing gates, `npm run lint` and `npm run typecheck`, catch type and lint problems in the migration. They do not prove that behavior stayed the same, so existing project verification remains responsible for that. No new lint rule was added, because a rule that detects conceptual duplication would be more complex than the standard it enforces.

## Standard definition

**Extraction test**:

Same behavior means a shared contract of inputs, outputs, side effects, and expected future changes. The default is extraction at the second occurrence when callers share that contract and should change together. If the copies will likely diverge, keep the implementations local or share only their genuinely common core.

**Canonical pattern**:

```ts
// One behavior, one home. Callers import it instead of copying the code.
import { clamp } from '@/utils/number';

const volume = clamp(nextVolume, 0, 1);
```

**Replaces**:

* A clamp repeated across stores and runtime files.
* A private hex to rgba helper duplicated from the color utility.
* Repeated title and description blocks in settings controls.
* Local video subtitle and selection badge implementations in more than one screen.
* Reset dialog and search navigation scaffolding copied into several settings screens.

**Shared and local boundary**:

Shared code owns invariant behavior. Callers supply content, data, presentation, and navigation context. An input remains ordinary data even when several callers pass different values. A flag is only a problem when it encodes divergent behavior rather than a caller choice.

**Placement**:

Duplication inside one feature stays in that feature. Reuse limited to settings lives under `src/components/settings` or `src/features/settings`. Generic helpers and UI components live under `src/utils` or `src/components/ui` only when the contract is cross feature and feature independent. Shared modules never import screens and never create feature cycles.

**Enforcement**:

Code review convention, supported by `npm run lint` and `npm run typecheck`. There is no dedicated duplication lint rule. Reviewers check for an existing implementation, confirm the contract is stable, choose placement, record any exception, and decide whether a miss blocks acceptance. The standard lives in this spec, and `/sync` points to it from `AGENTS.md`.

**Rollout**:

Single coordinated change, already applied in the working tree. The extracted behaviors are the items in **Replaces**, and the retained copies are the items in **Exceptions**. New code follows the rule immediately. If old duplication is found later, extract it when that code is touched or record it as separate work. `/sync` adds the pointer from `AGENTS.md` as part of this rollout.

**Exceptions**:

Behavior that only looks similar but has different rules stays local. The retained cases are:

* The global reset action in `src/app/settings/index.tsx`. It keeps its own copy, action, and button style. Category resets may share `src/components/settings/SettingsResetAction.tsx`.
* Settings routes that depend on native behavior. They keep native calls behind `src/features/settings/runtime/settings-runtime.tsx` and do not merge their call paths with plain settings screens.
* The legacy sort path in `src/stores/sort-store.ts`, `src/hooks/use-sorted-tracks.ts`, and `src/features/media-lists/hooks/useLegacySortBridge.ts`. It stays separate from the new engine in `src/features/media-lists/services/media-query.service.ts`, apart from the existing adapters in `src/features/media-lists/adapters/track-sort.adapter.ts`.
* Playback sequences in `src/stores/player-store.ts`. Callers may share small input values, but they do not merge sequence logic.
* The settings route manifest extraction around `src/features/settings/ui/categories.ts`. It stays as is until a route change makes consolidation worthwhile.

Project architectural boundaries take precedence over deduplication. SQLite writes stay serialized through `src/lib/db/queue.ts`, native calls stay behind `SettingsRuntime`, and routing stays in Expo Router. A shared helper is not worth it when it would need flags to cover divergent behavior.

## Consequences

**Positive**:

* Each rule has one home, so fixes do not have to be repeated.
* New screens can reuse proven pieces instead of growing fresh copies.
* Shared pieces are checked by the same gates as the rest of the app, and still need behavior verification when their callers change.

**Negative / tradeoffs**:

* The tree carries more small files.
* Reading a screen means following an import to understand a helper.
* A change to a shared rule needs a check of every caller.
* A blind application of the threshold can produce shallow abstractions.

**Neutral**:

* New shared modules live under `src/utils`, `src/components/ui`, `src/components/settings`, and feature folders.
* Persisted keys, storage behavior, and hydration timing did not change.

## Follow-up

* [ ] `/sync` adds the pointer from `AGENTS.md` as part of this rollout.
* [ ] Watch the contract during review. If a shared helper starts growing flags for divergent behavior, move that behavior back to its callers.
