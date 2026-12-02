// The browser's data cache (docs/STUDIO_UX_PLAN.md, step 3a): every read the pages show goes through these hooks, so a
// page already seen opens at once and is refreshed quietly in the background. They use the API routes that already
// exist, and the layout fills the cache on a full page load (see components/query-provider.tsx).
//
// Fresh for 30 s, kept for 30 minutes, refetched when the tab comes back, and no timer runs while the tab is hidden.
import { QueryClient, keepPreviousData, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import type { ActivityItemView, BalanceView, ExploreKind, ExploreProfile, ExploreResult, IdentityOverview, IdentityResult, InboxItem, TodayView } from './contracts';
import type { MandateView } from './mandate-view';
import type { MemoryFact } from './store/memory';
import { SAMPLE_ACTIVITY, sampleExplore, sampleExploreProfile, sampleFeed, sampleToday } from './sample';
import type { ActivityItem, AssistantItem, BuilderMode } from './types';
import type { ToolView } from './network';

// ---------------------------------------------------------------------------------------------------- keys & timing

export const keys = {
  assistants: ['assistants'] as const,
  inbox: ['inbox'] as const,
  balances: ['balances'] as const,
  identity: ['identity'] as const,
  agentActivity: (id: string) => ['agent-activity', id] as const,
  network: (id: string) => ['network', id] as const,
  explore: (q: string, kind: ExploreKind, limit: number) => ['explore', q, kind, limit] as const,
  earnings: (id: string, days: number) => ['earnings', id, days] as const,
  notebook: ['notebook'] as const,
  mandate: (id: string) => ['mandate', id] as const,
  exploreProfile: (id: string) => ['explore-profile', id] as const,
  today: ['today'] as const,
  feed: ['feed'] as const,
};

/** How often each kind of data is read again in the background (ms). Nothing runs while the tab is hidden. */
export const REFRESH_MS = {
  inbox: 20_000,
  today: 20_000,
  feed: 30_000,
  assistants: 60_000,
  agentActivity: 60_000,
  balances: 120_000,
  /** Only while a run is going. */
  network: 5_000,
  /** Earnings while an assistant's page is open (the coin); otherwise the 60 s of the list. */
  earningsOpen: 5_000,
} as const;

export const STALE_MS = 30_000;
export const KEEP_MS = 30 * 60_000;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_MS,
        gcTime: KEEP_MS,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        // A refresh timer pauses while the tab is hidden (the default, said out loud).
        refetchIntervalInBackground: false,
        retry: 1,
      },
    },
  });
}

// ---------------------------------------------------------------------------------------------------- fetching

/** A failed read: the status the route answered, and its error code when it gave one. The message is never shown. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`HTTP ${status}${code ? ` ${code}` : ''}`);
    this.name = 'ApiError';
  }
}

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...(signal ? { signal } : {}) });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error);
  }
  return (await res.json()) as T;
}

export const fetchAssistants = async (signal?: AbortSignal) => (await getJson<{ assistants: AssistantItem[] }>('/api/agents', signal)).assistants;
export const fetchInbox = async (signal?: AbortSignal) => (await getJson<{ items: InboxItem[] }>('/api/inbox?state=all', signal)).items;
export const fetchBalances = (fresh = false, signal?: AbortSignal) => getJson<BalanceView>(fresh ? '/api/balances?fresh=1' : '/api/balances', signal);
export const fetchIdentity = (signal?: AbortSignal) => getJson<IdentityOverview>('/api/identity', signal);
export const fetchAgentActivity = async (id: string, signal?: AbortSignal) => (await getJson<{ items: ActivityItem[] }>(`/api/agents/${encodeURIComponent(id)}/activity`, signal)).items;

export const fetchExplore = (q: string, kind: ExploreKind, limit: number, signal?: AbortSignal) => {
  const params = new URLSearchParams({ kind, limit: String(limit) });
  if (q) params.set('q', q);
  return getJson<ExploreResult>(`/api/explore?${params}`, signal);
};
export const fetchExploreProfile = (id: string, signal?: AbortSignal) => getJson<ExploreProfile>(`/api/explore/${encodeURIComponent(id)}`, signal);

export const fetchToday = (signal?: AbortSignal) => getJson<TodayView>('/api/today', signal);
export const fetchFeed = async (signal?: AbortSignal) => (await getJson<{ items: ActivityItemView[] }>('/api/activity?limit=40', signal)).items;

export const fetchNotebook = async (signal?: AbortSignal) => (await getJson<{ notes: MemoryFact[] }>('/api/notebook', signal)).notes;
export const fetchMandate = async (id: string, signal?: AbortSignal) => (await getJson<{ mandate: MandateView | null }>(`/api/mandates/${encodeURIComponent(id)}`, signal)).mandate;

export interface EarningsDay {
  incomeUsd: string;
  spentUsd: string;
}
export const fetchEarningsDay = (id: string, days: number, signal?: AbortSignal) => getJson<EarningsDay>(`/api/earnings?id=${encodeURIComponent(id)}&days=${days}`, signal);

export interface NetworkStart {
  creditUsd: string | null;
  tools: ToolView[];
}
export const fetchNetwork = (id: string, signal?: AbortSignal) => getJson<NetworkStart>(`/api/agents/${encodeURIComponent(id)}/network`, signal);

// ---------------------------------------------------------------------------------------------------- environment

/** What the hooks need to know about this run of the app: preview has no backend, so nothing is fetched there. */
export interface QueryEnv {
  mode: BuilderMode;
}
export const QueryEnvContext = createContext<QueryEnv>({ mode: 'live' });
export const useQueryEnv = () => useContext(QueryEnvContext);

