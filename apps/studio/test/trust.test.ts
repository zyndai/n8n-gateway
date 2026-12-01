// C10 and C19: the tiers' edges, the caps, the plain reason for every factor, and that nothing is filled in without a record.
import { describe, expect, it } from 'vitest';
import { copy } from '../lib/copy';
import { TRUST_CAPS, TRUST_MAX, meetsTrustRule, trustScore, trustTier, type TrackFacts } from '../lib/trust';

const full: TrackFacts = { answered: 80, finished: 80, timedOut: 0, factsTotal: 40, factsSealed: 40, disputes: 0, days: 200, source: 'network' };

describe('trustTier', () => {
  it('has its edges at 39/40, 69/70 and 89/90', () => {
    expect(trustTier(0)).toBe('new');
    expect(trustTier(39)).toBe('new');
    expect(trustTier(40)).toBe('building');
    expect(trustTier(69)).toBe('building');
    expect(trustTier(70)).toBe('trusted');
    expect(trustTier(89)).toBe('trusted');
    expect(trustTier(90)).toBe('proven');
    expect(trustTier(100)).toBe('proven');
  });
});

describe('trustScore', () => {
  it('caps add up to 100, and the best possible record scores exactly that', () => {
    expect(Object.values(TRUST_CAPS).reduce((a, b) => a + b, 0)).toBe(TRUST_MAX);
    const t = trustScore({ identity: { passed: 5, total: 5 }, ownerVerified: true, track: full });
    expect(t.score).toBe(100);
    expect(t.tier).toBe('proven');
  });
  it('an assistant with no record at all is New with nothing filled in', () => {
    const t = trustScore({});
    expect(t.score).toBe(0);
    expect(t.tier).toBe('new');
    expect(t.factors.every((f) => f.points === 0)).toBe(true);
    expect(t.demo).toBe(false);
  });
  it('real identity checks count without any record of work', () => {
    const t = trustScore({ identity: { passed: 5, total: 5 }, ownerVerified: true });
    expect(t.score).toBe(35);
    expect(t.demo).toBe(false);
  });
  it('nothing finished means no points for jobs, answering or having no problems; days still count', () => {
    const t = trustScore({ track: { ...full, answered: 0, finished: 0, timedOut: 0, factsTotal: 0, factsSealed: 0, days: 30 } });
    expect(t.factors.map((f) => [f.key, f.points])).toEqual([['identity', 0], ['owner', 0], ['jobs', 0], ['onTime', 0], ['sealed', 0], ['disputes', 0], ['days', 3]]);
    expect(t.factors.filter((f) => ['jobs', 'onTime', 'disputes', 'sealed'].includes(f.key)).every((f) => f.reason === copy.trust.reasons.noRecord)).toBe(true);
  });
  it('a failed identity check shows in the points, not just in a label', () => {
    const t = trustScore({ identity: { passed: 3, total: 5 } });
    expect(t.factors.find((f) => f.key === 'identity')).toMatchObject({ points: 15, max: 25, reason: '3 of 5 identity checks passed' });
  });
  it('answering is the share of requests it answered, and a late or failed one lowers it', () => {
    const f = (track: Partial<TrackFacts>) => trustScore({ track: { ...full, ...track } }).factors.find((x) => x.key === 'onTime');
    expect(f({ answered: 40, finished: 80, timedOut: 10 })).toMatchObject({ points: 8, reason: 'Answered 40 of 80 requests, 10 too late' });
    expect(f({ answered: 9, finished: 10 })).toMatchObject({ points: 14, reason: 'Answered 9 of 10 requests' });
  });
  it('jobs grow to fifty and say whose count they are', () => {
    const jobs = (answered: number, source: TrackFacts['source']) => trustScore({ track: { ...full, answered, finished: answered, source } }).factors.find((x) => x.key === 'jobs');
    expect(jobs(25, 'network')).toMatchObject({ points: 10, reason: '25 jobs completed, counted by Zynd' });
    expect(jobs(1, 'studio')).toMatchObject({ points: 0, reason: '1 job completed, as seen by Studio' });
    expect(jobs(500, 'studio')?.points).toBe(20);
  });
  it('problems reported cost points, and never below zero', () => {
    expect(trustScore({ track: { ...full, disputes: 1 } }).factors.find((f) => f.key === 'disputes')).toMatchObject({ points: 5, reason: '1 person reported a problem' });
    expect(trustScore({ track: { ...full, disputes: 9 } }).factors.find((f) => f.key === 'disputes')?.points).toBe(0);
    expect(trustScore({ track: full }).factors.find((f) => f.key === 'disputes')).toMatchObject({ points: 10, reason: 'No problems reported in Studio' });
  });
  it('sealed facts score their share, and no facts means no record, not a full mark', () => {
    expect(trustScore({ track: { ...full, factsTotal: 10, factsSealed: 7 } }).factors.find((f) => f.key === 'sealed')).toMatchObject({ points: 7, reason: '70% of its facts carry a seal' });
    expect(trustScore({ track: { ...full, factsTotal: 0, factsSealed: 0 } }).factors.find((f) => f.key === 'sealed')).toMatchObject({ points: 0, reason: copy.trust.reasons.noRecord });
  });
  it('gives every factor one plain reason line', () => {
    for (const t of [trustScore({}), trustScore({ identity: { passed: 5, total: 5 }, ownerVerified: true, track: full })]) {
      expect(t.factors.map((f) => f.key)).toEqual(['identity', 'owner', 'jobs', 'onTime', 'sealed', 'disputes', 'days']);
      for (const f of t.factors) {
        expect(f.reason.length).toBeGreaterThan(3);
        expect(f.points).toBeLessThanOrEqual(f.max);
      }
    }
  });
  it('only a staged example card says it is demo data; a real record never does', () => {
    expect(trustScore({ track: full }).demo).toBe(false);
    expect(trustScore({ track: full }, { demo: true }).demo).toBe(true);
  });
  it('ignores impossible numbers', () => {
    const t = trustScore({ track: { answered: 9999, finished: 5, timedOut: -4, factsTotal: 3, factsSealed: 99, disputes: -2, days: 1e9, source: 'studio' } });
    expect(t.score).toBeLessThanOrEqual(100);
    expect(t.factors.every((f) => f.points >= 0 && f.points <= f.max)).toBe(true);
  });
  it('names every factor in plain words', () => {
    for (const k of Object.keys(TRUST_CAPS)) expect(copy.trust.factorNames[k as keyof typeof copy.trust.factorNames]).toBeTruthy();
  });
});

describe('meetsTrustRule', () => {
  it('no rule lets everything through; a rule needs a score at or above it', () => {
    expect(meetsTrustRule(null, null)).toBe(true);
    expect(meetsTrustRule(null, 0)).toBe(true);
    expect(meetsTrustRule({ score: 69 }, 70)).toBe(false);
    expect(meetsTrustRule({ score: 70 }, 70)).toBe(true);
    expect(meetsTrustRule(null, 70)).toBe(false);
  });
});
