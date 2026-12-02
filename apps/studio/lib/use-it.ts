// Use it (C7): makes the person's own assistant from another assistant they found in Explore. Once per key, so a double
// click never makes two. The key is kept in the same table that keeps message keys: its `listing_id` holds the network ID
// of the assistant being used and its `run_id` holds the new assistant's id.
import { AgentError, type AgentService } from './agents/service';
import type { HelperCard } from './registry';
import type { Store } from './store';
import { meetsTrustRule, type TrustView } from './trust';

export interface UseItDeps {
  store: Pick<Store, 'runRequests' | 'activity' | 'accounts'>;
  /** Trust of an assistant, for the person's rule ("only trust 70 or more"). */
  trust?: (entityId: string) => TrustView | null | Promise<TrustView | null>;
  agents: Pick<AgentService, 'createFromHelper'>;
  registry: {
    lookup(entityId: string): HelperCard | undefined;
    search(query: string, limit?: number): Promise<HelperCard[]>;
    /** Explore lists agents the search never returns: their card is found through their registry entry. */
    entities?(): Promise<{ entityId: string; name: string; summary: string; entityUrl: string | null }[]>;
    cardFromHit?(h: { entityId: string; name: string; what: string; url: string }): Promise<HelperCard | null>;
  };
}

const KEY = /^[A-Za-z0-9_-]{8,100}$/;
const inFlight = new Map<string, Promise<{ assistantId: string; name: string; reused: boolean }>>();

export function adoptHelper(deps: UseItDeps, userId: string, entityId: string, key: string | null | undefined): Promise<{ assistantId: string; name: string; reused: boolean }> {
  if (!key || !KEY.test(key)) return Promise.reject(new AgentError('bad-input', 'This needs its own key'));
  const flight = `${userId}|use-${key}`;
  const running = inFlight.get(flight);
  if (running) return running.then((r) => ({ ...r, reused: true }));
  const p = run(deps, userId, entityId, `use-${key}`).finally(() => inFlight.delete(flight));
  inFlight.set(flight, p);
  return p;
}

async function run(deps: UseItDeps, userId: string, entityId: string, key: string): Promise<{ assistantId: string; name: string; reused: boolean }> {
  const { store, agents, registry } = deps;
  // The person's own rule comes first: refused before anything is made or paid.
  const rule = store.accounts.get(userId)?.minTrust ?? null;
  if (!meetsTrustRule((await deps.trust?.(entityId)) ?? null, rule)) throw new AgentError('below-trust', 'Below the trust the person asked for');
  const claim = store.runRequests.begin(userId, key, entityId);
  if (claim.state === 'existing') {
    if (claim.listingId !== entityId) throw new AgentError('bad-input', 'That key was used for another assistant');
    return { assistantId: claim.runId, name: registry.lookup(entityId)?.name ?? '', reused: true };
  }
  if (claim.state === 'pending') throw new AgentError('busy', 'This is already being set up');
  try {
    let card = registry.lookup(entityId);
    if (!card) {
      await registry.search('assistant', 12).catch(() => []);
      card = registry.lookup(entityId);
    }
    if (!card && registry.entities && registry.cardFromHit) {
      const listed = (await registry.entities().catch(() => [])).find((e) => e.entityId === entityId);
      if (listed?.entityUrl) card = (await registry.cardFromHit({ entityId, name: listed.name, what: listed.summary, url: listed.entityUrl }).catch(() => null)) ?? undefined;
    }
    if (!card) throw new AgentError('not-found', 'No such assistant');
    const made = await agents.createFromHelper(card);
    store.runRequests.complete(userId, key, made.id);
    store.activity.add(userId, 'assistant_created', made.id, { via: 'use-it' });
    return { assistantId: made.id, name: made.name, reused: false };
  } catch (err) {
    store.runRequests.abandon(userId, key);
    throw err;
  }
}
