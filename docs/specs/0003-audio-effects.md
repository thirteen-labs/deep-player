# Spec 0003: Audio effects that really apply

Status: decision recorded · 2026-12-13
Scope item: M (Slice 2)

## Problem

The audio effects screens offer an equalizer, presets, bass boost, virtualizer, mono
audio, balance, crossfade, gapless playback, ReplayGain and loudness normalization.
Every one of them stores a preference, and none of them changes what the user hears.
A setting that saves a value but does nothing is worse than a missing setting: the user
believes the sound changed and cannot tell why it did not.

## What the engine can do

Deep Player plays audio with `expo-audio` (SDK 58). That module exposes: play, pause,
seek, volume, mute, playback rate, loop, lock-screen metadata, an audio session mode
(interruption mode, silent switch, background) and subtitle/audio track selection for
video. It does not expose a filter, equalizer, DSP graph, gain stage, second mixer or
scheduled volume ramp.

The Expo docs say the same and point at `react-native-audio-api` for real-time filters
and audio graphs: https://docs.expo.dev/versions/v58.0.0/sdk/audio/

So with the current engine:

| Effect | Possible now | Why |
| --- | --- | --- |
| Equalizer bands and presets | No | no filter stage |
| Bass boost, virtualizer, mono audio, balance | No | no processing stage |
| ReplayGain, loudness normalization | No | no analysis and no gain stage |
| Gapless playback | No | one source per player, no queue API |
| Crossfade | Partly | needs a second player and a stepped volume ramp |

## Decision

1. **Keep `expo-audio` as the audio engine for this release.** Do not swap the engine
   late in the build. Playback is the one path that works today and it has no device
   coverage yet.
2. **Disable every effect the engine cannot apply**, and say why in the setting itself.
   The reason now names the engine gap instead of a generic capability message. Saved
   values are kept so a later engine can read them.
3. **Do not ship a fake effect.** No volume trick is presented as a bass boost, and no
   "on" switch is shown for a stage that does not exist.
4. **Crossfade stays disabled too**, with its own reason. Two players with a stepped
   ramp is a real option, but it rewrites the transport path and needs device testing
   that this pass cannot provide. It belongs with the engine work below, not with a
   blind change to playback.
5. **Plan the real fix as its own slice**: add `react-native-audio-api`, route the
   player through an audio graph, then turn the capability flags on from
   `detectRuntimeCapabilities()` once the build really has the stage. That work needs a
   development build, a device, and a fresh look at interruption handling, because the
   audio session owner changes.

## Consequences

- The effects screens stay honest: a disabled control with a reason, not a silent no-op.
- Capability reporting stays the single switch. When a future engine reports
  `equalizer: true`, the same registry screens light up with no UI rewrite.
- Item M cannot be called done until an engine with a filter stage ships. This spec
  records that as the reason, not as missing effort.

## Follow-up for the next slice

- [ ] Evaluate `react-native-audio-api` on Android and iOS in a development build.
- [ ] Move playback to the new engine behind the existing `useAppAudio` hook.
- [ ] Turn on `audio.equalizer` and `audio.audioEffects` from runtime detection only.
- [ ] Re-test interruption handling after the engine change (see scope item 1).
