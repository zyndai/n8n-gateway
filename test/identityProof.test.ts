// Studio passports (docs/studio/DESIGN.md §5): the owner and agent checks, against the fake registry and the real
// card, identity and listing services. Every failing case flips exactly one fact and expects the matching reason.
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AgentCardService, signAgentCard } from '../src/services/AgentCard.js';
import { IdentityProof } from '../src/services/IdentityProof.js';
import { developerIdFor, entityIdFor, keypairFromSeed, publicKeyString, verifyDerivationProof } from '../src/services/IdentityService.js';
import { RateLimiter } from '../src/services/RateLimiter.js';
import { encryptSecret } from '../src/services/keyVault.js';
import { DEV, devSeed, makeGateway, masterKey, type Gateway } from './helpers/harness.js';
import { TEST_SECRET, inMinutes, mintToken } from './helpers/jwt.js';
import { MemoryDevelopers } from './helpers/memoryDevelopers.js';

const vectors = JSON.parse(readFileSync(new URL('./fixtures/sdk-vectors.json', import.meta.url), 'utf8')) as {
  devPublic: string;
  cases: { index: number; agentPublic: string; proof: { developer_public_key: string; entity_index: number; developer_signature: string } }[];
};

let gw: Gateway;
afterEach(async () => {
  await gw?.close();
});

describe('verifyDerivationProof (port of agent-dns VerifyDerivationProof)', () => {
  for (const c of vectors.cases) {
    it(`accepts the SDK proof at index ${c.index}`, () => {
      expect(verifyDerivationProof(c.proof, c.agentPublic)).toBe(true);
    });
  }
  const c = vectors.cases[1]!;
  it('rejects a different agent key, a changed index, a changed signature and a changed developer key', () => {
    expect(verifyDerivationProof(c.proof, vectors.cases[0]!.agentPublic)).toBe(false);
    expect(verifyDerivationProof({ ...c.proof, entity_index: c.proof.entity_index + 1 }, c.agentPublic)).toBe(false);
    const sig = Buffer.from(c.proof.developer_signature.slice(8), 'base64');
    sig[0] = (sig[0] ?? 0) ^ 1;
    expect(verifyDerivationProof({ ...c.proof, developer_signature: `ed25519:${sig.toString('base64')}` }, c.agentPublic)).toBe(false);
    expect(verifyDerivationProof({ ...c.proof, developer_public_key: vectors.cases[0]!.agentPublic }, c.agentPublic)).toBe(false);
  });
  it('is false (never throws) for junk', () => {
    expect(verifyDerivationProof({ developer_public_key: 'x', entity_index: -1, developer_signature: 'nope' }, '!!')).toBe(false);
    expect(verifyDerivationProof({ ...c.proof, entity_index: 2 ** 32 }, c.agentPublic)).toBe(false);
  });
});

describe('developerIdFor', () => {
  it('derives zns:dev:<hex> from the key, as the registry does', () => {
    expect(developerIdFor(keypairFromSeed(devSeed).publicKey)).toMatch(/^zns:dev:[0-9a-f]{32}$/);
  });
});

/** An owner whose id really follows from its key, registered in the fake registry with a claimed handle. */
async function ownerSetup(g: Gateway) {
  const kp = keypairFromSeed(devSeed);
  const id = developerIdFor(kp.publicKey);
  const pub = publicKeyString(kp.publicKey);
  g.dns.developers.set(id, pub);
  g.dns.handles.set('maya-rao-x7k2', { developer_id: id, verified: false });
  g.store.keys.set(id, { privateKeyEnc: encryptSecret(Buffer.from(devSeed).toString('base64'), masterKey), publicKey: pub });
  const developers = new MemoryDevelopers();
  developers.byUser.set('u1', { userId: 'u1', developerId: id, name: 'Maya Rao', username: 'maya-rao-x7k2', publicKey: pub, privateKeyEnc: 'x' });
  const proof = new IdentityProof({ registry: g.agentDns, developers, identity: g.identity, store: g.store, cards: g.cards });
  return { id, pub, developers, proof };
}

