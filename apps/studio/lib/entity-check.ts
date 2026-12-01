// Checking another agent's passport (C14): Studio fetches its public card, the Gateway checks it against the registry, and
// the answer is kept for 10 minutes. "Couldn't check" is never "failed": an outage says so.
import type { IdentityResult } from './contracts';

export const ENTITY_CHECK_TTL_MS = 10 * 60_000;
const MAX_ENTRIES = 500;

export interface EntityCheckDeps {
  registry: { cardJson(entityId: string): Promise<Record<string, unknown> | null> };
  now?: () => number;
}

/** The Gateway, as the signed-in person: the check is made (and rate limited) as them. */
export interface EntityVerifier {
  verifyEntity(entityId: string, card: Record<string, unknown>): Promise<IdentityResult>;
}

export class EntityChecker {
  private readonly cache = new Map<string, { at: number; result: IdentityResult }>();
  private readonly inFlight = new Map<string, Promise<IdentityResult | null>>();

  constructor(private readonly deps: EntityCheckDeps) {}

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  /** The last answer for this agent, if it is still fresh. Never asks anyone. */
  cached(entityId: string): IdentityResult | null {
    const hit = this.cache.get(entityId);
    return hit && this.now() - hit.at < ENTITY_CHECK_TTL_MS ? hit.result : null;
  }

  /**
   * Checks an agent, or returns the answer from the last 10 minutes. Null when its card could not be read or the Gateway
   * could not be reached: that is "couldn't check", and it is not remembered, so the next ask tries again.
   */
  async check(entityId: string, gateway: EntityVerifier): Promise<IdentityResult | null> {
    const fresh = this.cached(entityId);
    if (fresh) return fresh;
    const running = this.inFlight.get(entityId);
    if (running) return running;
    const p = this.run(entityId, gateway).finally(() => this.inFlight.delete(entityId));
    this.inFlight.set(entityId, p);
    return p;
  }

  private async run(entityId: string, gateway: EntityVerifier): Promise<IdentityResult | null> {
    try {
      const card = await this.deps.registry.cardJson(entityId);
      if (!card) return null;
      const result = await gateway.verifyEntity(entityId, card);
      // An outage is not an answer: do not keep it.
      if (result.status !== 'unavailable') {
        if (this.cache.size >= MAX_ENTRIES) this.cache.delete(this.cache.keys().next().value as string);
        this.cache.set(entityId, { at: this.now(), result });
      }
      return result;
    } catch {
      return null;
    }
  }
}
