// What the browser's data cache keeps across a reload (docs/STUDIO_UX_PLAN.md, step 3a). It lives in sessionStorage: this
// tab only, gone when the tab closes, and tied to the account. Balances and credit are never saved: they show a
// placeholder until the first read of the new page arrives. Signing out clears it.
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { Query } from '@tanstack/react-query';
import { KEEP_MS } from './queries';

export const CACHE_PREFIX = 'studio.cache.';
/** Bump when the shape of what is saved changes: an older copy is then dropped instead of read wrongly. */
export const CACHE_VERSION = 'studio-cache-1';
export const CACHE_MAX_AGE_MS = KEEP_MS;

/** The queries worth keeping: what the person last saw of their lists. Never anything from the chain. */
const KEPT_ROOTS = new Set(['assistants', 'inbox', 'identity', 'agent-activity', 'chats', 'chat']);

export function isPersistable(queryKey: readonly unknown[]): boolean {
  return typeof queryKey[0] === 'string' && KEPT_ROOTS.has(queryKey[0]);
}

/** Credit and earnings are money: the saved copy of an assistant leaves them out. */
export function withoutMoney<T>(queryKey: readonly unknown[], data: T): T {
  if (queryKey[0] !== 'assistants' || !Array.isArray(data)) return data;
  return data.map((a: Record<string, unknown>) => ({ ...a, creditUsd: null, earnedUsd: '0' })) as T;
}

/** The part of the cache that is saved: successful reads of the kept queries, with the money taken out. */
export function savedState(client: PersistedClient): PersistedClient {
  const queries = client.clientState.queries
    .filter((q) => q.state.status === 'success' && isPersistable(q.queryKey))
    .map((q) => ({ ...q, state: { ...q.state, data: withoutMoney(q.queryKey, q.state.data) } }));
  return { ...client, clientState: { ...client.clientState, queries } };
}

/** For `PersistQueryClientProvider`: only successful, kept queries are written. */
export const shouldDehydrateQuery = (query: Query): boolean => query.state.status === 'success' && isPersistable(query.queryKey);

const keyFor = (account: string) => `${CACHE_PREFIX}${account}`;

function storage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.sessionStorage;
  } catch {
    return undefined; // storage blocked: the cache just starts empty on every load
  }
}

/** The persister for one account. Without sessionStorage (the server, a blocked browser) it does nothing. */
export function createCachePersister(account: string, store: Storage | undefined = storage()): Persister {
  return createSyncStoragePersister({
    storage: store ?? null,
    key: keyFor(account),
    throttleTime: 1000,
    serialize: (client) => JSON.stringify(savedState(client)),
  });
}

/** Forgets every saved copy except this account's (another account used this tab before). */
export function forgetOtherAccounts(account: string, store: Storage | undefined = storage()): void {
  if (!store) return;
  try {
    for (const k of Object.keys(store)) if (k.startsWith(CACHE_PREFIX) && k !== keyFor(account)) store.removeItem(k);
  } catch {
    /* nothing to forget */
  }
}

/** Signing out: nothing of this person stays behind in the tab. */
export function clearSavedCache(store: Storage | undefined = storage()): void {
  if (!store) return;
  try {
    for (const k of Object.keys(store)) if (k.startsWith(CACHE_PREFIX)) store.removeItem(k);
  } catch {
    /* nothing to clear */
  }
}
