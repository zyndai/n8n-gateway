// What an assistant may do for a person (C11), and the day's allowance Studio enforces BEFORE a run starts. The limits that
// are really written into each assistant (at most $0.25 a helper, at most 3 helpers a question) are stated here too, so the
// words and the workflow cannot drift apart. Nothing here asks "mid-run": nothing in Studio can.
import type { Mandate } from './store/mandates';
import { toMicros } from './network';

export const MAX_PER_HIRE_USD = '0.25';
export const MAX_HIRES_PER_QUESTION = 3;
export const DEFAULT_DAILY_CAP_USD = '2.00';
export const DAILY_CAP_CHOICES_USD = ['0.50', '1.00', '2.00', '5.00'] as const;

/** The start of the UTC day `now` falls in, as an ISO time: the day the allowance counts from. */
export function startOfUtcDay(now: number): string {
  const d = new Date(now);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
}

/**
 * Whether a run may start. A paused or revoked mandate refuses, and so does a day whose spend has reached the allowance
 * (reached, not passed: with $2.00 allowed and $2.00 spent, the next run is refused). No mandate means no allowance to check.
 */
export function mandateGate(m: Pick<Mandate, 'state' | 'dailyCapMicros'> | null, spentTodayMicros: number): 'mandate-off' | 'over-cap' | null {
  if (!m) return null;
  if (m.state !== 'active') return 'mandate-off';
  if (spentTodayMicros >= m.dailyCapMicros) return 'over-cap';
  return null;
}

export const capMicros = (usd: string): number => toMicros(usd);
