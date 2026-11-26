'use client';

// The browser's data cache for the signed-in app (docs/STUDIO_UX_PLAN.md, step 3a). The layout reads the assistants, the
// inbox and the last passport checks once on a full page load and hands them over here, so the cache is filled before
// the first paint; after that every page reads from it and it refreshes itself in the background. A copy of the lists
// is kept in sessionStorage for this tab and account (never balances or credit), so a reload opens at once too.
import type { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useEffect, useState } from 'react';
import type { BalanceView, IdentityOverview, InboxItem } from '@/lib/contracts';
import { CACHE_MAX_AGE_MS, CACHE_VERSION, createCachePersister, forgetOtherAccounts, shouldDehydrateQuery } from '@/lib/persist-cache';
import { QueryEnvContext, createQueryClient, keys } from '@/lib/queries';
import type { AssistantItem, BuilderMode } from '@/lib/types';

/** What the server already read for this page load. `null` means it could not be read: the cache keeps what it has. */
export interface CacheSeed {
  assistants: AssistantItem[] | null;
  inbox: InboxItem[] | null;
  identity: IdentityOverview | null;
  /** Only in preview, where there is no route to read it from. */
  balances: BalanceView | null;
}

/** Puts what the server read into the cache. Anything newer than this page load is left alone by the cache itself. */
export function seedCache(client: QueryClient, seed: CacheSeed): void {
  if (seed.assistants) client.setQueryData(keys.assistants, seed.assistants);
  if (seed.inbox) client.setQueryData(keys.inbox, seed.inbox);
  if (seed.identity) client.setQueryData(keys.identity, seed.identity);
  if (seed.balances) client.setQueryData(keys.balances, seed.balances);
}

export function AppQueryProvider({ account, mode, seed, children }: { account: string; mode: BuilderMode; seed: CacheSeed; children: React.ReactNode }) {
  const [client] = useState(() => {
    const c = createQueryClient();
    seedCache(c, seed);
    return c;
  });
  const [persister] = useState(() => createCachePersister(account));
  useEffect(() => forgetOtherAccounts(account), [account]);

  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{ persister, maxAge: CACHE_MAX_AGE_MS, buster: CACHE_VERSION, dehydrateOptions: { shouldDehydrateQuery } }}
    >
      <QueryEnvContext.Provider value={{ mode }}>{children}</QueryEnvContext.Provider>
    </PersistQueryClientProvider>
  );
}
