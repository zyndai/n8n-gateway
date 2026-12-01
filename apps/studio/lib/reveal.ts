// Showing a thing a piece at a time (C15): a passport's fields, then its stamp. Pure scheduling, so the order is tested with
// fake timers. Under reduced motion everything shows at once, and nothing is shown before the thing it describes exists.

export const REVEAL_STEP_MS = 350;

export interface RevealOptions {
  reduced?: boolean;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

/** Calls `onStep(n)` for n = 1..total, one every `stepMs`, the first straight away. Returns a function that stops it. */
export function playReveal(total: number, stepMs: number, onStep: (n: number) => void, opts: RevealOptions = {}): () => void {
  const set = opts.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clear = opts.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));
  if (total <= 0) return () => undefined;
  if (opts.reduced) {
    const id = set(() => onStep(total), 0);
    return () => clear(id);
  }
  const ids = Array.from({ length: total }, (_, i) => set(() => onStep(i + 1), i * stepMs));
  return () => ids.forEach(clear);
}
