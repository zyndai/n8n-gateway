// Hold to approve (C5): how far along a hold is. Pure, so the rules (one second, letting go cancels) are tested without a browser.
export const HOLD_MS = 1000;

/** 0 to 1: how much of the hold is done after `elapsedMs`. */
export function holdProgress(elapsedMs: number, durationMs: number = HOLD_MS): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  return Math.min(1, elapsedMs / durationMs);
}

/** A hold confirms only when it has run its full length. Letting go early gives nothing. */
export const holdComplete = (elapsedMs: number, durationMs: number = HOLD_MS): boolean => holdProgress(elapsedMs, durationMs) >= 1;
