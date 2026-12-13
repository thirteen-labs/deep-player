/**
 * Interruption accounting for the shared `expo-audio` player.
 *
 * expo-audio emits only `playbackStatusUpdate`; it has no dedicated interruption
 * event (see `AudioEvents` in the SDK). A stop we did not ask for is therefore
 * the only signal of an interruption by a call, another app taking audio focus,
 * or a headset disconnect. These helpers keep that bookkeeping in one place so
 * the player store only has to ask "was this a system stop?".
 */

export type InterruptionLedger = {
  /** Epoch milliseconds of the last play/replace we sent to the engine. */
  playIntentAt: number;
  /** True while the current pause came from the user, not the system. */
  userPaused: boolean;
  /** True while the system has stopped playback and we have not resumed. */
  pending: boolean;
  /** True only when playback was running when the system stopped it. */
  resumeWanted: boolean;
  /** Auto-resume attempts made during the current episode. */
  attempts: number;
};

/** One automatic resume per episode, so a refused play cannot loop. */
export const MAX_AUTO_RESUMES = 1;

/** Status ticks right after play/replace still report `playing: false`. */
export const PLAY_INTENT_GRACE_MS = 1500;

/** How long to wait before one resume attempt after an interruption. */
export const RESUME_DELAY_MS = 1200;

export function createInterruptionLedger(): InterruptionLedger {
  return { playIntentAt: 0, userPaused: false, pending: false, resumeWanted: false, attempts: 0 };
}

/** Record that we asked the engine to play or to load a new source. */
export function notePlayIntent(ledger: InterruptionLedger, now = Date.now()): void {
  ledger.playIntentAt = now;
  ledger.userPaused = false;
  ledger.pending = false;
  ledger.resumeWanted = false;
  ledger.attempts = 0;
}

/** Record the auto-resume's own play call without re-arming a new episode. */
export function noteAutoResumeIntent(ledger: InterruptionLedger, now = Date.now()): void {
  ledger.playIntentAt = now;
}

/** Record a pause the user asked for; it must never resume by itself. */
export function noteUserPause(ledger: InterruptionLedger): void {
  ledger.userPaused = true;
  ledger.pending = false;
  ledger.resumeWanted = false;
  ledger.attempts = 0;
}

/** The engine is playing again, so any interruption is over. */
export function noteEnginePlaying(ledger: InterruptionLedger): void {
  ledger.pending = false;
  ledger.resumeWanted = false;
  ledger.attempts = 0;
}

export type InterruptionSnapshot = {
  enginePlaying: boolean;
  buffering: boolean;
  justFinished: boolean;
  hasMedia: boolean;
};

/**
 * Did the system stop playback we believed was running?
 * Buffering, track end and the grace window after a play intent are excluded so
 * ordinary status changes never read as interruptions.
 */
export function isSystemStop(
  ledger: InterruptionLedger,
  snapshot: InterruptionSnapshot,
  believePlaying: boolean,
  now = Date.now(),
): boolean {
  return (
    believePlaying &&
    !ledger.userPaused &&
    snapshot.hasMedia &&
    !snapshot.enginePlaying &&
    !snapshot.buffering &&
    !snapshot.justFinished &&
    now - ledger.playIntentAt > PLAY_INTENT_GRACE_MS
  );
}

/** Mark an interruption as pending. Returns true only for the first detection. */
export function noteSystemStop(ledger: InterruptionLedger): boolean {
  if (ledger.pending) return false;
  ledger.pending = true;
  ledger.resumeWanted = ledger.attempts < MAX_AUTO_RESUMES;
  return true;
}

/** Consume the one resume attempt this episode allows. */
export function takeResumeWanted(ledger: InterruptionLedger): boolean {
  if (!ledger.pending || !ledger.resumeWanted) return false;
  ledger.resumeWanted = false;
  ledger.attempts += 1;
  return true;
}
