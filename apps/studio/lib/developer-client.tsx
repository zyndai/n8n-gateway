'use client';

// The developer portal's side of the browser (docs/DEVELOPER_PORTAL_PLAN.md): one fetch helper that turns an error code
// into an error with plain words, a context that says whether this is the preview, and a query hook for each page.
// In preview there is no server to ask, so every read answers with the sample and every write says it is a preview.
import { QueryClientProvider, useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { createContext, useContext, useMemo, useState } from 'react';
import { devMessage } from './copy-dev';
import type { DevAgentView, DevCallView, DevKeyView, DevWalletView, N8nAccessView, UsageView } from './developer-contracts';
import { SAMPLE_AGENTS, SAMPLE_CALLS, SAMPLE_KEYS, SAMPLE_N8N, SAMPLE_WALLET, sampleUsage } from './developer-sample';
import { createQueryClient } from './queries';

export class DevApiError extends Error {
  /** The sentence to show, in plain words. */
  readonly plain: string;
  constructor(
    readonly code: string,
    readonly status: number,
    /** The body the route sent, for the few places that read more than the code (a failed setup's state). */
    readonly body?: Record<string, unknown>,
  ) {
    super(devMessage(code));
    this.plain = devMessage(code);
    this.name = 'DevApiError';
  }
}

/** What to show for anything thrown by a portal call: the plain sentence, never the raw error. */
export function plainError(err: unknown): string {
  return err instanceof DevApiError ? err.plain : devMessage(undefined);
}

export interface DevEnv {
  preview: boolean;
  /** The public address of n8n, for the "Open n8n" button. */
  n8nUrl: string;
  /** The Gateway's public address (docs and each agent's call address). */
  gatewayUrl: string;
}

const EnvContext = createContext<DevEnv>({ preview: false, n8nUrl: '', gatewayUrl: '' });
export const useDevEnv = () => useContext(EnvContext);

/** The portal's own data cache and environment. Kept apart from the guided app's cache: nothing is shared or persisted. */
export function DeveloperProviders({ env, client: given, children }: { env: DevEnv; /** A cache made by the caller (Storybook seeds one); the portal makes its own. */ client?: QueryClient; children: React.ReactNode }) {
  const [own] = useState(() => createQueryClient());
  const client = given ?? own;
  const value = useMemo(() => env, [env.preview, env.n8nUrl, env.gatewayUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <QueryClientProvider client={client}>
      <EnvContext.Provider value={value}>{children}</EnvContext.Provider>
    </QueryClientProvider>
  );
}

/** One call to the portal's API. Throws a DevApiError whose message is already plain words. */
export async function devFetch<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/developer${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new DevApiError('network', 0);
  }
  const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new DevApiError(typeof parsed.error === 'string' ? parsed.error : 'unavailable', res.status, parsed);
  return parsed as T;
}

export const devKeys = {
  n8n: ['dev', 'n8n'] as const,
  keys: ['dev', 'keys'] as const,
  usage: (days: number, listingId: string) => ['dev', 'usage', days, listingId] as const,
  agents: ['dev', 'agents'] as const,
  calls: (direction: string, listingId: string) => ['dev', 'calls', direction, listingId] as const,
  wallet: ['dev', 'wallet'] as const,
};

/** A read: the sample in preview, the route otherwise. */
function useRead<T>(key: QueryKey, path: string, sample: () => T, pick?: (raw: Record<string, unknown>) => T, refetchMs?: number) {
  const { preview } = useDevEnv();
  return useQuery<T, DevApiError>({
    queryKey: [...key, preview],
    queryFn: async () => (preview ? sample() : pick ? pick(await devFetch<Record<string, unknown>>('GET', path)) : await devFetch<T>('GET', path)),
    ...(refetchMs ? { refetchInterval: refetchMs } : {}),
    retry: (count, err) => count < 1 && !(err instanceof DevApiError && err.status > 0 && err.status < 500),
  });
}

export const useN8nAccess = () => useRead<N8nAccessView>(devKeys.n8n, '/n8n', () => SAMPLE_N8N);
export const useKeys = () => useRead<DevKeyView[]>(devKeys.keys, '/keys', () => SAMPLE_KEYS, (r) => r.keys as DevKeyView[]);
export const useAgents = () => useRead<DevAgentView[]>(devKeys.agents, '/agents', () => SAMPLE_AGENTS, (r) => r.agents as DevAgentView[]);
export const useWallet = () => useRead<DevWalletView>(devKeys.wallet, '/wallet', () => SAMPLE_WALLET);
export const useUsage = (days: 7 | 30 | 90, listingId = '') => useRead<UsageView>(devKeys.usage(days, listingId), `/usage?days=${days}${listingId ? `&listingId=${encodeURIComponent(listingId)}` : ''}`, () => sampleUsage(days));
export function useCalls(direction: '' | 'INBOUND' | 'OUTBOUND', listingId = '') {
  const qs = new URLSearchParams({ limit: '50' });
  if (direction) qs.set('direction', direction);
  if (listingId) qs.set('listingId', listingId);
  return useRead<DevCallView[]>(
    devKeys.calls(direction, listingId),
    `/calls?${qs}`,
    () => SAMPLE_CALLS.filter((c) => (!direction || c.direction === direction) && (!listingId || c.listingId === listingId)),
    (r) => r.calls as DevCallView[],
  );
}

/**
 * A write. In preview it never leaves the browser: it throws the "preview" error, which reads as "not available in the
 * preview". `invalidate` lists the caches to read again once it worked.
 */
export function useDevAction<TBody = unknown, TOut = unknown>(method: 'POST' | 'PATCH' | 'DELETE', path: (body: TBody) => string, invalidate: QueryKey[] = []) {
  const { preview } = useDevEnv();
  const client = useQueryClient();
  return useMutation<TOut, DevApiError, TBody>({
    mutationFn: async (body) => {
      if (preview) throw new DevApiError('preview', 403);
      return devFetch<TOut>(method, path(body), method === 'DELETE' ? undefined : (body ?? {}));
    },
    onSuccess: () => {
      for (const key of invalidate) void client.invalidateQueries({ queryKey: key });
    },
  });
}