// ---------------------------------------------------------------------------------------------------- hooks

/** All of the person's assistants, with their purpose. Fresh data from the layout is there from the first paint. */
export function useAssistants() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.assistants,
    queryFn: ({ signal }) => fetchAssistants(signal),
    refetchInterval: REFRESH_MS.assistants,
    enabled: mode !== 'preview',
  });
}

/**
 * One assistant out of the list. `missing` is only said once the list is fresh: an old copy that does not have it
 * (made in another tab, say) reads as loading until it has been read again.
 */
export function useAssistant(id: string): { status: 'loading' | 'found' | 'missing' | 'error'; assistant: AssistantItem | null } {
  const q = useAssistants();
  const assistant = q.data?.find((a) => a.id === id) ?? null;
  if (assistant) return { status: 'found', assistant };
  // Just deleted by this person: the page is on its way out, so it shows its placeholder, not "nothing here".
  if (goneIds.has(id)) return { status: 'loading', assistant: null };
  if (q.isError) return { status: 'error', assistant: null };
  if (q.data === undefined || q.isFetching || q.isStale) return { status: 'loading', assistant: null };
  return { status: 'missing', assistant: null };
}

/** The whole review inbox: Needs you, Held and Done. */
export function useInbox() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.inbox,
    queryFn: ({ signal }) => fetchInbox(signal),
    refetchInterval: REFRESH_MS.inbox,
    enabled: mode !== 'preview',
  });
}

/** How many items wait for the person (the sidebar badge and the bell). */
export function useReviewCount(): number {
  const { data } = useInbox();
  return data ? countOpen(data) : 0;
}

/** Balances come from the chain, so they are read again every 2 minutes and are never saved in the browser. */
export function useBalances() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.balances,
    queryFn: ({ signal }) => fetchBalances(false, signal),
    refetchInterval: REFRESH_MS.balances,
    enabled: mode !== 'preview',
  });
}

/** The last passport check of the person and of each assistant (no new check is made by reading). */
export function useIdentity() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.identity,
    queryFn: ({ signal }) => fetchIdentity(signal),
    enabled: mode !== 'preview',
  });
}

/** Assistants to find, with the words typed (none: the usual list). Kept for 30 s, read again when the tab returns. Preview shows the sample. */
export function useExplore(q: string, kind: ExploreKind, limit: number) {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.explore(q, kind, limit),
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve(sampleExplore(q, kind, limit)) : fetchExplore(q, kind, limit, signal)),
    enabled: mode !== 'off',
    // Switching tabs or showing more keeps the cards already on screen until the next ones arrive.
    placeholderData: keepPreviousData,
  });
}

/** One assistant's profile. */
export function useExploreProfile(id: string) {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.exploreProfile(id),
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve(sampleExploreProfile(id)) : fetchExploreProfile(id, signal)),
    enabled: mode !== 'off',
  });
}

/**
 * An assistant's day (what came in, what it paid on). Read every 5 s while the assistant's page is open, so the earnings
 * coin follows a hire as it settles; nothing runs while the tab is hidden. Preview has no Gateway: it shows a sample.
 */
export function useEarningsDay(id: string, opts: { enabled: boolean }) {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.earnings(id, 1),
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve<EarningsDay>({ incomeUsd: '0.50', spentUsd: '0.16' }) : fetchEarningsDay(id, 1, signal)),
    refetchInterval: REFRESH_MS.earningsOpen,
    enabled: mode !== 'off' && opts.enabled,
  });
}

/** Home's "Today" strip (C23): read often, because answers being worked on and drafts waiting change while the page is open. */
export function useToday() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.today,
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve(sampleToday()) : fetchToday(signal)),
    refetchInterval: REFRESH_MS.today,
    enabled: mode !== 'off',
  });
}

/** The one timeline of everything that happened (C23). Preview shows a labelled sample. */
export function useActivityFeed() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.feed,
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve(sampleFeed()) : fetchFeed(signal)),
    refetchInterval: REFRESH_MS.feed,
    enabled: mode !== 'off',
  });
}

/** The person's notebook: saved notes and proposals waiting for a yes. Preview has none. */
export function useNotebook() {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.notebook,
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve<MemoryFact[]>([]) : fetchNotebook(signal)),
    enabled: mode !== 'off',
  });
}

