// C6: Explore shows what other people put on the network: the Gateway's directory, the registry's full list and the
// example listings. It never shows the person's own, puts Studio-made assistants first, labels everything staged, and
// never invents counts.
import { afterEach, describe, expect, it } from 'vitest';
import { createStore, type Store } from '../lib/store';
import { EXPLORE_MAX, exploreCards, exploreProfile, isEntityId, isServiceId, type ExploreDeps } from '../lib/explore';
import { IMPOSTOR } from '../lib/demo';
import type { DirectoryAgent } from '../lib/gateway/client';
import type { NetworkRecord } from '../lib/track';
import type { HelperCard, RegistryEntity } from '../lib/registry';

let open: Store | undefined;
afterEach(() => {
  open?.close();
  open = undefined;
});

const helper = (id: string, name: string, over: Partial<HelperCard> = {}): HelperCard => ({ entityId: `zns:${id.padEnd(32, '0')}`, name, what: `${name} does a job`, category: 'compliance', priceUsd: '0.05', ...over });
const SHIELD = helper('aaaa', 'Supplier Shield', { priceUsd: '0.25' });
const CP = helper('bbbb', 'Counterparty Check');
const WR = helper('cccc', 'Wallet Risk Screener', { priceUsd: '0.03' });

const dirAgent = (h: HelperCard, over: Partial<DirectoryAgent> = {}): DirectoryAgent => ({ entityId: h.entityId, entityUrl: `https://gw.test/a/${h.entityId}`, name: h.name, summary: h.what, category: h.category, tags: [], priceUsd: h.priceUsd, online: true, maker: { name: null, handle: null }, registeredAt: '2026-11-01T00:00:00.000Z', ...over });
const reg = (id: string, name: string, over: Partial<RegistryEntity> = {}): RegistryEntity => ({ entityId: `zns:${id.padEnd(32, '0')}`, kind: 'agent', name, summary: `${name} does a job`, category: 'general', tags: [], entityUrl: `https://other.test/a/zns:${id}`, online: true, developerId: 'zns:dev:other', handle: null, ...over });
const svc = (id: string, name: string, over: Partial<RegistryEntity> = {}): RegistryEntity => reg(id, name, { entityId: `zns:svc:${id.padEnd(32, '0')}`, kind: 'service', entityUrl: null, ...over });

/** The Gateway lists `found`; the registry list is empty unless a test gives one. The examples are off unless a test turns them on. */
function setup(found: HelperCard[], entities: RegistryEntity[] = []): ExploreDeps & { store: Store } {
  const store = createStore(':memory:', { log: { info: () => {} } });
  open = store;
  store.accounts.ensure('priya');
  store.db.prepare("UPDATE account SET handle = 'priya-x7k2' WHERE user_id = 'priya'").run();
  store.assistants.setEntity('priya', 'l-shield', SHIELD.entityId);
  const cache = new Map(found.map((h) => [h.entityId, h]));
  const registry = { search: async () => found, lookup: (id: string) => cache.get(id), entities: async () => entities };
  return { registry, store, directory: async () => found.map((h) => dirAgent(h)), env: { STUDIO_FAKE_LISTINGS: '0' } };
}

const names = async (deps: ExploreDeps, viewer = 'sam', opts: Parameters<typeof exploreCards>[2] = {}) => (await exploreCards(deps, viewer, opts)).cards.map((c) => c.name);

