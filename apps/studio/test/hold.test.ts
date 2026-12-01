// C5: a hold confirms only after its full second; letting go early gives nothing.
import { describe, expect, it } from 'vitest';
import { HOLD_MS, holdComplete, holdProgress } from '../lib/hold';

describe('hold to approve', () => {
  it('fills over one second', () => {
    expect(HOLD_MS).toBe(1000);
    expect(holdProgress(0)).toBe(0);
    expect(holdProgress(250)).toBe(0.25);
    expect(holdProgress(1000)).toBe(1);
    expect(holdProgress(5000)).toBe(1);
  });
  it('is not complete a moment early, and is complete at the second', () => {
    expect(holdComplete(999)).toBe(false);
    expect(holdComplete(1000)).toBe(true);
  });
  it('treats a bad time as no progress', () => {
    expect(holdProgress(-5)).toBe(0);
    expect(holdProgress(Number.NaN)).toBe(0);
  });
});