describe('IdentityProof.verifyOwner', () => {
  it('passes when the registry key, handle, held key and a live signature all agree', async () => {
    gw = await makeGateway();
    const { id, proof } = await ownerSetup(gw);
    const r = await proof.verifyOwner(id);
    expect(r.status).toBe('verified');
    expect(r.reason).toBeUndefined();
    expect(r.checks).toEqual([
      { name: 'registry_key_binds_id', ok: true },
      { name: 'handle_resolves', ok: true },
      { name: 'stored_key_matches', ok: true },
      { name: 'live_signature', ok: true },
    ]);
    expect(r.subject).toMatchObject({ type: 'owner', id, handle: 'maya-rao-x7k2' });
    expect(r.subject.keyFingerprint).toMatch(/^.{6}…/);
    expect(new Date(r.checkedAt).toString()).not.toBe('Invalid Date');
    // Nothing secret is in the answer: no nonce, signature or key beyond the short fingerprint.
    const text = JSON.stringify(r);
    expect(text).not.toContain(Buffer.from(keypairFromSeed(devSeed).publicKey).toString('base64'));
  });

  it('ignores the registry\'s self-asserted verified flag in both directions', async () => {
    gw = await makeGateway();
    const { id, proof } = await ownerSetup(gw);
    gw.dns.handles.get('maya-rao-x7k2')!.verified = true;
    expect((await proof.verifyOwner(id)).status).toBe('verified');
    // A "verified" handle that belongs to someone else still fails.
    gw.dns.handles.set('maya-rao-x7k2', { developer_id: 'zns:dev:someoneelse', verified: true });
    const r = await proof.verifyOwner(id);
    expect(r).toMatchObject({ status: 'failed', reason: 'handle_mismatch' });
  });

  it('fails with registry_key_mismatch when the registry key does not hash to the id', async () => {
    gw = await makeGateway();
    const { id, proof } = await ownerSetup(gw);
    gw.dns.developers.set(id, publicKeyString(keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => 200 - i)).publicKey));
    const r = await proof.verifyOwner(id);
    expect(r.status).toBe('failed');
    expect(r.reason).toBe('registry_key_mismatch');
    expect(r.checks.find((c) => c.name === 'registry_key_binds_id')?.ok).toBe(false);
    // The held key is not the registry's key either, so the proof cannot pass.
    expect(r.checks.find((c) => c.name === 'live_signature')?.ok).toBe(false);
  });

  it('fails with handle_mismatch when the account has no handle or the registry does not know it', async () => {
    gw = await makeGateway();
    const { id, proof, developers } = await ownerSetup(gw);
    gw.dns.handles.clear();
    expect(await proof.verifyOwner(id)).toMatchObject({ status: 'failed', reason: 'handle_mismatch' });
    developers.byUser.get('u1')!.username = null;
    expect(await proof.verifyOwner(id)).toMatchObject({ status: 'failed', reason: 'handle_mismatch' });
  });

  it('fails with stored_key_mismatch when the key Zynd holds is not the registry key, and skips the live signature', async () => {
    gw = await makeGateway();
    const { id, proof } = await ownerSetup(gw);
    const other = keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => 90 + i));
    gw.store.keys.set(id, { privateKeyEnc: encryptSecret(Buffer.from(other.privateKey).toString('base64'), masterKey), publicKey: '' });
    const r = await proof.verifyOwner(id);
    expect(r).toMatchObject({ status: 'failed', reason: 'stored_key_mismatch' });
    expect(r.checks.some((c) => c.name === 'live_signature' && c.ok)).toBe(false);
  });

  it('fails with not_registered when the registry has never heard of the developer', async () => {
    gw = await makeGateway();
    const { id, proof } = await ownerSetup(gw);
    gw.dns.developers.delete(id);
    expect(await proof.verifyOwner(id)).toMatchObject({ status: 'failed', reason: 'not_registered', checks: [] });
  });

  it('is "unavailable", never "failed", when the registry cannot be reached', async () => {
    gw = await makeGateway();
    const { id, proof } = await ownerSetup(gw);
    gw.dns.failLookups = true;
    expect(await proof.verifyOwner(id)).toMatchObject({ status: 'unavailable', reason: 'registry_unavailable' });
    await gw.dns.close();
    gw.dns.failLookups = false;
    expect((await proof.verifyOwner(id)).status).toBe('unavailable');
  });

  it('signs a fresh nonce on every check (a replay of an old answer proves nothing)', async () => {
    gw = await makeGateway();
    const { id, developers } = await ownerSetup(gw);
    const nonces: string[] = [];
    let n = 0;
    const proof = new IdentityProof({
      registry: gw.agentDns, developers, identity: gw.identity, store: gw.store, cards: gw.cards,
      nonce: () => { nonces.push(String(++n)); return new Uint8Array(32).fill(n); },
    });
    await proof.verifyOwner(id);
    await proof.verifyOwner(id);
    expect(new Set(nonces).size).toBe(2);
  });
});

