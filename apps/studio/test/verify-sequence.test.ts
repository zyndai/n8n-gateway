// C2: the checks tick in order once the answer is there; the stamp lands only on a verified result; reduced motion shows
// the final state at once; the whole thing finishes within 3.5 s.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { finalFrame, MAX_SEQUENCE_MS, playSequence, tickMsFor, TICK_MS, type SequenceFrame } from '../lib/verify-sequence';
import { agentDraft, agentFailed, agentVerified, ownerUnavailable } from './fixtures/contracts/identity';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function record(result: Parameters<typeof playSequence>[0], reduced = false) {
  const frames: { at: number; f: SequenceFrame }[] = [];
  const t0 = Date.now();
  const stop = playSequence(result, (f) => frames.push({ at: Date.now() - t0, f }), { reduced });
  return { frames, stop };
}

describe('the verify sequence', () => {
  it('ticks the checks 350 ms apart, in order, and stamps last', () => {
    const { frames } = record(agentVerified);
    vi.advanceTimersByTime(MAX_SEQUENCE_MS);
    expect(frames.map((x) => x.f.shown)).toEqual([1, 2, 3, 4, 5, 5, 5].slice(0, frames.length));
    expect(frames.slice(0, 5).map((x) => x.at)).toEqual([0, 350, 700, 1050, 1400]);
    const last = frames.at(-1)!;
    expect(last.f).toEqual({ shown: 5, failedAt: null, stamped: true, done: true });
    expect(last.at).toBeLessThanOrEqual(MAX_SEQUENCE_MS);
    expect(frames.filter((x) => x.f.stamped)).toHaveLength(1);
  });
  it('never stamps before the last check has ticked', () => {
    const { frames } = record(agentVerified);
    vi.advanceTimersByTime(MAX_SEQUENCE_MS);
    const stampAt = frames.find((x) => x.f.stamped)!.at;
    expect(frames.filter((x) => x.f.shown < 5).every((x) => !x.f.stamped)).toBe(true);
    expect(stampAt).toBeGreaterThanOrEqual(5 * TICK_MS - TICK_MS);
  });
  it('a failed check stops the sequence on that line and never stamps', () => {
    const failing = { ...agentVerified, status: 'failed' as const, reason: 'card_signature_invalid' as const, checks: agentVerified.checks.map((c, i) => ({ ...c, ok: i !== 2 })) };
    const { frames } = record(failing);
    vi.advanceTimersByTime(MAX_SEQUENCE_MS);
    const last = frames.at(-1)!.f;
    expect(last).toEqual({ shown: 3, failedAt: 2, stamped: false, done: true });
    expect(frames.some((x) => x.f.stamped)).toBe(false);
  });
  it('a result that is not verified never stamps, even if every listed check passed', () => {
    for (const r of [{ ...agentVerified, status: 'failed' as const }, { ...agentVerified, status: 'unavailable' as const }, agentFailed, agentDraft, ownerUnavailable]) {
      const { frames } = record(r);
      vi.advanceTimersByTime(MAX_SEQUENCE_MS);
      expect(frames.some((x) => x.f.stamped)).toBe(false);
      expect(frames.at(-1)!.f.done).toBe(true);
    }
  });
  it('reduced motion shows the final state at once, with no ticking', () => {
    const { frames } = record(agentVerified, true);
    expect(frames).toHaveLength(1);
    expect(frames[0]!.f).toEqual(finalFrame(agentVerified));
    vi.advanceTimersByTime(MAX_SEQUENCE_MS);
    expect(frames).toHaveLength(1);
  });
  it('stays under 3.5 s however many checks there are', () => {
    const many = { ...agentVerified, checks: Array.from({ length: 12 }, (_, i) => ({ name: `c${i}`, ok: true })) };
    const { frames } = record(many);
    vi.advanceTimersByTime(MAX_SEQUENCE_MS + 1_000);
    expect(frames.at(-1)!.at).toBeLessThanOrEqual(MAX_SEQUENCE_MS);
    expect(frames.at(-1)!.f.stamped).toBe(true);
    expect(tickMsFor(3)).toBe(TICK_MS);
  });
  it('can be stopped: nothing more arrives', () => {
    const { frames, stop } = record(agentVerified);
    vi.advanceTimersByTime(400);
    stop();
    const n = frames.length;
    vi.advanceTimersByTime(MAX_SEQUENCE_MS);
    expect(frames).toHaveLength(n);
  });
});
