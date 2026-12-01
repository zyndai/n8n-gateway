import { createHmac, timingSafeEqual } from 'node:crypto';
import { isEntityId, trustFor, type ExploreDeps } from './explore';
import type { NetworkRecord } from './track';
import { meetsTrustRule } from './trust';

export function authenticHirePolicyRequest(header: string | null, secret: string | undefined): boolean {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(header ?? '')?.[1];
  if (!token || !secret || secret.length < 32) return false;
  const expected = createHmac('sha256', secret).update('zynd-studio-hire-policy-v1').digest();
  return timingSafeEqual(Buffer.from(token, 'hex'), expected);
}

export function hirePolicyInput(raw: unknown): { developerId: string; entityId: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const { developerId, entityId } = raw as Record<string, unknown>;
  if (typeof developerId !== 'string' || !/^zns:dev:[\w-]{1,100}$/.test(developerId)) return null;
  if (typeof entityId !== 'string' || !isEntityId(entityId)) return null;
  return { developerId, entityId };
}

/** Uses the current account rule and the same scoring calculation as Explore. A failed read leaves the verdict unknown. */
export async function decideHire(
  accounts: ExploreDeps['store']['accounts'],
  input: NonNullable<ReturnType<typeof hirePolicyInput>>,
  evidence: () => Promise<{ deps: ExploreDeps; network: NetworkRecord | null }>,
): Promise<'allowed' | 'below_trust' | 'trust_unavailable'> {
  const account = accounts.byDeveloper(input.developerId);
  if (!account) return 'trust_unavailable';
  if (!account.minTrust) return 'allowed';
  const { deps, network } = await evidence();
  const current = accounts.byDeveloper(input.developerId);
  if (!current || current.userId !== account.userId) return 'trust_unavailable';
  return meetsTrustRule(trustFor(deps, input.entityId, network), current.minTrust) ? 'allowed' : 'below_trust';
}
