// P0 fixtures: one IdentityResult of each kind (DESIGN §5). Used by passport stories and tests until P4 is real.
import type { IdentityResult } from '@/lib/contracts';

const at = '2026-11-26T14:02:00.000Z';

export const ownerVerified: IdentityResult = {
  subject: { type: 'owner', id: 'zns:dev:0f3c9a1e2b4d5f60718293a4b5c6d7e8', handle: 'maya-rao-x7k2', keyFingerprint: 'q8Zt1a…Yh2kLm' },
  status: 'verified',
  checks: [
    { name: 'registry_key_binds_id', ok: true },
    { name: 'handle_resolves', ok: true },
    { name: 'stored_key_matches', ok: true },
    { name: 'live_signature', ok: true },
  ],
  checkedAt: at,
};

export const ownerUnavailable: IdentityResult = {
  subject: { type: 'owner', id: 'zns:dev:0f3c9a1e2b4d5f60718293a4b5c6d7e8', handle: 'maya-rao-x7k2' },
  status: 'unavailable',
  reason: 'registry_unavailable',
  checks: [],
  checkedAt: at,
};

export const agentDraft: IdentityResult = {
  subject: { type: 'agent', id: '6b1f2c7e-9d3a-4e51-8a2b-0c4d5e6f7a8b', draftId: '6b1f2c7e-9d3a-4e51-8a2b-0c4d5e6f7a8b' },
  status: 'failed',
  reason: 'not_published',
  checks: [],
  checkedAt: at,
};

export const agentVerified: IdentityResult = {
  subject: { type: 'agent', id: '6b1f2c7e-9d3a-4e51-8a2b-0c4d5e6f7a8b', networkId: 'zns:5a8e0c2f4b6d8e1f3a5c7e9b1d3f5a7c', keyFingerprint: 'Mn4pQe…r7XwVb' },
  status: 'verified',
  checks: [
    { name: 'registry_entity_key', ok: true },
    { name: 'id_derives_from_key', ok: true },
    { name: 'card_signature', ok: true },
    { name: 'owner_signed_agent', ok: true },
    { name: 'registry_owner', ok: true },
  ],
  checkedAt: at,
};

export const agentFailed: IdentityResult = {
  ...agentVerified,
  status: 'failed',
  reason: 'card_signature_invalid',
  checks: agentVerified.checks.map((c) => (c.name === 'card_signature' ? { ...c, ok: false } : c)),
};
