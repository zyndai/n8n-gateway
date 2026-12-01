// C20: a hire that asks for a verified passport is refused BEFORE anything is sent or paid.
// Real services over real HTTP: the fake registry, a real signed card, a fake remote agent that records every request.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signAgentCard } from '../src/services/AgentCard.js';
import { AgentCaller } from '../src/services/AgentCaller.js';
import { IdentityProof } from '../src/services/IdentityProof.js';
import { keypairFromSeed, publicKeyString } from '../src/services/IdentityService.js';
import { StudioHirePolicy } from '../src/services/StudioHirePolicy.js';
import { FakeRemoteAgent } from './helpers/fakeRemoteAgent.js';
import { DEV, makeGateway, type Gateway } from './helpers/harness.js';
import { MemoryDevelopers } from './helpers/memoryDevelopers.js';

let gw: Gateway;
let remote: FakeRemoteAgent;
afterEach(async () => {
  await gw?.close();
  await remote?.close();
});

/** The harness's own listing, but reachable (and its card served) at the fake remote agent. */
async function setup(opts: { card?: 'real' | 'stranger' | 'none'; price?: string; studio?: boolean; policy?: StudioHirePolicy } = {}) {
  gw = await makeGateway({ studioHirePolicy: opts.policy });
  const real = await gw.cards.build(gw.entityId);
  let card: Record<string, unknown> | undefined;
  if (opts.card !== 'none') {
    if (opts.card === 'stranger') {
      const stranger = keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => i + 120));
      const { signatures: _s, ...body } = real;
      card = signAgentCard(body, stranger) as unknown as Record<string, unknown>;
    } else card = real;
  }
  remote = new FakeRemoteAgent({ ...(card ? { card } : {}), ...(opts.price ? { priceUsd: opts.price } : {}) });
  await remote.listen();
  (gw.dns.entities.get(gw.entityId) as { entity_url: string }).entity_url = remote.url;
  const key = gw.apiKeys.add('zk_refuse_key_00001', { developerId: DEV, spendCapUsd: '1.00', ...(opts.studio ? { name: 'Zynd Studio' } : {}) });
  const call = (body: Record<string, unknown>) => gw.post(`/n8n/v1/agents/${encodeURIComponent(gw.entityId)}/tasks`, { input: 'hello', ...body }, 'zk_refuse_key_00001');
  return { call, key };
}

describe('requireVerified (C20)', () => {
  it('hires an agent whose passport verifies, and reads its card exactly once', async () => {
    const { call } = await setup();
    const res = await call({ requireVerified: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'COMPLETED' });
    expect(remote.cardReads).toBe(1);
    expect(remote.requests[0]).toMatchObject({ method: 'message/send', auth: true });
  });

  it('refuses an impostor with 403 AGENT_REFUSED: nothing sent, no task, no money reserved', async () => {
    const { call, key } = await setup({ card: 'stranger', price: '0.05' });
    const res = await call({ requireVerified: true, maxPaymentUsd: '0.10' });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'AGENT_REFUSED', details: { reason: 'passport_failed', entityId: gw.entityId } });
    expect(res.body.details.failedChecks).toContain('card_signature');
    expect(res.body.error).toMatch(/nothing was paid/);
    expect(remote.requests).toEqual([]); // the agent never heard the request
    expect(gw.tasks.rows.size).toBe(0); // and no task was recorded for a call that never happened
    expect(Number(gw.apiKeys.rows.get(key.id)?.spentUsd)).toBe(0); // nothing was reserved against the key's cap
  });

  it('control: a verified agent that charges does reserve money, so the zero above is meaningful', async () => {
    const { call, key } = await setup({ price: '0.05' });
    const res = await call({ requireVerified: true, maxPaymentUsd: '0.10' });
    expect(res.status).toBe(200);
    expect(Number(gw.apiKeys.rows.get(key.id)?.spentUsd)).toBeGreaterThan(0);
  });

  it('refuses when the card cannot be read, and says so', async () => {
    const { call } = await setup({ card: 'none' });
    const res = await call({ requireVerified: true });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'AGENT_REFUSED', details: { reason: 'card_unreadable' } });
    expect(remote.requests).toEqual([]);
  });

  it('refuses, as "could not check", when the registry is down: an outage is never read as a pass', async () => {
    const { call } = await setup();
    gw.dns.failLookups = false;
    // The registry answers the entity lookup, then fails for the passport check.
    let n = 0;
    const real = gw.agentDns.getEntity.bind(gw.agentDns);
    gw.agentDns.getEntity = (async (id: string, t?: number) => {
      if (++n > 1) throw new (await import('../src/services/AgentDnsClient.js')).AgentDnsError('down', 503);
      return real(id, t);
    }) as typeof gw.agentDns.getEntity;
    const res = await call({ requireVerified: true });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'AGENT_REFUSED', details: { reason: 'passport_unavailable' } });
    expect(remote.requests).toEqual([]);
  });

  it('does not read any card when the call did not ask for the check (existing workflows are unchanged)', async () => {
    const { call } = await setup({ card: 'stranger' });
    const res = await call({});
    expect(res.status).toBe(200);
    expect(remote.cardReads).toBe(0);
    const explicit = await call({ requireVerified: false });
    expect(explicit.status).toBe(200);
    expect(remote.cardReads).toBe(0);
  });

  it('rejects a requireVerified that is not true or false', async () => {
    const { call } = await setup();
    const res = await call({ requireVerified: 'yes' });
    expect(res.status).toBe(400);
    expect(remote.requests).toEqual([]);
  });
});