describe('IdentityProof.verifyAgent', () => {
  const make = (g: Gateway, cards: Pick<AgentCardService, 'build'> = g.cards) =>
    new IdentityProof({ registry: g.agentDns, developers: new MemoryDevelopers(), identity: g.identity, store: g.store, cards });

  it('passes for a published assistant: key, id, card signature, owner proof and registry owner', async () => {
    gw = await makeGateway();
    const r = await make(gw).verifyAgent(DEV, gw.listing.id);
    expect(r.status).toBe('verified');
    expect(r.checks.map((c) => c.name)).toEqual(['registry_entity_key', 'id_derives_from_key', 'card_signature', 'owner_signed_agent', 'registry_owner']);
    expect(r.checks.every((c) => c.ok)).toBe(true);
    expect(r.subject).toMatchObject({ type: 'agent', id: gw.listing.id, networkId: gw.entityId });
    expect(r.subject.draftId).toBeUndefined();
  });

  it('is failed/not_published for a draft, with its Draft ID and no checks', async () => {
    gw = await makeGateway();
    const draft = await gw.listings.create(DEV, { name: 'Draft', summary: 's', category: 'general', tags: [] });
    const r = await make(gw).verifyAgent(DEV, draft.id);
    expect(r).toMatchObject({ status: 'failed', reason: 'not_published', checks: [], subject: { type: 'agent', id: draft.id, draftId: draft.id } });
    expect(r.subject.networkId).toBeUndefined();
  });

  it('answers NOT_FOUND for another developer\'s assistant, before any registry call', async () => {
    gw = await makeGateway();
    await expect(make(gw).verifyAgent('zns:dev:other', gw.listing.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(make(gw).verifyAgent(DEV, 'no-such-listing')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('fails with not_registered when the registry no longer has the entity', async () => {
    gw = await makeGateway();
    gw.dns.entities.delete(gw.entityId);
    expect(await make(gw).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'failed', reason: 'not_registered' });
  });

  it('fails with registry_key_mismatch when the registry holds a different key for the entity', async () => {
    gw = await makeGateway();
    gw.dns.entities.get(gw.entityId)!.public_key = publicKeyString(keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => i + 77)).publicKey);
    const r = await make(gw).verifyAgent(DEV, gw.listing.id);
    expect(r).toMatchObject({ status: 'failed', reason: 'registry_key_mismatch' });
    expect(r.checks.find((c) => c.name === 'registry_entity_key')?.ok).toBe(false);
  });

  it('fails with card_signature_invalid when the card is tampered or signed by another key', async () => {
    gw = await makeGateway();
    const real = await gw.cards.build(gw.entityId);
    const tampered = { ...real, name: 'Evil twin' };
    expect(await make(gw, { build: async () => tampered }).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'failed', reason: 'card_signature_invalid' });

    // Signed by another key, with the kid still claiming the agent's own key.
    const stranger = keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => i + 120));
    const { signatures: _s, ...body } = real;
    const forged = signAgentCard(body, stranger);
    forged.signatures[0]!.header.kid = (real['x-zynd'] as { publicKey: string }).publicKey;
    expect(await make(gw, { build: async () => forged }).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'failed', reason: 'card_signature_invalid' });
  });

  it('fails with owner_proof_invalid when the derivation proof is for another index or another owner', async () => {
    gw = await makeGateway();
    const real = await gw.cards.build(gw.entityId);
    const agent = await gw.identity.getListingKeypair({ listingId: gw.listing.id, developerId: DEV, derivedKeyIndex: gw.listing.derivedKeyIndex });
    const xz = real['x-zynd'] as { developerProof: { entity_index: number } };
    // Re-sign the card with the agent's own key so only the proof is wrong.
    const { signatures: _s, ...body } = real;
    const badIndex = signAgentCard({ ...body, 'x-zynd': { ...xz, developerProof: { ...xz.developerProof, entity_index: xz.developerProof.entity_index + 1 } } }, agent);
    expect(await make(gw, { build: async () => badIndex }).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'failed', reason: 'owner_proof_invalid' });

    // The registered owner has another key than the one that signed the proof.
    gw.dns.developers.set(DEV, publicKeyString(keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => i + 33)).publicKey));
    expect(await make(gw).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'failed', reason: 'owner_proof_invalid' });
  });

  it('fails with registry_owner_mismatch when the registry names a different owner, and skips the check when it names none', async () => {
    gw = await makeGateway();
    gw.dns.entities.get(gw.entityId)!.developer_id = 'zns:dev:thief';
    expect(await make(gw).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'failed', reason: 'registry_owner_mismatch' });
    delete (gw.dns.entities.get(gw.entityId) as { developer_id?: string }).developer_id;
    const r = await make(gw).verifyAgent(DEV, gw.listing.id);
    expect(r.status).toBe('verified');
    expect(r.checks.some((c) => c.name === 'registry_owner')).toBe(false);
  });

  it('is "unavailable" when the registry is down, and the entity id is derived from the key', async () => {
    gw = await makeGateway();
    const agent = await gw.identity.getListingKeypair({ listingId: gw.listing.id, developerId: DEV, derivedKeyIndex: gw.listing.derivedKeyIndex });
    expect(entityIdFor(agent.publicKey)).toBe(gw.entityId);
    await gw.dns.close();
    expect(await make(gw).verifyAgent(DEV, gw.listing.id)).toMatchObject({ status: 'unavailable', reason: 'registry_unavailable' });
  });
});

