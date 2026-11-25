// Passports (docs/studio/DESIGN.md §5, PRD R3): ask the Gateway to check an identity for real, keep the last answer,
// and note it in the person's activity. The Gateway does the cryptography; this only carries the result and never
// decides "verified" itself.
import type { IdentityOverview, IdentityResult } from './contracts';
import type { DeveloperApi } from './gateway/client';
import type { Store } from './store';

export interface IdentityDeps {
  store: Store;
  gateway: Pick<DeveloperApi, 'verifyOwner' | 'verifyAgent'>;
}

/** Checks the person's own identity. An outage is stored as "unavailable", which is not a failure. */
export async function verifyOwner(deps: IdentityDeps, userId: string): Promise<IdentityResult> {
  const result = await deps.gateway.verifyOwner();
  deps.store.identity.save(userId, result);
  deps.store.activity.add(userId, 'owner_verify', null, { status: result.status, ...(result.reason ? { reason: result.reason } : {}) });
  return result;
}

/**
 * Checks one assistant. The caller has already confirmed the person owns it (and the Gateway checks again). A draft
 * answers `failed` with reason `not_published`: that is the answer, not an error.
 */
export async function verifyAgent(deps: IdentityDeps, userId: string, listingId: string): Promise<IdentityResult> {
  const result = await deps.gateway.verifyAgent(listingId);
  deps.store.identity.save(userId, result);
  deps.store.activity.add(userId, 'agent_verify', listingId, { status: result.status, ...(result.reason ? { reason: result.reason } : {}) });
  return result;
}

/** The last results, for the screens that show a passport without checking again. */
export function lastResults(deps: Pick<IdentityDeps, 'store'>, userId: string): IdentityOverview {
  return deps.store.identity.overview(userId);
}
