// C15: parts appear one at a time, in order; reduced motion shows everything at once; a stopped reveal shows nothing more.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playReveal, REVEAL_STEP_MS } from '../lib/reveal';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('playReveal', () => {
  it('shows one more part every 350 ms, the first at once', () => {
    const seen: [number, number][] = [];
    const t0 = Date.now();
    playReveal(6, REVEAL_STEP_MS, (n) => seen.push([Date.now() - t0, n]));
    vi.advanceTimersByTime(3000);
    expect(seen).toEqual([[0, 1], [350, 2], [700, 3], [1050, 4], [1400, 5], [1750, 6]]);
  });
  it('shows everything at once under reduced motion, with no ticking', () => {
    const seen: number[] = [];
    playReveal(6, REVEAL_STEP_MS, (n) => seen.push(n), { reduced: true });
    vi.advanceTimersByTime(3000);
    expect(seen).toEqual([6]);
  });
  it('can be stopped: nothing more appears', () => {
    const seen: number[] = [];
    const stop = playReveal(6, REVEAL_STEP_MS, (n) => seen.push(n));
    vi.advanceTimersByTime(400);
    stop();
    vi.advanceTimersByTime(3000);
    expect(seen).toEqual([1, 2]);
  });
  it('does nothing for nothing', () => {
    const seen: number[] = [];
    playReveal(0, REVEAL_STEP_MS, (n) => seen.push(n));
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([]);
  });
});