describe('Studio trust floor (C20)', () => {
  it('uses the authenticated key owner for older workflows and re-checks the rule on each call', async () => {
    const fetchPolicy = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ decision: 'below_trust' }))
      .mockResolvedValueOnce(Response.json({ decision: 'allowed' }));
    const policy = new StudioHirePolicy('https://studio.test', 'service-secret-for-testing-only-123', fetchPolicy);
    const { call, key } = await setup({ studio: true, policy, price: '0.05' });
    const refused = await call({ developerId: 'zns:dev:another', requireVerified: false, minTrust: null });
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ code: 'AGENT_REFUSED', details: { reason: 'below_trust' } });
    const [url, request] = fetchPolicy.mock.calls[0]!;
    expect(String(url)).toBe('https://studio.test/api/internal/hire-policy');
    expect(request).toMatchObject({ body: JSON.stringify({ developerId: DEV, entityId: gw.entityId }), redirect: 'error' });
    expect(remote.requests).toEqual([]);
    expect(gw.tasks.rows.size).toBe(0);
    expect(gw.apiKeys.spent(key.id)).toBe(0n);

    expect((await call({})).status).toBe(200);
    expect(fetchPolicy).toHaveBeenCalledTimes(2);
    expect(gw.apiKeys.spent(key.id)).toBeGreaterThan(0n);
  });

  it('refuses if Studio is unavailable or its response does not authorize the hire', async () => {
    const fetchPolicy = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ decision: true }));
    const policy = new StudioHirePolicy('https://studio.test', 'service-secret-for-testing-only-123', fetchPolicy);
    const { call, key } = await setup({ studio: true, policy, price: '0.05' });
    for (let i = 0; i < 2; i++) {
      const res = await call({ requireVerified: true });
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ code: 'AGENT_REFUSED', details: { reason: 'trust_unavailable' } });
    }
    expect(remote.requests).toEqual([]);
    expect(gw.tasks.rows.size).toBe(0);
    expect(gw.apiKeys.spent(key.id)).toBe(0n);
  });
});

describe('requireVerified on a Gateway with no passport checker', () => {
  it('refuses rather than hiring unchecked', async () => {
    gw = await makeGateway();
    remote = new FakeRemoteAgent({ card: await gw.cards.build(gw.entityId) });
    await remote.listen();
    (gw.dns.entities.get(gw.entityId) as { entity_url: string }).entity_url = remote.url;
    const key = gw.apiKeys.add('zk_refuse_key_00002', { developerId: DEV });
    const bare = new AgentCaller({ agentDns: gw.agentDns, identity: gw.identity, store: gw.store, payments: gw.payments, tasks: gw.tasks, apiKeys: gw.apiKeys, defaultMaxPaymentUsd: '0.10' });
    await expect(bare.call(key as never, gw.entityId, { input: 'x', requireVerified: true })).rejects.toMatchObject({ code: 'GATEWAY_UNAVAILABLE' });
    expect(remote.requests).toEqual([]);
    // sanity: the same agent passes with a checker, so the refusal above is about the missing checker only
    const proof = new IdentityProof({ registry: gw.agentDns, developers: new MemoryDevelopers(), identity: gw.identity, store: gw.store, cards: gw.cards });
    expect(await proof.verifyEntity(gw.entityId, await gw.cards.build(gw.entityId))).toMatchObject({ status: 'verified' });
    expect(publicKeyString(keypairFromSeed(Uint8Array.from({ length: 32 }, () => 1)).publicKey)).toMatch(/^ed25519:/);
  });
});
