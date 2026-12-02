// Explore (C6): the assistants and services a person can find. It never shows the person's own. It reads three places:
//   1. the Gateway's directory: agents other people registered through it (price and maker included);
//   2. the Zynd registry's full list: every agent and service on the network, online or not;
//   3. the hard-coded example listings (demo.ts), always labelled Demo data.
// Studio-made assistants come first (Studio knows who made them and how often it has seen them hired). Dependencies are
// passed in so it is tested against fakes.
import type { ExploreCard, ExploreKind, ExploreProfile, ExploreResult, IdentityResult } from './contracts';
import { meetsTrustRule, trustScore, type TrustView } from './trust';
import { allDemoCards } from './demo';
import type { DirectoryAgent } from './gateway/client';
import { EXPLORE_MAX, EXPLORE_PAGE } from './explore-view';
import type { HelperCard, RegistryEntity } from './registry';
import type { Store } from './store';
import { trackFor, type NetworkRecord } from './track';

export interface ExploreDeps {
  registry: {
    search(query: string, limit?: number): Promise<HelperCard[]>;
    lookup(entityId: string): HelperCard | undefined;
    /** Everything on the registry, agents and services. Absent in tests that do not need it. */
    entities?(): Promise<RegistryEntity[]>;
    /** The price card of an agent found by its address, or null when it cannot be read. */
    cardFromHit?(h: { entityId: string; name: string; what: string; url: string }): Promise<HelperCard | null>;
  };
  /** Agents other people registered through the Gateway (never the signed-in developer's own). */
  directory?: () => Promise<DirectoryAgent[]>;
  /** The signed-in person's developer id, so their own registry entries are left out. */
  viewerDeveloperId?: string;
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

/** What the registry is asked when a profile's assistant is not on the list. */
export const DEFAULT_QUERY = 'assistant';
const ENTITY = /^zns:[A-Za-z0-9]{8,64}$/;
const SERVICE = /^zns:svc:[A-Za-z0-9]{8,64}$/;
/** An assistant's network id. A service's id is {@link isServiceId}. */
export const isEntityId = (id: string): boolean => ENTITY.test(id);
export const isServiceId = (id: string): boolean => SERVICE.test(id);
export { EXPLORE_MAX, EXPLORE_PAGE };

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

/** One thing Explore can show, before it is drawn as a card. */
interface Entry {
  entityId: string;
  kind: ExploreKind;
  name: string;
  summary: string;
  category: string;
  tags: string[];
  /** Null when the price is only on its own card. */
  priceUsd: string | null;
  online: boolean;
  maker: string | null;
  /** Where its public card lives (never sent to the browser). */
  entityUrl: string | null;
  from: 'gateway' | 'registry';
  mine: boolean;
}

/** The Gateway's agents and the registry's list, merged by id, with the person's own marked. Never throws: a source that fails is just empty. */
async function catalog(deps: ExploreDeps, viewerId: string): Promise<Entry[]> {
  const [dir, reg] = await Promise.all([
    deps.directory ? deps.directory().catch((): DirectoryAgent[] => []) : Promise.resolve([] as DirectoryAgent[]),
    deps.registry.entities ? deps.registry.entities().catch((): RegistryEntity[] => []) : Promise.resolve([] as RegistryEntity[]),
  ]);
  const registered = new Map(reg.map((r) => [r.entityId, r]));
  const out = new Map<string, Entry>();
  const isMine = (entityId: string, developerId: string | null) => deps.store.assistants.byEntity(entityId)?.userId === viewerId || (developerId !== null && developerId === deps.viewerDeveloperId);
  for (const d of dir) {
    const r = registered.get(d.entityId);
    out.set(d.entityId, {
      entityId: d.entityId,
      kind: 'agent',
      name: d.name,
      summary: d.summary,
      category: d.category,
      tags: d.tags,
      priceUsd: d.priceUsd,
      // The registry's heartbeat is the better witness when it has one.
      online: r ? r.online : d.online,
      maker: d.maker.handle,
      entityUrl: d.entityUrl,
      from: 'gateway',
      mine: isMine(d.entityId, null),
    });
  }
  for (const r of reg) {
    if (out.has(r.entityId)) continue;
    out.set(r.entityId, {
      entityId: r.entityId,
      kind: r.kind,
      name: r.name,
      summary: r.summary,
      category: r.category,
      tags: r.tags,
      priceUsd: null,
      online: r.online,
      maker: r.handle,
      entityUrl: r.entityUrl,
      from: 'registry',
      mine: isMine(r.entityId, r.developerId),
    });
  }
  return [...out.values()];
}

function cardOf(deps: ExploreDeps, viewerId: string, e: Entry, network: NetworkRecord | null): ExploreCard {
  const made = deps.store.assistants.byEntity(e.entityId);
  const madeBy = made ? (deps.store.accounts.get(made.userId)?.handle ?? null) : null;
  return {
    entityId: e.entityId,
    name: e.name,
    summary: e.summary,
    category: e.category,
    priceUsd: e.priceUsd,
    maker: madeBy ?? e.maker,
    studio: made !== null,
    mine: e.mine || made?.userId === viewerId,
    hires: made ? deps.store.activity.hiresOf(e.entityId) : null,
    trust: e.kind === 'agent' ? trustFor(deps, e.entityId, network) : null,
    kind: e.kind,
    online: e.online,
    // The list never reads a card per row. The Gateway's own agents are known to publish one; anything else is checked on its page.
    usable: e.kind === 'agent' && e.online && e.from === 'gateway' && !e.mine,
  };
}

/**
 * The order of one kind: the Gateway's online agents (Studio-made, then most hired), the examples, the registry's online
 * ones, then everything offline. Within a group by name, so the page does not shuffle between reads.
 */
function ordered(deps: ExploreDeps, entries: Entry[], examples: ExploreCard[]): ({ entry: Entry } | { card: ExploreCard })[] {
  const byName = (a: Entry, b: Entry) => a.name.localeCompare(b.name);
  const studioFirst = (a: Entry, b: Entry) => {
    const ma = deps.store.assistants.byEntity(a.entityId) !== null;
    const mb = deps.store.assistants.byEntity(b.entityId) !== null;
    return Number(mb) - Number(ma) || deps.store.activity.hiresOf(b.entityId) - deps.store.activity.hiresOf(a.entityId) || byName(a, b);
  };
  const group = (from: Entry['from'], online: boolean) => entries.filter((e) => e.from === from && e.online === online).sort(studioFirst);
  const wrap = (es: Entry[]) => es.map((entry) => ({ entry }));
  return [...wrap(group('gateway', true)), ...examples.map((card) => ({ card })), ...wrap(group('registry', true)), ...wrap(group('gateway', false)), ...wrap(group('registry', false))];
}

const words = (text: string | undefined): string[] => (text ?? '').trim().slice(0, 100).toLowerCase().split(/\s+/).filter(Boolean);
const matchAll = (ws: string[], hay: string): boolean => ws.every((w) => hay.toLowerCase().includes(w));

/**
 * One page of Explore: the cards of one kind (assistants by default) that match the words, never the person's own,
 * with how many match in all and for each kind (the tab counts).
 */
export async function exploreCards(deps: ExploreDeps, viewerId: string, opts: { query?: string; kind?: ExploreKind; limit?: number } = {}): Promise<ExploreResult> {
  const ws = words(opts.query);
  const kind: ExploreKind = opts.kind === 'service' ? 'service' : 'agent';
  // A missing, zero, negative or garbled size means the usual page; a huge one is capped.
  const asked = Math.floor(opts.limit ?? 0);
  const limit = Math.min(asked >= 1 ? asked : EXPLORE_PAGE, EXPLORE_MAX);
  const entries = (await catalog(deps, viewerId)).filter((e) => !e.mine && matchAll(ws, `${e.name} ${e.summary} ${e.category} ${e.tags.join(' ')}`));
  const examples = allDemoCards(deps.env).filter((c) => matchAll(ws, `${c.name} ${c.summary} ${c.category}`));
  const of = (k: ExploreKind) => ({ entries: entries.filter((e) => e.kind === k), examples: examples.filter((c) => (c.kind ?? 'agent') === k) });
  const count = (k: ExploreKind) => of(k).entries.length + of(k).examples.length;

  const list = ordered(deps, of(kind).entries, of(kind).examples);
  const page = list.slice(0, limit);
  // The network's counts are read once, for the Gateway's agents on this page.
  const hosted = page.flatMap((i) => ('entry' in i && i.entry.from === 'gateway' && i.entry.kind === 'agent' ? [i.entry.entityId] : []));
  const records = await recordsFor(deps, hosted);
  return {
    cards: page.map((i) => ('card' in i ? i.card : cardOf(deps, viewerId, i.entry, records[i.entry.entityId] ?? null))),
    total: list.length,
    counts: { agent: count('agent'), service: count('service') },
  };
}

/** One assistant's or service's profile, or null when nothing on the network or in the examples has that id. */
export async function exploreProfile(deps: ExploreDeps, viewerId: string, entityId: string): Promise<ExploreProfile | null> {
  const example = allDemoCards(deps.env).find((d) => d.entityId === entityId);
  const min = deps.store.accounts.get(viewerId)?.minTrust ?? null;
  const rule = (t: TrustView | null) => (meetsTrustRule(t, min) ? null : min);
  if (example) return { ...example, purpose: null, helpers: [], belowRule: rule(example.trust) };
  if (!isEntityId(entityId) && !isServiceId(entityId)) return null;

  let entry = (await catalog(deps, viewerId)).find((e) => e.entityId === entityId);
  let card: HelperCard | null = deps.registry.lookup(entityId) ?? null;
  if (!entry && isEntityId(entityId)) {
    // Not on the lists (nothing has read them yet, or it is brand new): one search fills the cache.
    card ??= (await deps.registry.search(DEFAULT_QUERY, 12).catch(() => [])).find((h) => h.entityId === entityId) ?? deps.registry.lookup(entityId) ?? null;
    if (card) entry = { entityId, kind: 'agent', name: card.name, summary: card.what, category: card.category, tags: [], priceUsd: card.priceUsd, online: true, maker: null, entityUrl: null, from: 'registry', mine: deps.store.assistants.byEntity(entityId)?.userId === viewerId };
  }
  if (!entry) return null;

  // Whether Studio can set it up: its card must be readable, and that card is also where the price is.
  if (entry.kind === 'agent' && entry.online && !entry.mine) {
    card ??= entry.entityUrl && deps.registry.cardFromHit ? await deps.registry.cardFromHit({ entityId, name: entry.name, what: entry.summary, url: entry.entityUrl }).catch(() => null) : null;
    if (card) entry = { ...entry, priceUsd: card.priceUsd };
  }
  const base = cardOf(deps, viewerId, entry, (await recordsFor(deps, entry.from === 'gateway' ? [entityId] : []))[entityId] ?? null);
  const usable = entry.kind === 'agent' && entry.online && !entry.mine && card !== null;
  const made = deps.store.assistants.byEntity(entityId);
  const helpers = made ? deps.store.activity.helpersOf(made.listingId).map((h) => ({ entityId: h.entityId, name: deps.registry.lookup(h.entityId)?.name ?? null, hires: h.hires })) : [];
  return { ...base, usable, purpose: made ? deps.store.assistants.get(made.listingId) : null, helpers, belowRule: rule(base.trust) };
}