describe('exploreCards', () => {
  it('puts Studio-made assistants first, with their maker and how often they were hired', async () => {
    const deps = setup([CP, WR, SHIELD]);
    deps.store.activity.add('sam', 'assistant_hired', 'l-sam', { hiredId: SHIELD.entityId, paidUsd: '0.25' });
    deps.store.activity.add('sam', 'assistant_hired', 'l-sam', { hiredId: SHIELD.entityId, paidUsd: '0.25' });
    const { cards } = await exploreCards(deps, 'sam');
    expect(cards.map((c) => c.name)).toEqual(['Supplier Shield', 'Counterparty Check', 'Wallet Risk Screener']);
    expect(cards[0]).toMatchObject({ studio: true, maker: 'priya-x7k2', hires: 2, mine: false, priceUsd: '0.25', kind: 'agent', online: true, usable: true });
  });
  it('other agents show no count: not known, never zero', async () => {
    const { cards } = await exploreCards(setup([CP]), 'sam');
    expect(cards[0]).toMatchObject({ studio: false, hires: null });
  });
  it('names the maker the Gateway gives for an agent Studio did not make', async () => {
    const deps = { ...setup([CP]), directory: async () => [dirAgent(CP, { maker: { name: 'Ada', handle: 'ada-x7k2' } })] };
    expect((await exploreCards(deps, 'sam')).cards[0]).toMatchObject({ studio: false, maker: 'ada-x7k2' });
  });
  it('never shows the person\'s own assistants, whichever list they come from', async () => {
    const deps = setup([SHIELD, CP], [reg('own1', 'My registry twin', { developerId: 'zns:dev:priya' })]);
    expect(await names({ ...deps, viewerDeveloperId: 'zns:dev:priya' }, 'priya')).toEqual(['Counterparty Check']);
    expect(await names(deps, 'sam')).toContain('Supplier Shield');
  });
  it('shows nothing staged unless the demo seed is on', async () => {
    const deps = setup([CP]);
    expect((await exploreCards(deps, 'sam')).cards.some((c) => c.demo)).toBe(false);
    const staged = await exploreCards({ ...deps, env: { STUDIO_FAKE_LISTINGS: '0', STUDIO_DEMO_SEED: '1' } }, 'sam');
    expect(staged.cards.at(-1)).toMatchObject({ entityId: IMPOSTOR.entityId, demo: true });
  });

  describe('the registry list', () => {
    it('adds every agent and service on the network, split by kind, with the tab counts', async () => {
      const deps = setup([CP], [reg('r1', 'Persona Pat'), svc('s1', 'IBAN Check'), svc('s2', 'Currency Rates')]);
      const agents = await exploreCards(deps, 'sam');
      expect(agents.cards.map((c) => c.name)).toEqual(['Counterparty Check', 'Persona Pat']);
      expect(agents.counts).toEqual({ agent: 2, service: 2 });
      const services = await exploreCards(deps, 'sam', { kind: 'service' });
      expect(services.cards.map((c) => c.name)).toEqual(['Currency Rates', 'IBAN Check']);
      expect(services.cards[0]).toMatchObject({ kind: 'service', priceUsd: null, usable: false, trust: null });
    });
    it('shows a registry-only agent without a price, and does not claim it can be used', async () => {
      const { cards } = await exploreCards(setup([], [reg('r1', 'Persona Pat')]), 'sam');
      expect(cards[0]).toMatchObject({ priceUsd: null, usable: false, online: true });
    });
    it('keeps one card when the Gateway and the registry both list an agent, and trusts the registry for "online"', async () => {
      const deps = setup([CP], [reg('bbbb', 'Counterparty Check', { entityId: CP.entityId, online: false })]);
      const { cards, counts } = await exploreCards(deps, 'sam');
      expect(cards).toHaveLength(1);
      expect(counts.agent).toBe(1);
      expect(cards[0]).toMatchObject({ online: false, priceUsd: '0.05', usable: false });
    });
    it('puts offline ones last', async () => {
      const deps = setup([CP, WR], [reg('r1', 'Quiet One', { online: false }), reg('r2', 'Active One')]);
      deps.directory = async () => [dirAgent(CP), dirAgent(WR, { online: false })];
      expect(await names(deps)).toEqual(['Counterparty Check', 'Active One', 'Wallet Risk Screener', 'Quiet One']);
    });
    it('still lists the registry when the Gateway cannot be asked, and the other way round', async () => {
      const deps = setup([CP], [reg('r1', 'Persona Pat')]);
      expect(await names({ ...deps, directory: async () => { throw new Error('down'); } })).toEqual(['Persona Pat']);
      expect(await names({ ...deps, registry: { ...deps.registry, entities: async () => { throw new Error('down'); } } })).toEqual(['Counterparty Check']);
    });
    it('searches names, summaries, categories and tags', async () => {
      const deps = setup([], [reg('r1', 'Alpha', { tags: ['invoice'] }), reg('r2', 'Beta', { category: 'finance' }), reg('r3', 'Gamma')]);
      expect(await names(deps, 'sam', { query: 'invoice' })).toEqual(['Alpha']);
      expect(await names(deps, 'sam', { query: 'FINANCE beta' })).toEqual(['Beta']);
      expect(await names(deps, 'sam', { query: 'nothing here' })).toEqual([]);
    });
  });

  describe('paging', () => {
    const many = Array.from({ length: 60 }, (_, i) => reg(`m${String(i).padStart(2, '0')}`, `Agent ${String(i).padStart(2, '0')}`));
    it('returns the first page and how many there are in all', async () => {
      const deps = setup([], many);
      const r = await exploreCards(deps, 'sam', { limit: 10 });
      expect(r.cards).toHaveLength(10);
      expect(r).toMatchObject({ total: 60, counts: { agent: 60, service: 0 } });
      expect((await exploreCards(deps, 'sam', { limit: 10_000 })).cards.length).toBe(Math.min(60, EXPLORE_MAX));
      expect((await exploreCards(deps, 'sam', { limit: -5 })).cards.length).toBe(48);
    });
  });

  describe('the example listings', () => {
    it('are on by default, in both tabs, always labelled Demo data and never usable', async () => {
      const deps = { ...setup([CP]), env: {} };
      const agents = await exploreCards(deps, 'sam');
      const examples = agents.cards.filter((c) => c.demo);
      expect(examples.length).toBeGreaterThanOrEqual(8);
      expect(examples.every((c) => c.entityId.startsWith('demo:') && c.usable === false && c.kind === 'agent')).toBe(true);
      expect(agents.cards[0]?.name).toBe('Counterparty Check');
      const services = await exploreCards(deps, 'sam', { kind: 'service' });
      expect(services.cards.length).toBeGreaterThanOrEqual(6);
      expect(services.cards.every((c) => c.demo && c.kind === 'service')).toBe(true);
    });
    it('sit between the Gateway\'s agents and the registry\'s', async () => {
      const deps = { ...setup([CP], [reg('r1', 'Persona Pat')]), env: {} };
      const order = await names(deps);
      expect(order[0]).toBe('Counterparty Check');
      expect(order.indexOf('Invoice Matcher')).toBeGreaterThan(0);
      expect(order.indexOf('Invoice Matcher')).toBeLessThan(order.indexOf('Persona Pat'));
    });
    it('can be switched off with STUDIO_FAKE_LISTINGS=0, and are found by search', async () => {
      const on = { ...setup([]), env: {} };
      expect(await names(on, 'sam', { query: 'vat' })).toEqual(['VAT Number Validator']);
      expect(await names({ ...on, env: { STUDIO_FAKE_LISTINGS: '0' } }, 'sam', { query: 'vat' })).toEqual([]);
    });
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
    expect((await exploreProfile({ ...deps, env: { STUDIO_FAKE_LISTINGS: '0', STUDIO_DEMO_SEED: '1' } }, 'sam', IMPOSTOR.entityId))?.demo).toBe(true);
  });
  it('opens an example listing, which can never be used', async () => {
    const p = await exploreProfile({ ...setup([]), env: {} }, 'sam', 'demo:invoice-matcher');
    expect(p).toMatchObject({ name: 'Invoice Matcher', demo: true, usable: false, helpers: [] });
    expect(await exploreProfile(setup([]), 'sam', 'demo:invoice-matcher')).toBeNull();
  });
  it('opens a service: not usable, no trust score, no price unless it says one', async () => {
    const s = svc('s1', 'IBAN Check');
    const p = await exploreProfile(setup([], [s]), 'sam', s.entityId);
    expect(p).toMatchObject({ kind: 'service', usable: false, priceUsd: null, trust: null });
  });
  it('a registry agent can be used once its card is readable, and the card gives the price', async () => {
    const r = reg('r1', 'Persona Pat');
    const deps = setup([], [r]);
    const asked: string[] = [];
    const registry = { ...deps.registry, cardFromHit: async (h: { url: string }) => (asked.push(h.url), helper('r1', 'Persona Pat', { priceUsd: '0.07' })) };
    expect(await exploreProfile({ ...deps, registry }, 'sam', r.entityId)).toMatchObject({ usable: true, priceUsd: '0.07' });
    expect(asked).toEqual([r.entityUrl]);
  });
  it('a registry agent whose card cannot be read is not usable, and an offline one is not even asked', async () => {
    const live = reg('r1', 'Persona Pat');
    const quiet = reg('r2', 'Quiet One', { online: false });
    const deps = setup([], [live, quiet]);
    let calls = 0;
    const registry = { ...deps.registry, cardFromHit: async () => (calls++, null) };
    expect(await exploreProfile({ ...deps, registry }, 'sam', live.entityId)).toMatchObject({ usable: false, priceUsd: null });
    expect(await exploreProfile({ ...deps, registry }, 'sam', quiet.entityId)).toMatchObject({ usable: false, online: false });
    expect(calls).toBe(1);
  });
  it('the person\'s own assistant opens, but cannot be used', async () => {
    const deps = setup([SHIELD]);
    expect(await exploreProfile(deps, 'priya', SHIELD.entityId)).toMatchObject({ mine: true, usable: false });
  });
  it('checks the shape of a network ID', () => {
    expect(isEntityId('zns:0ee8bb9aaa5d8f682756b6eba5591855')).toBe(true);
    expect(isEntityId('zns:')).toBe(false);
    expect(isEntityId('http://x')).toBe(false);
    expect(isEntityId('zns:svc:0ee8bb9aaa5d8f682756b6eba5591855')).toBe(false);
    expect(isServiceId('zns:svc:0ee8bb9aaa5d8f682756b6eba5591855')).toBe(true);
    expect(isServiceId('zns:0ee8bb9aaa5d8f682756b6eba5591855')).toBe(false);
  });
});

