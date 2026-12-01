import { describe, expect, it } from 'vitest';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import type { InboxItem } from '@/lib/contracts';
import { CACHE_PREFIX, clearSavedCache, forgetOtherAccounts, isPersistable, savedState, withoutMoney } from '@/lib/persist-cache';
import { countOpen, createQueryClient, keys, patchAssistant, removeAssistant, restoreAssistant, saveIdentityResult, setInboxItem, STALE_MS, KEEP_MS } from '@/lib/queries';
import { seedCache } from '@/components/query-provider';
import type { AssistantItem } from '@/lib/types';

const assistant = (id: string, extra: Partial<AssistantItem> = {}): AssistantItem => ({
  id, name: id, summary: '', status: 'draft', creditUsd: '1.5', earnedUsd: '2', priceUsd: null, helpers: [], hasWorkflow: true, entityId: null, createdAt: `2026-11-0${id.length}`, purpose: null, ...extra,
});
const item = (id: string, state: InboxItem['state'] = 'open') => ({ id, state, title: id } as unknown as InboxItem);

describe('cache defaults', () => {
  it('fresh 30 s, kept 30 min, refetch on focus, no background timers, one retry', () => {
    const d = createQueryClient().getDefaultOptions().queries!;
    expect([d.staleTime, d.gcTime, d.refetchOnWindowFocus, d.refetchIntervalInBackground, d.retry]).toEqual([30_000, 1_800_000, true, false, 1]);
    expect([STALE_MS, KEEP_MS]).toEqual([30_000, 1_800_000]);
  });
});

describe('cache updates after actions', () => {
  it('an approved item moves to done at once, and goes back if the server refuses', () => {
    const c = createQueryClient();
    c.setQueryData(keys.inbox, [item('a'), item('b')]);
    const before = setInboxItem(c, { ...item('a'), state: 'approved' });
    expect(countOpen(c.getQueryData(keys.inbox)!)).toBe(1);
    setInboxItem(c, before!);
    expect(countOpen(c.getQueryData(keys.inbox)!)).toBe(2);
  });
  it('renames, removes and restores an assistant', () => {
    const c = createQueryClient();
    c.setQueryData(keys.assistants, [assistant('bb'), assistant('a')]);
    c.setQueryData(keys.agentActivity('a'), []);
    expect(patchAssistant(c, 'a', { name: 'New' })?.name).toBe('a');
    expect(c.getQueryData<AssistantItem[]>(keys.assistants)!.find((x) => x.id === 'a')!.name).toBe('New');
    const gone = removeAssistant(c, 'a')!;
    expect(c.getQueryData<AssistantItem[]>(keys.assistants)!.map((x) => x.id)).toEqual(['bb']);
    expect(c.getQueryData(keys.agentActivity('a'))).toBeUndefined();
    restoreAssistant(c, gone);
    expect(c.getQueryData<AssistantItem[]>(keys.assistants)!.map((x) => x.id).sort()).toEqual(['a', 'bb']);
  });
  it('keeps a passport result', () => {
    const c = createQueryClient();
    saveIdentityResult(c, { status: 'verified' } as never, { agent: 'x' });
    expect(Object.keys(c.getQueryData<{ agents: object }>(keys.identity)!.agents)).toEqual(['x']);
  });
  it('the layout seed fills the cache and skips what could not be read', () => {
    const c = createQueryClient();
    c.setQueryData(keys.assistants, [assistant('kept')]);
    seedCache(c, { assistants: null, inbox: [item('i')], identity: null, balances: null });
    expect(c.getQueryData<AssistantItem[]>(keys.assistants)![0]!.id).toBe('kept');
    expect(c.getQueryData(keys.inbox)).toHaveLength(1);
    expect(c.getQueryData(keys.balances)).toBeUndefined();
  });
});

describe('what is saved across a reload', () => {
  it('never saves balances or the network start; saves lists', () => {
    expect([keys.balances, keys.network('x'), keys.assistants, keys.inbox, keys.agentActivity('x')].map(isPersistable)).toEqual([false, false, true, true, true]);
  });
  it('leaves credit and earnings out of the saved assistants', () => {
    const saved = withoutMoney(keys.assistants, [assistant('a')])[0]!;
    expect([saved.creditUsd, saved.earnedUsd, saved.name]).toEqual([null, '0', 'a']);
  });
  it('savedState drops other queries and failed ones', () => {
    const q = (queryKey: unknown[], status: string, data: unknown) => ({ queryKey, queryHash: JSON.stringify(queryKey), state: { status, data } });
    const client = { timestamp: 1, buster: 'b', clientState: { mutations: [], queries: [q(['balances'], 'success', 1), q(['assistants'], 'success', [assistant('a')]), q(['inbox'], 'error', undefined)] } } as unknown as PersistedClient;
    const out = savedState(client).clientState.queries;
    expect(out.map((x) => x.queryKey[0])).toEqual(['assistants']);
    expect(JSON.stringify(out)).not.toContain('1.5');
  });
  it('is tied to the account and cleared on sign out', () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear() } as unknown as Storage;
    for (const k of [`${CACHE_PREFIX}one`, `${CACHE_PREFIX}two`, 'other']) store.setItem(k, '1');
    // Object.keys(store) must list keys: emulate sessionStorage's enumerable keys
    const proxy = new Proxy(store, { ownKeys: () => [...mem.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
    forgetOtherAccounts('one', proxy);
    expect([...mem.keys()].sort()).toEqual(['other', `${CACHE_PREFIX}one`]);
    clearSavedCache(proxy);
    expect([...mem.keys()]).toEqual(['other']);
  });
});

// C23: Today and the timeline carry money and names, so they are read fresh and never saved in the browser.
describe('what the browser never saves (C23)', () => {
  it('keeps neither the Today strip nor the timeline', () => {
    expect(isPersistable(['today'])).toBe(false);
    expect(isPersistable(['feed'])).toBe(false);
  });
});