describe('POST /internal/v1/identity/verify and /listings/:id/identity/verify', () => {
  const bearer = (dev: string) => ({ Authorization: `Bearer ${mintToken({ sub: dev, exp: inMinutes(5) })}` });

  it('requires a session token, answers the owner and the assistant check, and 404s a foreign assistant', async () => {
    gw = await makeGateway();
    const { id, developers } = await ownerSetup(gw);
    const proof = new IdentityProof({ registry: gw.agentDns, developers, identity: gw.identity, store: gw.store, cards: gw.cards });
    const app = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { identityProof: () => proof } });

    expect((await request(app).post('/internal/v1/identity/verify')).status).toBe(401);
    const owner = await request(app).post('/internal/v1/identity/verify').set(bearer(id));
    expect(owner.status).toBe(200);
    expect(owner.body).toMatchObject({ status: 'verified', subject: { type: 'owner', id } });

    // The harness developer is not "id", so it does not own the harness listing under another token.
    const foreign = await request(app).post(`/internal/v1/listings/${gw.listing.id}/identity/verify`).set(bearer(id));
    expect(foreign.status).toBe(404);
    const mine = await request(app).post(`/internal/v1/listings/${gw.listing.id}/identity/verify`).set(bearer(DEV));
    expect(mine.status).toBe(200);
    expect(mine.body).toMatchObject({ status: 'verified', subject: { type: 'agent', networkId: gw.entityId } });
  });

  it('is rate limited per developer (429 with Retry-After)', async () => {
    gw = await makeGateway();
    const proof = new IdentityProof({ registry: gw.agentDns, developers: new MemoryDevelopers(), identity: gw.identity, store: gw.store, cards: gw.cards });
    const app = createApp({
      config: { sessionJwtSecret: TEST_SECRET },
      listings: () => gw.listings,
      dashboard: { identityProof: () => proof, verifyLimiter: new RateLimiter({ perMinute: 10, burst: 2 }) },
    });
    const post = () => request(app).post(`/internal/v1/listings/${gw.listing.id}/identity/verify`).set(bearer(DEV));
    expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(200);
    const limited = await post();
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
    // Another developer is not slowed down by it.
    expect((await request(app).post(`/internal/v1/listings/${gw.listing.id}/identity/verify`).set(bearer('zns:dev:other'))).status).toBe(404);
  });
});
