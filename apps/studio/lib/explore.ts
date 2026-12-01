// Explore (C6): the assistants a person can find and use. Studio-made assistants come first (Studio knows who made them
// and how often it has seen them hired), then whatever the registry's search returns. Dependencies are passed in so it is
// tested against fakes.
import type { ExploreCard, ExploreProfile, IdentityResult } from './contracts';
import { meetsTrustRule, trustScore, type TrustView } from './trust';
import { demoCards } from './demo';
import type { HelperCard } from './registry';
import type { Store } from './store';
import { trackFor, type NetworkRecord } from './track';

export interface ExploreDeps {
  registry: { search(query: string, limit?: number): Promise<HelperCard[]>; lookup(entityId: string): HelperCard | undefined };
  store: Pick<Store, 'assistants' | 'accounts' | 'activity' | 'identity' | 'ledger'>;
  /** The last passport check of any agent (C14), when one has been made. */
  checkedPassport?: (entityId: string) => IdentityResult | null;
  /**
   * The Zynd network's own counts for agents it hosts (C19). Agents it does not host are left out of the answer. When it
   * cannot be asked, trust is worked out from what Studio has seen, and says so.
   */
  networkRecords?: (entityIds: string[]) => Promise<Record<string, NetworkRecord>>;
  env?: Record<string, string | undefined>;
  now?: () => number;
}

/** What the registry is asked when the person has not typed anything. */
export const DEFAULT_QUERY = 'assistant';
const ENTITY = /^zns:[A-Za-z0-9]{8,64}$/;
export const isEntityId = (id: string): boolean => ENTITY.test(id);

/** The network's counts for these agents, or none when they cannot be had. Never throws: a missing record is just a smaller score. */
async function recordsFor(deps: ExploreDeps, entityIds: string[]): Promise<Record<string, NetworkRecord>> {
  if (!deps.networkRecords || entityIds.length === 0) return {};
  try {
    return await deps.networkRecords(entityIds.slice(0, 24));
  } catch {
    return {};
  }
}

/** The trust score of one agent from what is really known about it. Null when there is nothing at all. */
export function trustFor(deps: ExploreDeps, entityId: string, network?: NetworkRecord | null): TrustView | null {
  const made = deps.store.assistants.byEntity(entityId);
  const result = (made ? deps.store.identity.last(made.userId, 'agent', made.listingId) : null) ?? deps.checkedPassport?.(entityId) ?? null;
  const identity = result && result.checks.length > 0 ? { passed: result.checks.filter((c) => c.ok).length, total: result.checks.length } : null;
  const ownerVerified = made ? deps.store.identity.overview(made.userId).owner?.status === 'verified' : false;
  const track = trackFor({ network: network ?? null, seen: deps.store.ledger.seen(entityId, made?.userId), disputes: deps.store.ledger.disputes(entityId, made?.userId), now: (deps.now ?? Date.now)() });
  if (!identity && !ownerVerified && !track) return null;
  return trustScore({ identity, ownerVerified, track });
}

/** The same, for one agent, asking the network for its count first. */
export async function trustOf(deps: ExploreDeps, entityId: string): Promise<TrustView | null> {
  const records = await recordsFor(deps, [entityId]);
  return trustFor(deps, entityId, records[entityId] ?? null);
}

function toCard(deps: ExploreDeps, viewerId: string, h: HelperCard, network: NetworkRecord | null): ExploreCard {
  const made = deps.store.assistants.byEntity(h.entityId);
  const maker = made ? (deps.store.accounts.get(made.userId)?.handle ?? null) : null;
  return {
    entityId: h.entityId,
    name: h.name,
    summary: h.what,
    category: h.category,
    priceUsd: h.priceUsd,
    maker,
    studio: made !== null,
    mine: made?.userId === viewerId,
    hires: made ? deps.store.activity.hiresOf(h.entityId) : null,
    trust: trustFor(deps, h.entityId, network),
  };
}

/** Studio-made assistants first (most hired first), then the rest by name. Staged cards go last. */
export async function exploreCards(deps: ExploreDeps, viewerId: string, query?: string): Promise<ExploreCard[]> {
  const q = (query ?? '').trim().slice(0, 100) || DEFAULT_QUERY;
  const found = await deps.registry.search(q, 12);
  const records = await recordsFor(deps, found.map((h) => h.entityId));
  const cards = found.map((h) => toCard(deps, viewerId, h, records[h.entityId] ?? null));
  cards.sort((a, b) => Number(b.studio) - Number(a.studio) || (b.hires ?? 0) - (a.hires ?? 0) || a.name.localeCompare(b.name));
  // Staged cards only show for the default listing or when their name matches the search.
  const staged = demoCards(deps.env).filter((d) => !query?.trim() || d.name.toLowerCase().includes(q.toLowerCase()) || d.summary.toLowerCase().includes(q.toLowerCase()));
  return [...cards, ...staged];
}

/** One assistant's profile, or null when the registry does not know it. */
export async function exploreProfile(deps: ExploreDeps, viewerId: string, entityId: string): Promise<ExploreProfile | null> {
  const staged = demoCards(deps.env).find((d) => d.entityId === entityId);
  const min = deps.store.accounts.get(viewerId)?.minTrust ?? null;
  const rule = (t: TrustView | null) => (meetsTrustRule(t, min) ? null : min);
  if (staged) return { ...staged, purpose: null, helpers: [], belowRule: rule(staged.trust) };
  if (!isEntityId(entityId)) return null;
  let hit = deps.registry.lookup(entityId);
  if (!hit) {
    // Not seen since the server started: one search fills the cache.
    await deps.registry.search(DEFAULT_QUERY, 12).catch(() => []);
    hit = deps.registry.lookup(entityId);
  }
  if (!hit) return null;
  const card = toCard(deps, viewerId, hit, (await recordsFor(deps, [entityId]))[entityId] ?? null);
  const made = deps.store.assistants.byEntity(entityId);
  const helpers = made ? deps.store.activity.helpersOf(made.listingId).map((h) => ({ entityId: h.entityId, name: deps.registry.lookup(h.entityId)?.name ?? null, hires: h.hires })) : [];
  return { ...card, purpose: made ? deps.store.assistants.get(made.listingId) : null, helpers, belowRule: rule(card.trust) };
}
