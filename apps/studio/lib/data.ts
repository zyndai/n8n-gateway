import 'server-only';
import { cache } from 'react';
import { isPreview, studioEnv } from './env';
import { toBalanceView, unavailableBalanceView } from './balances';
import type { BalanceView } from './contracts';
import { createGatewayClient, type ListingView, type WalletView } from './gateway/client';
import { sumUsd } from './format';
import { SwrCache } from './swr';
import { SAMPLE_ACTIVITY, SAMPLE_AGENTS, SAMPLE_CHAT } from './sample';
import type { StudioSession } from './session-cookie';
import { STUDIO_TAG, agentStatus } from './status';
import type { ActivityItem, Agent, ChatTurn } from './types';

const gatewayFor = (s: StudioSession) => {
  const env = studioEnv();
  return createGatewayClient({ baseUrl: env.gatewayUrl, sessionSecret: env.sessionJwtSecret, serviceToken: env.serviceToken }).as(s.did);
};

/** A Gateway listing as the UI shows an agent. Credit and earnings are filled in by the caller when known. */
export function toAgent(l: ListingView, wallet?: WalletView, earnings?: Map<string, string>): Agent {
  const w = wallet?.listings.find((x) => x.listingId === l.id);
  return {
    id: l.id,
    name: l.name,
    summary: l.summary,
    status: agentStatus(l.status),
    creditUsd: w ? w.balanceUsd : null,
    earnedUsd: earnings?.get(l.id) ?? '0',
    priceUsd: l.priceUsd,
    helpers: [],
    hasWorkflow: Boolean(l.workflowId),
    entityId: l.entityId,
    createdAt: l.createdAt,
  };
}

export const isStudioListing = (l: ListingView) => l.tags.includes(STUDIO_TAG);

/**
 * The agent list is read from the Gateway, the wallet and the analytics: three network calls, and every page needs it.
 * It is kept for 15 seconds per person; after that the old copy is still answered at once (for up to 10 minutes) while
 * one quiet re-read replaces it, so a refresh does not wait for the slow chain and analytics reads. Anything that
 * changes an agent calls `forgetAgents`, so the person never waits to see their own change.
 */
const AGENTS_TTL_MS = 15_000;
const AGENTS_STALE_MAX_MS = 10 * 60_000;
const remembered = new SwrCache<Agent[]>({ ttlMs: AGENTS_TTL_MS, staleMaxMs: AGENTS_STALE_MAX_MS });

/** Drops what is remembered for a person: call it after anything that changes their agents. */
export function forgetAgents(did: string): void {
  remembered.forget(did);
  balancesSeen.delete(did);
}

/** The person's agents: Gateway listings tagged `zynd-studio`, with their credit from the wallet read. */
export const listAgents = cache(async (s: StudioSession): Promise<Agent[]> => {
  if (isPreview()) return SAMPLE_AGENTS;
  return remembered.get(s.did, () => readAgents(s));
});

async function readAgents(s: StudioSession): Promise<Agent[]> {
  const api = gatewayFor(s);
  const listings = (await api.listListings()).filter(isStudioListing);
  if (listings.length === 0) return [];
  // The chain can be slow or down: agents still show, with credit (or earnings) unknown.
  const [wallet, totals] = await Promise.all([api.wallet().catch(() => undefined), api.analytics({ days: 365 }).catch(() => undefined)]);
  const earnings = totals ? new Map(totals.filter((t) => t.listingId).map((t) => [t.listingId as string, t.revenueUsd])) : undefined;
  return listings.map((l) => toAgent(l, wallet, earnings)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAgent(s: StudioSession, id: string): Promise<Agent | null> {
  return (await listAgents(s)).find((a) => a.id === id) ?? null;
}

/**
 * The owner's balance and each assistant's own, in dollars (R5). Kept for 15 seconds per person like the agent list,
 * and `fresh` reads the chain again. When the wallet cannot be read, every value says "couldn't load": never $0.00.
 */
const BALANCES_TTL_MS = 15_000;
const balancesSeen = new Map<string, { at: number; view: BalanceView }>();

export async function readBalances(s: StudioSession, opts: { fresh?: boolean } = {}): Promise<BalanceView> {
  const ids = (await listAgents(s).catch(() => [])).map((a) => a.id);
  if (isPreview()) return toBalanceView({ payer: '', payerBalanceUsd: '12.5', listings: SAMPLE_AGENTS.map((a) => ({ listingId: a.id, name: a.name, address: '', balanceUsd: a.creditUsd })) }, ids);
  const hit = balancesSeen.get(s.did);
  if (!opts.fresh && hit && Date.now() - hit.at < BALANCES_TTL_MS) return hit.view;
  let view: BalanceView;
  try {
    view = toBalanceView(await gatewayFor(s).wallet(), ids);
  } catch {
    return unavailableBalanceView(ids);
  }
  balancesSeen.set(s.did, { at: Date.now(), view });
  return view;
}

/** Total credit across the person's agents, or null when it could not be read. */
export const totalCredit = cache(async (s: StudioSession): Promise<string | null> => {
  if (isPreview()) return sumUsd(SAMPLE_AGENTS.map((a) => a.creditUsd));
  try {
    return sumUsd((await listAgents(s)).map((a) => a.creditUsd));
  } catch {
    return null;
  }
});

export const sampleChat = (): ChatTurn[] => SAMPLE_CHAT;
export const sampleActivity = (): ActivityItem[] => SAMPLE_ACTIVITY;