/** What one of the person's assistants may do for them, or null when nothing has been set up. */
export function useMandate(id: string, opts: { enabled?: boolean } = {}) {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.mandate(id),
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve<MandateView | null>(null) : fetchMandate(id, signal)),
    enabled: mode !== 'off' && (opts.enabled ?? true),
  });
}

/** What one assistant did lately. Preview shows the sample. */
export function useAgentActivity(id: string) {
  const { mode } = useQueryEnv();
  return useQuery({
    queryKey: keys.agentActivity(id),
    queryFn: ({ signal }) => (mode === 'preview' ? Promise.resolve(SAMPLE_ACTIVITY) : fetchAgentActivity(id, signal)),
    refetchInterval: REFRESH_MS.agentActivity,
    enabled: mode !== 'off',
  });
}

/**
 * What the picture of an assistant's network starts from: its credit and its own tools. Read after the chat page shows
 * (never before), and again every 5 s only while a run is going. Not saved in the browser: it holds the credit.
 */
export function useNetworkStart(id: string, opts: { enabled: boolean; running: boolean }) {
  return useQuery({
    queryKey: keys.network(id),
    queryFn: ({ signal }) => fetchNetwork(id, signal),
    enabled: opts.enabled,
    refetchInterval: opts.running ? REFRESH_MS.network : false,
  });
}

// ---------------------------------------------------------------------------------------------------- cache updates
// What an action changes on screen is changed here, at once, then confirmed with the server (the caller restores the
// old value and says so with a toast if the server refuses). They take the client, so they are plain functions.

export const countOpen = (items: readonly InboxItem[]): number => items.filter((i) => i.state === 'open').length;

/** Replaces one inbox item in the cache (it keeps its place). Returns what was there, so a refusal can put it back. */
export function setInboxItem(client: QueryClient, item: InboxItem): InboxItem | undefined {
  let before: InboxItem | undefined;
  client.setQueryData<InboxItem[]>(keys.inbox, (list) => {
    if (!list) return list;
    return list.map((i) => {
      if (i.id !== item.id) return i;
      before = i;
      return item;
    });
  });
  return before;
}

/** Changes one assistant in the cache. Returns what was there before, or undefined when it was not in the list. */
export function patchAssistant(client: QueryClient, id: string, patch: Partial<AssistantItem>): AssistantItem | undefined {
  let before: AssistantItem | undefined;
  client.setQueryData<AssistantItem[]>(keys.assistants, (list) => {
    if (!list) return list;
    return list.map((a) => {
      if (a.id !== id) return a;
      before = a;
      return { ...a, ...patch };
    });
  });
  return before;
}

/** Assistants this person deleted in this tab: their page reads as loading, not missing, while it navigates away. */
const goneIds = new Set<string>();

/** Takes one assistant out of the cache, and everything the cache holds about it. Returns what was there. */
export function removeAssistant(client: QueryClient, id: string): AssistantItem | undefined {
  let before: AssistantItem | undefined;
  goneIds.add(id);
  client.setQueryData<AssistantItem[]>(keys.assistants, (list) => {
    if (!list) return list;
    before = list.find((a) => a.id === id);
    return list.filter((a) => a.id !== id);
  });
  client.removeQueries({ queryKey: keys.agentActivity(id) });
  client.removeQueries({ queryKey: keys.network(id) });
  // Its inbox items go with it on the server; the next read says so. Until then they only show as done.
  void client.invalidateQueries({ queryKey: keys.inbox });
  return before;
}

/** Puts an assistant back after a refusal (it goes to the top: the list is newest first). */
export function restoreAssistant(client: QueryClient, assistant: AssistantItem): void {
  goneIds.delete(assistant.id);
  client.setQueryData<AssistantItem[]>(keys.assistants, (list) => {
    if (!list || list.some((a) => a.id === assistant.id)) return list;
    return [...list, assistant].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

/** The server changed an assistant in a way the browser cannot work out (built, published, renamed): read it again. */
export function refreshAssistants(client: QueryClient): Promise<void> {
  return client.invalidateQueries({ queryKey: keys.assistants });
}

/** Passport results arrive from a check the person asked for: keep them in the cache. */
export function saveIdentityResult(client: QueryClient, result: IdentityResult, kind: 'owner' | { agent: string }): void {
  client.setQueryData<IdentityOverview>(keys.identity, (o) => {
    const base: IdentityOverview = o ?? { owner: null, agents: {} };
    return kind === 'owner' ? { ...base, owner: result } : { ...base, agents: { ...base.agents, [kind.agent]: result } };
  });
}

/** Reads the chain again (the Refresh button) and puts the answer in the cache. */
export async function refreshBalances(client: QueryClient): Promise<BalanceView> {
  const view = await fetchBalances(true);
  client.setQueryData(keys.balances, view);
  return view;
}

export { useQueryClient };
export type { QueryClient, QueryKey };
