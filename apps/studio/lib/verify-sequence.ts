// The verify sequence (C2): when a passport check comes back, its checks tick one by one and the stamp lands only if the
// result is "verified". Pure scheduling, so the order can be tested with fake timers. The animation never runs ahead of the
// data: nothing is shown until the answer has arrived, and nothing is shown that the answer does not contain.
import type { IdentityResult } from './contracts';

export const TICK_MS = 350;
/** The whole sequence finishes within this long of the answer. */
export const MAX_SEQUENCE_MS = 3_500;

export interface SequenceFrame {
  /** How many of the result's checks are showing. */
  shown: number;
  /** The index of the check that failed, if the sequence stopped on one. */
  failedAt: number | null;
  /** The stamp has landed: only ever true for a verified result whose checks all passed. */
  stamped: boolean;
  /** Nothing more will change. */
  done: boolean;
}

/** The first failing check, or -1. */
const firstFailure = (r: IdentityResult) => r.checks.findIndex((c) => !c.ok);

/** The frame a result ends on. */
export function finalFrame(result: IdentityResult): SequenceFrame {
  const bad = firstFailure(result);
  if (bad >= 0) return { shown: bad + 1, failedAt: bad, stamped: false, done: true };
  return { shown: result.checks.length, failedAt: null, stamped: result.status === 'verified', done: true };
}

/** The time between ticks: 350 ms, squeezed when there are many checks so the whole thing stays under 3.5 s. */
export function tickMsFor(checks: number): number {
  return Math.min(TICK_MS, Math.floor(MAX_SEQUENCE_MS / Math.max(checks + 1, 1)));
}

export interface SequenceOptions {
  tickMs?: number;
  /** Reduced motion: show the final state at once, with no ticking. */
  reduced?: boolean;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

/** Plays the sequence for an answer that has just arrived. Returns a function that stops it. */
export function playSequence(result: IdentityResult, onFrame: (f: SequenceFrame) => void, opts: SequenceOptions = {}): () => void {
  const final = finalFrame(result);
  if (opts.reduced || result.status === 'unavailable' || result.checks.length === 0) {
    onFrame(final);
    return () => undefined;
  }
  const set = opts.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clear = opts.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));
  const step = opts.tickMs ?? tickMsFor(result.checks.length);
  let timer: unknown;
  let stopped = false;

  const frame = (shown: number): void => {
    if (stopped) return;
    if (shown >= final.shown) {
      // Every check has ticked (or the sequence stopped on a failure). The stamp lands one beat later.
      onFrame({ shown: final.shown, failedAt: final.failedAt, stamped: false, done: !final.stamped });
      if (final.stamped) timer = set(() => !stopped && onFrame(final), step);
      return;
    }
    onFrame({ shown, failedAt: null, stamped: false, done: false });
    timer = set(() => frame(shown + 1), step);
  };
  frame(1);
  return () => {
    stopped = true;
    if (timer !== undefined) clear(timer);
  };
}