describe('trust from real records (C19)', () => {
  const record: NetworkRecord = { calls: 30, completed: 28, failed: 1, timedOut: 1, since: '2026-10-01T00:00:00.000Z' };
  const NOW = Date.parse('2026-12-01T00:00:00.000Z');

  it('uses the network\'s count for an agent it hosts, and asks once for the whole page', async () => {
    const deps = setup([CP, WR]);
    const asked: string[][] = [];
    const { cards } = await exploreCards({ ...deps, now: () => NOW, networkRecords: async (ids) => (asked.push(ids), { [CP.entityId]: record }) }, 'sam');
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
    const trust = (await exploreCards({ ...deps, now: () => NOW, networkRecords: async () => ({}) }, 'sam')).cards[0]?.trust;
    expect(trust?.factors.find((f) => f.key === 'jobs')?.reason).toBe('2 jobs completed, as seen by Studio');
    expect(trust?.factors.find((f) => f.key === 'onTime')?.reason).toBe('Answered 2 of 3 requests');
  });
  it('when the network cannot be asked, the page still loads and trust falls back to what Studio saw', async () => {
    const deps = setup([CP]);
    deps.store.ledger.add({ entityId: CP.entityId, role: 'hired', userId: 'sam', runId: '1', ok: true });
    const { cards } = await exploreCards({ ...deps, networkRecords: async () => { throw new Error('down'); } }, 'sam');
    expect(cards[0]?.trust?.factors.find((f) => f.key === 'jobs')?.reason).toBe('1 job completed, as seen by Studio');
  });
  it('a problem reported by someone else lowers the score; the maker\'s own report does not', async () => {
    const deps = setup([SHIELD]);
    deps.store.ledger.add({ entityId: SHIELD.entityId, role: 'hired', userId: 'sam', runId: '1', ok: true });
    const score = async () => (await exploreCards({ ...deps, now: () => NOW }, 'sam')).cards[0]?.trust?.score ?? -1;
    const before = await score();
    deps.store.ledger.report(SHIELD.entityId, 'priya', '1');
    expect(await score()).toBe(before);
    deps.store.ledger.report(SHIELD.entityId, 'sam', '1');
    expect(await score()).toBe(before - 5);
  });
  it('the profile uses the same record, so a card and its page never disagree', async () => {
    const deps = setup([CP]);
    const full = { ...deps, now: () => NOW, networkRecords: async () => ({ [CP.entityId]: record }) };
    const card = (await exploreCards(full, 'sam')).cards[0]?.trust?.score;
    expect((await exploreProfile(full, 'sam', CP.entityId))?.trust?.score).toBe(card);
  });
});
