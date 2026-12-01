// C6: Explore puts Studio-made assistants first with their maker and hires, labels everything staged, and never invents counts.
import { afterEach, describe, expect, it } from 'vitest';
import { createStore, type Store } from '../lib/store';
import { exploreCards, exploreProfile, isEntityId } from '../lib/explore';
import { IMPOSTOR } from '../lib/demo';
import type { NetworkRecord } from '../lib/track';
import type { HelperCard } from '../lib/registry';

let open: Store | undefined;
afterEach(() => {
  open?.close();
  open = undefined;
});

const helper = (id: string, name: string, over: Partial<HelperCard> = {}): HelperCard => ({ entityId: `zns:${id.padEnd(32, '0')}`, name, what: `${name} does a job`, category: 'compliance', priceUsd: '0.05', ...over });
const SHIELD = helper('aaaa', 'Supplier Shield', { priceUsd: '0.25' });
const CP = helper('bbbb', 'Counterparty Check');
const WR = helper('cccc', 'Wallet Risk Screener', { priceUsd: '0.03' });

function setup(found: HelperCard[]) {
  const store = createStore(':memory:', { log: { info: () => {} } });
  open = store;
  store.accounts.ensure('priya');
  store.db.prepare("UPDATE account SET handle = 'priya-x7k2' WHERE user_id = 'priya'").run();
  store.assistants.setEntity('priya', 'l-shield', SHIELD.entityId);
  const cache = new Map(found.map((h) => [h.entityId, h]));
  const registry = { search: async () => found, lookup: (id: string) => cache.get(id) };
  return { registry, store };
}

describe('exploreCards', () => {
  it('puts Studio-made assistants first, with their maker and how often they were hired', async () => {
    const deps = setup([CP, WR, SHIELD]);
    deps.store.activity.add('sam', 'assistant_hired', 'l-sam', { hiredId: SHIELD.entityId, paidUsd: '0.25' });
    deps.store.activity.add('sam', 'assistant_hired', 'l-sam', { hiredId: SHIELD.entityId, paidUsd: '0.25' });
    const cards = await exploreCards(deps, 'sam');
    expect(cards.map((c) => c.name)).toEqual(['Supplier Shield', 'Counterparty Check', 'Wallet Risk Screener']);
    expect(cards[0]).toMatchObject({ studio: true, maker: 'priya-x7k2', hires: 2, mine: false, priceUsd: '0.25' });
  });
  it('other agents show no maker and no count: not known, never zero', async () => {
    const cards = await exploreCards(setup([CP]), 'sam');
    expect(cards[0]).toMatchObject({ studio: false, maker: null, hires: null });
  });
  it('knows which one is yours', async () => {
    const cards = await exploreCards(setup([SHIELD]), 'priya');
    expect(cards[0]?.mine).toBe(true);
  });
  it('shows nothing staged unless the demo seed is on', async () => {
    const deps = setup([CP]);
    expect((await exploreCards(deps, 'sam')).some((c) => c.demo)).toBe(false);
    const staged = await exploreCards({ ...deps, env: { STUDIO_DEMO_SEED: '1' } }, 'sam');
    expect(staged.at(-1)).toMatchObject({ entityId: IMPOSTOR.entityId, demo: true });
  });
});

describe('exploreProfile', () => {
  it('gives the maker, the purpose and whom it hires, from Studio\'s own record', async () => {
    const deps = setup([SHIELD, CP]);
    deps.store.assistants.save('priya', 'l-shield', { reads: 'Company and wallet checks', rule: 'Hold when sources disagree', asksBefore: null });
    deps.store.activity.add('sam', 'assistant_hired', 'l-shield', { hiredId: CP.entityId, paidUsd: '0.05' });
    const p = await exploreProfile(deps, 'sam', SHIELD.entityId);
    expect(p).toMatchObject({ name: 'Supplier Shield', maker: 'priya-x7k2', purpose: { rule: 'Hold when sources disagree' } });
    expect(p?.helpers).toEqual([{ entityId: CP.entityId, name: 'Counterparty Check', hires: 1 }]);
  });
  it('is null for something the registry does not know, and for a malformed id', async () => {
    const deps = setup([CP]);
    expect(await exploreProfile(deps, 'sam', 'zns:ffffffffffffffffffffffffffffffff')).toBeNull();
    expect(await exploreProfile(deps, 'sam', '../etc/passwd')).toBeNull();
  });
  it('finds the staged card only when the seed is on', async () => {
    const deps = setup([CP]);
    expect(await exploreProfile(deps, 'sam', IMPOSTOR.entityId)).toBeNull();
    expect((await exploreProfile({ ...deps, env: { STUDIO_DEMO_SEED: '1' } }, 'sam', IMPOSTOR.entityId))?.demo).toBe(true);
  });
  it('checks the shape of a network ID', () => {
    expect(isEntityId('zns:0ee8bb9aaa5d8f682756b6eba5591855')).toBe(true);
    expect(isEntityId('zns:')).toBe(false);
    expect(isEntityId('http://x')).toBe(false);
  });
});

