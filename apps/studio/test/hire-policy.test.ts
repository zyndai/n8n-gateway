import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authenticHirePolicyRequest, decideHire, hirePolicyInput } from '../lib/hire-policy';
import { createStore, type Store } from '../lib/store';
import type { IdentityResult } from '../lib/contracts';

const input = { developerId: 'zns:dev:sam', entityId: 'zns:aaaa111122223333' };
const secret = 'studio-service-token-test-only-12345';
let store: Store | undefined;
afterEach(() => store?.close());

function setup() {
  const db = (store = createStore(':memory:'));
  db.accounts.ensure('sam');
  db.accounts.adoptExisting('sam', { developerId: input.developerId, handle: 'sam', displayName: 'Sam' });
  db.accounts.done('sam');
  const deps = {
    store: db,
    registry: { search: async () => [], lookup: () => undefined },
    checkedPassport: () => ({ status: 'verified', checks: [{ ok: true }] }) as IdentityResult,
  };
  const evidence = vi.fn(async () => ({ deps, network: { calls: 50, completed: 50, failed: 0, timedOut: 0, since: '2023-01-01T00:00:00Z' } }));
  return { db, evidence };
}

describe('Studio hire policy', () => {
  it('expects a scoped bearer credential and valid network IDs', () => {
    const token = createHmac('sha256', secret).update('zynd-studio-hire-policy-v1').digest('hex');
    expect(authenticHirePolicyRequest(`Bearer ${token}`, secret)).toBe(true);
    expect(authenticHirePolicyRequest(`Bearer ${secret}`, secret)).toBe(false);
    expect(authenticHirePolicyRequest(null, secret)).toBe(false);
    expect(hirePolicyInput(input)).toEqual(input);
    expect(hirePolicyInput({ ...input, entityId: 'https://example.com' })).toBeNull();
  });

  it('uses the live account rule and Studio ledger, and skips evidence when the rule is off', async () => {
    const { db, evidence } = setup();
    expect(await decideHire(db.accounts, input, evidence)).toBe('allowed');
    expect(evidence).not.toHaveBeenCalled();
    db.accounts.setMinTrust('sam', 80);
    expect(await decideHire(db.accounts, input, evidence)).toBe('allowed');
    db.ledger.report(input.entityId, 'another-person', '123');
    expect(await decideHire(db.accounts, input, evidence)).toBe('below_trust');
  });

  it('cannot authorize the wrong account or grant permission when required evidence fails', async () => {
    const { db, evidence } = setup();
    expect(await decideHire(db.accounts, { ...input, developerId: 'zns:dev:other' }, evidence)).toBe('trust_unavailable');
    expect(evidence).not.toHaveBeenCalled();
    db.accounts.setMinTrust('sam', 70);
    evidence.mockRejectedValueOnce(new Error('network unavailable'));
    await expect(decideHire(db.accounts, input, evidence)).rejects.toThrow('network unavailable');
  });
});
