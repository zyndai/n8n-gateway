// The funnel counts people from the store, with denominators, and never counts samples or leaks anything personal.
import { afterEach, describe, expect, it } from 'vitest';
import { computeFunnel, formatFunnel } from '../lib/store/metrics';
import { createStore, type Store } from '../lib/store';

let store: Store;
let clock = Date.parse('2026-11-26T10:00:00Z');
const at = (ms: number) => (clock = ms);
afterEach(() => store?.close());

function make() {
  store = createStore(':memory:', { now: () => new Date(clock).toISOString(), log: { info: () => {} } });
  return store;
}

function guidedPerson(s: Store, id: string, claimedAt: number) {
  at(claimedAt);
  s.accounts.ensure(id);
  s.accounts.chooseGuided(id, null);
  s.accounts.startClaim(id, 'Name');
  s.accounts.claimed(id, { developerId: `d-${id}`, handle: `h-${id}` });
  s.activity.add(id, 'claim_succeeded');
  s.accounts.done(id);
}

describe('computeFunnel', () => {
  it('counts each step with the people who reached it', () => {
    const s = make();
    const t0 = Date.parse('2026-11-26T10:00:00Z');
    guidedPerson(s, 'a', t0);
    guidedPerson(s, 'b', t0);
    guidedPerson(s, 'c', t0);
    s.accounts.ensure('d');
    s.accounts.chooseDeveloper('d', null);
    s.accounts.ensure('e');
    s.accounts.chooseGuided('e', null); // chose Guided, never named

    // a: built, first run after 2 hours, ran again.   b: built, first run after 3 days.   c: nothing yet.
    at(t0 + 1000);
    s.activity.add('a', 'build_completed');
    s.activity.add('b', 'build_completed');
    at(t0 + 2 * 3_600_000);
    s.activity.add('a', 'run_completed');
    s.activity.add('a', 'first_run');
    at(t0 + 3 * 3_600_000);
    s.activity.add('a', 'run_completed');
    at(t0 + 3 * 86_400_000);
    s.activity.add('b', 'run_completed');
    s.activity.add('b', 'first_run');

    const f = computeFunnel(s.db);
    expect(f).toMatchObject({ guided: 4, claimed: 3, built: 2, ranOnce: 2, firstRunWithinDay: 1, repeat: 1 });
    expect(f.guardrails).toMatchObject({ duplicateClaims: 0, claimFailures: 0 });
  });

  it('a person with two recorded claims shows as a duplicate (the guardrail)', () => {
    const s = make();
    guidedPerson(s, 'a', clock);
    s.activity.add('a', 'claim_succeeded');
    s.activity.add('a', 'claim_failed');
    expect(computeFunnel(s.db).guardrails).toMatchObject({ duplicateClaims: 1, claimFailures: 1 });
  });

  it('Developer accounts and an empty store are not guided activations', () => {
    const s = make();
    s.accounts.ensure('d');
    s.accounts.chooseDeveloper('d', null);
    s.activity.add('d', 'run_completed');
    s.activity.add('d', 'first_run');
    expect(computeFunnel(s.db)).toMatchObject({ guided: 0, claimed: 0, ranOnce: 0, firstRunWithinDay: 0 });
  });
});

describe('formatFunnel', () => {
  it('prints every step as "n of m" with a percentage, and "n/a" when the denominator is zero', () => {
    const s = make();
    expect(formatFunnel(computeFunnel(s.db))).toContain('n/a');
    guidedPerson(s, 'a', clock);
    const text = formatFunnel(computeFunnel(s.db));
    expect(text).toMatch(/claimed a username\s+1 of 1\s+100%/);
    expect(text).toMatch(/Guardrails/);
  });
  it('carries no names, prompts or ids', () => {
    const s = make();
    guidedPerson(s, 'maya-private-id', clock);
    expect(formatFunnel(computeFunnel(s.db))).not.toMatch(/maya|d-maya|h-maya/);
  });
});