describe('trust from real records (C19)', () => {
  const record: NetworkRecord = { calls: 30, completed: 28, failed: 1, timedOut: 1, since: '2026-10-01T00:00:00.000Z' };
  const NOW = Date.parse('2026-12-01T00:00:00.000Z');

  it('uses the network\'s count for an agent it hosts, and asks once for the whole page', async () => {
    const deps = setup([CP, WR]);
    const asked: string[][] = [];
    const cards = await exploreCards({ ...deps, now: () => NOW, networkRecords: async (ids) => (asked.push(ids), { [CP.entityId]: record }) }, 'sam');
    expect(asked).toEqual([[CP.entityId, WR.entityId]]);
    const cp = cards.find((c) => c.entityId === CP.entityId)?.trust;
    expect(cp?.factors.find((f) => f.key === 'jobs')).toMatchObject({ points: 11, reason: '28 jobs completed, counted by Zynd' });
    expect(cp?.factors.find((f) => f.key === 'onTime')?.reason).toBe('Answered 28 of 30 requests, 1 too late');
    expect(cp?.demo).toBe(false);
    // the one the network does not host has no record, so no score at all (nothing was checked either)
    expect(cards.find((c) => c.entityId === WR.entityId)?.trust).toBeNull();
  });
  it('scores an agent the network does not host from what Studio saw, and says so', async () => {
    const deps = setup([WR]);
    for (let i = 1; i <= 3; i++) deps.store.ledger.add({ entityId: WR.entityId, role: 'hired', userId: 'sam', runId: String(i), ok: i !== 3 });
    const trust = (await exploreCards({ ...deps, now: () => NOW, networkRecords: async () => ({}) }, 'sam'))[0]?.trust;
    expect(trust?.factors.find((f) => f.key === 'jobs')?.reason).toBe('2 jobs completed, as seen by Studio');
    expect(trust?.factors.find((f) => f.key === 'onTime')?.reason).toBe('Answered 2 of 3 requests');
  });
  it('when the network cannot be asked, the page still loads and trust falls back to what Studio saw', async () => {
    const deps = setup([CP]);
    deps.store.ledger.add({ entityId: CP.entityId, role: 'hired', userId: 'sam', runId: '1', ok: true });
    const cards = await exploreCards({ ...deps, networkRecords: async () => { throw new Error('down'); } }, 'sam');
    expect(cards[0]?.trust?.factors.find((f) => f.key === 'jobs')?.reason).toBe('1 job completed, as seen by Studio');
  });
  it('a problem reported by someone else lowers the score; the maker\'s own report does not', async () => {
    const deps = setup([SHIELD]);
    deps.store.ledger.add({ entityId: SHIELD.entityId, role: 'hired', userId: 'sam', runId: '1', ok: true });
    const score = async () => (await exploreCards({ ...deps, now: () => NOW }, 'sam'))[0]?.trust?.score ?? -1;
    const before = await score();
    deps.store.ledger.report(SHIELD.entityId, 'priya', '1');
    expect(await score()).toBe(before);
    deps.store.ledger.report(SHIELD.entityId, 'sam', '1');
    expect(await score()).toBe(before - 5);
  });
  it('the profile uses the same record, so a card and its page never disagree', async () => {
    const deps = setup([CP]);
    const full = { ...deps, now: () => NOW, networkRecords: async () => ({ [CP.entityId]: record }) };
    const card = (await exploreCards(full, 'sam'))[0]?.trust?.score;
    expect((await exploreProfile(full, 'sam', CP.entityId))?.trust?.score).toBe(card);
  });
});
