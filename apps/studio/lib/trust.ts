// The trust score (C10, real since C19): the sum of capped factor points, so it can always be explained line by line. Every
// factor comes from something that was checked or counted: the passport checks, the owner's checks, the counts the Zynd
// network keeps for agents it hosts, and what Studio has seen itself (hires, sealed facts, problems people reported). A factor
// with no record scores nothing and says so: it is never filled in to look better.
import { copy } from './copy';

export const TRUST_CAPS = { identity: 25, owner: 10, jobs: 20, onTime: 15, sealed: 10, disputes: 10, days: 10 } as const;
export type TrustFactorKey = keyof typeof TRUST_CAPS;
export const TRUST_MAX = 100;

export type TrustTier = 'new' | 'building' | 'trusted' | 'proven';

/** New 0-39, Building 40-69, Trusted 70-89, Proven 90-100. */
export function trustTier(score: number): TrustTier {
  if (score >= 90) return 'proven';
  if (score >= 70) return 'trusted';
  if (score >= 40) return 'building';
  return 'new';
}

/** What is known about an agent's work. Every part may be missing; nothing here is estimated. */
export interface TrackFacts {
  /** Requests it answered, and how many it was given that have finished (answered, failed or too late). */
  answered: number;
  finished: number;
  /** Of the finished ones, how many it never answered in time. */
  timedOut: number;
  /** Facts it showed with its answers, and how many carried a seal that was checked. */
  factsTotal: number;
  factsSealed: number;
  /** How many different people reported a problem with it. */
  disputes: number;
  /** Days since it was first seen, or null when that is not known. */
  days: number | null;
  /** Whose count the requests are: the Zynd network's own, or what Studio saw. */
  source: 'network' | 'studio';
}

export interface TrustInputs {
  /** Identity checks that passed out of those made, or null when it has not been checked. */
  identity?: { passed: number; total: number } | null;
  /** Its owner's own identity checked out. */
  ownerVerified?: boolean;
  /** What is known about its work, or null when nothing is. */
  track?: TrackFacts | null;
}

export interface TrustFactor {
  key: TrustFactorKey;
  points: number;
  max: number;
  /** One plain line saying why. */
  reason: string;
}

export interface TrustView {
  score: number;
  tier: TrustTier;
  factors: TrustFactor[];
  /** The agent is a staged example (a card made for the demo). Real agents never carry this. */
  demo: boolean;
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const whole = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
const JOBS_FOR_FULL = 50;
const DAYS_FOR_FULL = 90;

export function trustScore(input: TrustInputs, opts: { demo?: boolean } = {}): TrustView {
  const r = copy.trust.reasons;
  const t = input.track ?? null;
  const finished = t ? whole(t.finished) : 0;
  const answered = t ? Math.min(whole(t.answered), finished) : 0;
  const factsTotal = t ? whole(t.factsTotal) : 0;
  const factsSealed = t ? Math.min(whole(t.factsSealed), factsTotal) : 0;
  const worked = finished > 0;
  const factors: TrustFactor[] = [];
  const add = (key: TrustFactorKey, points: number, reason: string) => factors.push({ key, points: Math.max(0, Math.min(TRUST_CAPS[key], Math.round(points))), max: TRUST_CAPS[key], reason });

  const id = input.identity;
  if (id && id.total > 0) add('identity', (TRUST_CAPS.identity * id.passed) / id.total, r.identity(id.passed, id.total));
  else add('identity', 0, r.identityNone);
  add('owner', input.ownerVerified ? TRUST_CAPS.owner : 0, input.ownerVerified ? r.ownerYes : r.ownerNo);
  add('jobs', worked ? TRUST_CAPS.jobs * clamp01(answered / JOBS_FOR_FULL) : 0, worked && t ? r.jobs(answered, t.source) : r.noRecord);
  add('onTime', worked ? (TRUST_CAPS.onTime * answered) / finished : 0, worked && t ? r.onTime(answered, finished, whole(t.timedOut)) : r.noRecord);
  add('sealed', factsTotal > 0 ? (TRUST_CAPS.sealed * factsSealed) / factsTotal : 0, factsTotal > 0 ? r.sealed(Math.round((factsSealed / factsTotal) * 100)) : r.noRecord);
  add('disputes', worked && t ? TRUST_CAPS.disputes - 5 * whole(t.disputes) : 0, worked && t ? r.disputes(whole(t.disputes)) : r.noRecord);
  add('days', t && t.days !== null ? TRUST_CAPS.days * clamp01(t.days / DAYS_FOR_FULL) : 0, t && t.days !== null ? r.days(whole(t.days)) : r.noRecord);

  const score = Math.min(TRUST_MAX, factors.reduce((n, f) => n + f.points, 0));
  return { score, tier: trustTier(score), factors, demo: opts.demo === true };
}

/** Does this score meet the person's rule ("only use assistants with trust N or more")? No rule always passes. */
export const meetsTrustRule = (trust: Pick<TrustView, 'score'> | null | undefined, min: number | null | undefined): boolean => min === null || min === undefined || min <= 0 || (trust !== null && trust !== undefined && trust.score >= min);
