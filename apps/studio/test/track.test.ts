// C19: the track record is the network's own count when there is one, else what Studio saw, and the facts and problems are
// always Studio's. Nothing is estimated, and a maker's own hires and reports never raise or lower their own score.
import { afterEach, describe, expect, it } from 'vitest';
import { createStore, type Store } from '../lib/store';
import { trackFor, type NetworkRecord } from '../lib/track';

let open: Store | undefined;
afterEach(() => {
  open?.close();
  open = undefined;
});
const fresh = (now?: () => string) => (open = createStore(':memory:', { log: { info: () => {} }, ...(now ? { now } : {}) }));
const NOW = Date.parse('2026-12-01T00:00:00.000Z');
const none = { hires: 0, answered: 0, factsTotal: 0, factsSealed: 0, firstSeen: null };

describe('trackFor', () => {
  it('uses the network count when the network hosts the agent, and says so', () => {
    const network: NetworkRecord = { calls: 14, completed: 10, failed: 2, timedOut: 1, since: '2026-11-21T00:00:00.000Z' };
    const t = trackFor({ network, seen: { ...none, hires: 3, answered: 3, factsTotal: 4, factsSealed: 3 }, disputes: 1, now: NOW });
    // `calls` includes ones still open: only finished ones are counted (10 + 2 + 1)
    expect(t).toEqual({ answered: 10, finished: 13, timedOut: 1, days: 10, source: 'network', factsTotal: 4, factsSealed: 3, disputes: 1 });
  });
  it('falls back to what Studio saw, with no invented late answers', () => {
    const t = trackFor({ seen: { hires: 6, answered: 5, factsTotal: 0, factsSealed: 0, firstSeen: '2026-11-30T00:00:00.000Z' }, disputes: 0, now: NOW });
    expect(t).toEqual({ answered: 5, finished: 6, timedOut: 0, days: 1, source: 'studio', factsTotal: 0, factsSealed: 0, disputes: 0 });
  });
  it('is null when nothing at all is known', () => {
    expect(trackFor({ seen: none, disputes: 0, now: NOW })).toBeNull();
    expect(trackFor({ network: null, seen: none, disputes: 0, now: NOW })).toBeNull();
  });
  it('a problem reported alone is a record, but it earns no jobs', () => {
    const t = trackFor({ seen: none, disputes: 1, now: NOW });
    expect(t).toMatchObject({ answered: 0, finished: 0, disputes: 1, days: null });
  });
  it('a listing the network knows but nobody has called is "on the network N days" with no jobs', () => {
    const t = trackFor({ network: { calls: 0, completed: 0, failed: 0, timedOut: 0, since: '2026-11-01T00:00:00.000Z' }, seen: none, disputes: 0, now: NOW });
    expect(t).toMatchObject({ answered: 0, finished: 0, days: 30, source: 'network' });
  });
  it('an unreadable date gives no days rather than a wrong number', () => {
    expect(trackFor({ network: { calls: 1, completed: 1, failed: 0, timedOut: 0, since: 'not a date' }, seen: none, disputes: 0, now: NOW })?.days).toBeNull();
  });
});

describe('the ledger', () => {
  it('records a run once, however often it is read', () => {
    const l = fresh().ledger;
    const e = { entityId: 'zns:a', role: 'hired' as const, userId: 'sam', runId: '7', ok: true };
    expect(l.add(e)).toBe(true);
    expect(l.add(e)).toBe(false);
    expect(l.add({ ...e, role: 'ran' })).toBe(true);
    expect(l.seen('zns:a').hires).toBe(1);
  });
  it('counts hires and answers, and the facts of both roles', () => {
    const l = fresh().ledger;
    l.add({ entityId: 'zns:a', role: 'hired', userId: 'sam', runId: '1', ok: true, factsTotal: 4, factsSealed: 3 });
    l.add({ entityId: 'zns:a', role: 'hired', userId: 'sam', runId: '2', ok: false });
    l.add({ entityId: 'zns:a', role: 'ran', userId: 'priya', runId: '3', ok: true, factsTotal: 2, factsSealed: 2 });
    expect(l.seen('zns:a')).toMatchObject({ hires: 2, answered: 1, factsTotal: 6, factsSealed: 5 });
    expect(l.seen('zns:a').firstSeen).toMatch(/^\d{4}-/);
    expect(l.seen('zns:other')).toEqual({ hires: 0, answered: 0, factsTotal: 0, factsSealed: 0, firstSeen: null });
  });
  it('leaves out the maker\'s own hires, but not the facts it showed them', () => {
    const l = fresh().ledger;
    l.add({ entityId: 'zns:a', role: 'hired', userId: 'priya', runId: '1', ok: true, factsTotal: 2, factsSealed: 2 });
    l.add({ entityId: 'zns:a', role: 'hired', userId: 'sam', runId: '2', ok: true });
    expect(l.seen('zns:a', 'priya')).toMatchObject({ hires: 1, answered: 1, factsTotal: 2, factsSealed: 2 });
    expect(l.seen('zns:a').hires).toBe(2);
  });
  it('counts different people who reported a problem, once each, never the maker', () => {
    const l = fresh().ledger;
    expect(l.report('zns:a', 'sam', '1')).toBe(true);
    expect(l.report('zns:a', 'sam', '1')).toBe(false);
    expect(l.report('zns:a', 'sam', '2')).toBe(true); // a second run, the same person: still one person
    l.report('zns:a', 'ana', '3');
    l.report('zns:a', 'priya', '4');
    expect(l.disputes('zns:a')).toBe(3);
    expect(l.disputes('zns:a', 'priya')).toBe(2);
    expect(l.reported('sam', '2')).toBe(true);
    expect(l.reported('sam', '9')).toBe(false);
  });
});
