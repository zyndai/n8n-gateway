// C7: Use it makes one assistant per key, only from something the registry knows, and cleans up after a failure.
import { afterEach, describe, expect, it } from 'vitest';
import { AgentError, passOnInstructions } from '../lib/agents/service';
import type { HelperCard } from '../lib/registry';
import { createStore, type Store } from '../lib/store';
import { adoptHelper } from '../lib/use-it';

let open: Store | undefined;
afterEach(() => {
  open?.close();
  open = undefined;
});

const SHIELD: HelperCard = { entityId: 'zns:aaaa0000000000000000000000000000', name: 'Supplier Shield', what: 'Checks a supplier', category: 'compliance', priceUsd: '0.25' };

function setup(over: { found?: HelperCard[]; fail?: boolean } = {}) {
  const store = createStore(':memory:', { log: { info: () => {} } });
  open = store;
  const made: HelperCard[] = [];
  let n = 0;
  const agents = {
    createFromHelper: async (card: HelperCard) => {
      if (over.fail) throw new AgentError('unavailable', 'n8n is down');
      made.push(card);
      return { id: `l-${++n}`, name: card.name, credit: { sent: false } as never };
    },
  };
  const cache = new Map((over.found ?? [SHIELD]).map((h) => [h.entityId, h]));
  const registry = { lookup: (id: string) => cache.get(id), search: async () => [...cache.values()] };
  return { deps: { store, agents, registry }, made, store };
}

describe('adoptHelper', () => {
  it('makes one assistant, however many times the same key is sent', async () => {
    const { deps, made } = setup();
    const [a, b] = await Promise.all([adoptHelper(deps, 'sam', SHIELD.entityId, 'key-12345678'), adoptHelper(deps, 'sam', SHIELD.entityId, 'key-12345678')]);
    expect(made).toHaveLength(1);
    expect(a.assistantId).toBe(b.assistantId);
    const again = await adoptHelper(deps, 'sam', SHIELD.entityId, 'key-12345678');
    expect(again).toMatchObject({ assistantId: a.assistantId, reused: true });
    expect(made).toHaveLength(1);
  });
  it('another key is another assistant; another person\'s key is theirs', async () => {
    const { deps, made } = setup();
    await adoptHelper(deps, 'sam', SHIELD.entityId, 'key-aaaaaaaa');
    await adoptHelper(deps, 'sam', SHIELD.entityId, 'key-bbbbbbbb');
    await adoptHelper(deps, 'kim', SHIELD.entityId, 'key-aaaaaaaa');
    expect(made).toHaveLength(3);
  });
  it('refuses a missing or odd key', async () => {
    const { deps } = setup();
    await expect(adoptHelper(deps, 'sam', SHIELD.entityId, undefined)).rejects.toMatchObject({ code: 'bad-input' });
    await expect(adoptHelper(deps, 'sam', SHIELD.entityId, 'short')).rejects.toMatchObject({ code: 'bad-input' });
  });
  it('refuses an assistant the registry does not know', async () => {
    const { deps, made } = setup({ found: [] });
    await expect(adoptHelper(deps, 'sam', SHIELD.entityId, 'key-12345678')).rejects.toMatchObject({ code: 'not-found' });
    expect(made).toHaveLength(0);
  });
  it('a failure frees the key, so the same click can be tried again', async () => {
    const bad = setup({ fail: true });
    await expect(adoptHelper(bad.deps, 'sam', SHIELD.entityId, 'key-12345678')).rejects.toMatchObject({ code: 'unavailable' });
    expect(bad.store.runRequests.find('sam', 'use-key-12345678')).toBeNull();
  });
  it('the person\'s trust rule refuses before anything is made, and without a rule anything goes', async () => {
    const { deps, made, store } = setup();
    const low = { score: 40 } as never;
    store.accounts.ensure('sam');
    await adoptHelper({ ...deps, trust: () => low }, 'sam', SHIELD.entityId, 'key-aaaaaaaa');
    store.accounts.setMinTrust('sam', 70);
    await expect(adoptHelper({ ...deps, trust: () => low }, 'sam', SHIELD.entityId, 'key-bbbbbbbb')).rejects.toMatchObject({ code: 'below-trust' });
    await expect(adoptHelper({ ...deps, trust: () => null }, 'sam', SHIELD.entityId, 'key-cccccccc')).rejects.toMatchObject({ code: 'below-trust' });
    await adoptHelper({ ...deps, trust: () => ({ score: 82 }) as never }, 'sam', SHIELD.entityId, 'key-dddddddd');
    expect(made).toHaveLength(2);
  });
  it('a key used for one assistant cannot reach another', async () => {
    const { deps } = setup({ found: [SHIELD, { ...SHIELD, entityId: 'zns:bbbb0000000000000000000000000000' }] });
    await adoptHelper(deps, 'sam', SHIELD.entityId, 'key-12345678');
    await expect(adoptHelper(deps, 'sam', 'zns:bbbb0000000000000000000000000000', 'key-12345678')).rejects.toMatchObject({ code: 'bad-input' });
  });
});

describe('passOnInstructions', () => {
  it('names the helper, keeps its verdict and sources, and fits the builder\'s limit', () => {
    const text = passOnInstructions('Supplier Shield');
    expect(text).toContain('Supplier Shield');
    expect(text).toMatch(/Verdict/);
    expect(text).toMatch(/source/);
    expect(text.length).toBeLessThan(1500);
  });
  it('finds the card of an agent only Explore lists (no search hit) through its registry entry', async () => {
    const { deps, made } = setup({ found: [] });
    const asked: string[] = [];
    const registry = {
      ...deps.registry,
      entities: async () => [{ entityId: SHIELD.entityId, name: 'Supplier Shield', summary: 'Checks a supplier', entityUrl: 'https://gw.test/a/shield' }],
      cardFromHit: async (h: { url: string }) => (asked.push(h.url), SHIELD),
    };
    const out = await adoptHelper({ ...deps, registry }, 'sam', SHIELD.entityId, 'key-12345678');
    expect(out).toMatchObject({ name: 'Supplier Shield', reused: false });
    expect(asked).toEqual(['https://gw.test/a/shield']);
    expect(made).toEqual([SHIELD]);
  });
  it('says not found when the registry entry has no readable card, and lets the key be used again', async () => {
    const { deps, made } = setup({ found: [] });
    const registry = { ...deps.registry, entities: async () => [{ entityId: SHIELD.entityId, name: 'x', summary: '', entityUrl: 'https://gw.test/a/shield' }], cardFromHit: async () => null };
    await expect(adoptHelper({ ...deps, registry }, 'sam', SHIELD.entityId, 'key-12345678')).rejects.toMatchObject({ code: 'not-found' });
    expect(made).toHaveLength(0);
  });
});
