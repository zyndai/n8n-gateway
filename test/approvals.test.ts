// C21: an approval signed with the person's own key, and C19's read-only track record route.
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AgentDnsError } from '../src/services/AgentDnsClient.js';
import { APPROVAL_DOMAIN, ApprovalSigner, approvalMessage, checkApprovalOffline, parseApprovalInput, type SignedApproval } from '../src/services/ApprovalSigner.js';
import { canonicalJson } from '../src/services/canonical.js';
import { developerIdFor, keypairFromSeed, publicKeyString } from '../src/services/IdentityService.js';
import { RateLimiter } from '../src/services/RateLimiter.js';
import { encryptSecret } from '../src/services/keyVault.js';
import type { TrackRecord, TrackRecordSource } from '../src/services/TrackRecord.js';
import { devSeed, makeGateway, masterKey, type Gateway } from './helpers/harness.js';
import { TEST_SECRET, inMinutes, mintToken } from './helpers/jwt.js';
import { MemoryDevelopers } from './helpers/memoryDevelopers.js';

let gw: Gateway;
afterEach(async () => {
  await gw?.close();
});

const HASH = 'a'.repeat(64);
const FIXED = new Date('2026-12-01T10:00:00.000Z');

/** A person whose id really follows from their key, with the key held by the Gateway and listed by the registry. */
async function person(g: Gateway) {
  const kp = keypairFromSeed(devSeed);
  const id = developerIdFor(kp.publicKey);
  const pub = publicKeyString(kp.publicKey);
  g.dns.developers.set(id, pub);
  g.store.keys.set(id, { privateKeyEnc: encryptSecret(Buffer.from(devSeed).toString('base64'), masterKey), publicKey: pub });
  const developers = new MemoryDevelopers();
  const row = await developers.insert({ userId: 'u1', developerId: id, publicKey: pub, name: 'Priya' } as never);
  await developers.setUsername(row.userId, 'priya');
  const signer = new ApprovalSigner({ identity: g.identity, developers, registry: g.agentDns, now: () => FIXED });
  return { id, pub, signer };
}

const input = { assistantId: 'l-1', assistantName: 'Supplier Shield', runId: '1234', contentHash: HASH };

describe('ApprovalSigner', () => {
  it('signs the approval with the person’s own key, with who and when from the Gateway', async () => {
    gw = await makeGateway();
    const p = await person(gw);
    const signed = await p.signer.sign(p.id, { ...input, entityId: 'zns:abcdef0123456789abcdef0123456789' });
    expect(signed.statement).toEqual({
      v: 1,
      kind: 'zynd.approval',
      decision: 'approved',
      developerId: p.id,
      handle: 'priya',
      assistantId: 'l-1',
      assistantName: 'Supplier Shield',
      entityId: 'zns:abcdef0123456789abcdef0123456789',
      runId: '1234',
      contentHash: HASH,
      approvedAt: FIXED.toISOString(),
    });
    expect(signed.publicKey).toBe(p.pub);
    expect(signed.signature).toMatch(/^ed25519:/);
    expect(checkApprovalOffline(signed)).toEqual({ signatureValid: true, keyBindsDeveloper: true });
    // The message that was signed is the domain tag and the canonical statement, so any other implementation can rebuild it.
    expect(new TextDecoder().decode(approvalMessage(signed.statement))).toBe(`${APPROVAL_DOMAIN}${canonicalJson(signed.statement)}`);
  });

  it('fails if any signed field is changed afterwards', async () => {
    gw = await makeGateway();
    const p = await person(gw);
    const signed = await p.signer.sign(p.id, input);
    for (const change of [{ assistantName: 'Other' }, { contentHash: 'b'.repeat(64) }, { approvedAt: '2026-12-02T10:00:00.000Z' }, { runId: '99' }, { handle: 'sam' }]) {
      expect(checkApprovalOffline({ ...signed, statement: { ...signed.statement, ...change } }).signatureValid, JSON.stringify(change)).toBe(false);
    }
  });

  it('fails for another key, even one that claims to be the person', async () => {
    gw = await makeGateway();
    const p = await person(gw);
    const signed = await p.signer.sign(p.id, input);
    const stranger = keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => i + 77));
    const swapped: SignedApproval = { ...signed, publicKey: publicKeyString(stranger.publicKey) };
    expect(checkApprovalOffline(swapped)).toEqual({ signatureValid: false, keyBindsDeveloper: false });
    // a stranger's own valid signature does not bind to this person's id
    const own = await new ApprovalSigner({ identity: gw.identity, developers: new MemoryDevelopers(), registry: gw.agentDns, now: () => FIXED }).sign(p.id, input);
    expect(checkApprovalOffline({ ...own, statement: { ...own.statement, developerId: 'zns:dev:00000000000000000000000000000000' } })).toMatchObject({ signatureValid: false, keyBindsDeveloper: false });
  });

  it('check() also asks the registry: a different key listed, or no answer, is not the same as valid', async () => {
    gw = await makeGateway();
    const p = await person(gw);
    const signed = await p.signer.sign(p.id, input);
    expect(await p.signer.check(signed)).toEqual({ signatureValid: true, keyBindsDeveloper: true, registryKeyMatches: true, valid: true });
    gw.dns.developers.set(p.id, publicKeyString(keypairFromSeed(Uint8Array.from({ length: 32 }, (_, i) => i + 9)).publicKey));
    expect(await p.signer.check(signed)).toMatchObject({ registryKeyMatches: false, valid: false });
    gw.agentDns.getDeveloper = (async () => {
      throw new AgentDnsError('down', 503);
    }) as never;
    // the registry could not be asked: that is "unknown", and what could be checked still counts
    expect(await p.signer.check(signed)).toEqual({ signatureValid: true, keyBindsDeveloper: true, registryKeyMatches: null, valid: true });
  });

  it('only signs exactly what it is given: a bad hash, a missing field or a bad network id is refused', () => {
    expect(() => parseApprovalInput({ ...input, contentHash: 'xyz' })).toThrow(/SHA-256/);
    expect(() => parseApprovalInput({ ...input, contentHash: undefined })).toThrow(/contentHash/);
    expect(() => parseApprovalInput({ ...input, runId: '' })).toThrow(/runId/);
    expect(() => parseApprovalInput({ ...input, entityId: 'not-an-id' })).toThrow(/entityId/);
    expect(() => parseApprovalInput([])).toThrow(/JSON object/);
    // extra fields are dropped, so a caller cannot slip anything into what gets signed
    expect(parseApprovalInput({ ...input, developerId: 'zns:dev:evil', approvedAt: '2000-01-01' })).toEqual(input);
  });
});

describe('POST /internal/v1/approvals', () => {
  const bearer = (dev: string) => ({ Authorization: `Bearer ${mintToken({ sub: dev, exp: inMinutes(5) })}` });

  it('needs a session, signs as the session’s developer whatever the body says, and is rate limited on its own budget', async () => {
    gw = await makeGateway();
    const p = await person(gw);
    const app = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { approvals: () => p.signer, signLimiter: new RateLimiter({ perMinute: 10, burst: 2 }) } });
    expect((await request(app).post('/internal/v1/approvals/sign').send(input)).status).toBe(401);
    const ok = await request(app).post('/internal/v1/approvals/sign').set(bearer(p.id)).send({ ...input, developerId: 'zns:dev:evil', approvedAt: '2000-01-01T00:00:00.000Z' });
    expect(ok.status).toBe(200);
    expect(ok.body.statement).toMatchObject({ developerId: p.id, approvedAt: FIXED.toISOString() });
    expect(checkApprovalOffline(ok.body)).toEqual({ signatureValid: true, keyBindsDeveloper: true });
    expect((await request(app).post('/internal/v1/approvals/sign').set(bearer(p.id)).send({ ...input, contentHash: 'nope' })).status).toBe(400);
    const limited = await request(app).post('/internal/v1/approvals/sign').set(bearer(p.id)).send(input);
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });

  it('re-checks a signed approval, refuses junk, and says plainly when approvals are not configured', async () => {
    gw = await makeGateway();
    const p = await person(gw);
    const app = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { approvals: () => p.signer } });
    const signed = await p.signer.sign(p.id, input);
    const res = await request(app).post('/internal/v1/approvals/verify').set(bearer(p.id)).send(signed);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ signatureValid: true, keyBindsDeveloper: true, registryKeyMatches: true, valid: true });
    const forged = await request(app).post('/internal/v1/approvals/verify').set(bearer(p.id)).send({ ...signed, statement: { ...signed.statement, assistantName: 'Evil' } });
    expect(forged.body).toMatchObject({ signatureValid: false, valid: false });
    expect((await request(app).post('/internal/v1/approvals/verify').set(bearer(p.id)).send({ statement: { v: 2 }, signature: 'x', publicKey: 'y' })).status).toBe(400);
    const off = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { approvals: undefined } });
    expect((await request(off).post('/internal/v1/approvals/sign').set(bearer(p.id)).send(input)).status).toBe(502);
  });
});

describe('POST /internal/v1/entities/record (C19)', () => {
  const bearer = (dev: string) => ({ Authorization: `Bearer ${mintToken({ sub: dev, exp: inMinutes(5) })}` });
  const ID = 'zns:abcdef0123456789abcdef0123456789';
  const record: TrackRecord = { calls: 12, completed: 9, failed: 2, timedOut: 1, since: '2026-11-01T00:00:00.000Z' };

  it('needs a session, answers with counts only, leaves out agents it does not host, and checks its input', async () => {
    gw = await makeGateway();
    const seen: string[][] = [];
    const source: TrackRecordSource = { forEntities: async (ids) => (seen.push([...ids]), { [ID]: record }) };
    const app = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { trackRecord: () => source } });
    const body = { entityIds: [ID, 'zns:ffffffffffffffffffffffffffffffff'] };
    expect((await request(app).post('/internal/v1/entities/record').send(body)).status).toBe(401);
    const res = await request(app).post('/internal/v1/entities/record').set(bearer('zns:dev:any')).send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ records: { [ID]: record } });
    expect(seen[0]).toEqual(body.entityIds);
    for (const bad of [{}, { entityIds: [] }, { entityIds: ['nope'] }, { entityIds: 'zns:abcdef0123456789abcdef0123456789' }, { entityIds: Array.from({ length: 25 }, (_, i) => `zns:${String(i).padStart(32, 'a')}`) }]) {
      expect((await request(app).post('/internal/v1/entities/record').set(bearer('zns:dev:any')).send(bad)).status, JSON.stringify(bad).slice(0, 40)).toBe(400);
    }
  });

  it('is rate limited per person, and says plainly when it is not configured', async () => {
    gw = await makeGateway();
    const source: TrackRecordSource = { forEntities: async () => ({}) };
    const app = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { trackRecord: () => source, recordLimiter: new RateLimiter({ perMinute: 10, burst: 1 }) } });
    const body = { entityIds: [ID] };
    expect((await request(app).post('/internal/v1/entities/record').set(bearer('zns:dev:a')).send(body)).status).toBe(200);
    expect((await request(app).post('/internal/v1/entities/record').set(bearer('zns:dev:a')).send(body)).status).toBe(429);
    expect((await request(app).post('/internal/v1/entities/record').set(bearer('zns:dev:b')).send(body)).status).toBe(200);
    const off = createApp({ config: { sessionJwtSecret: TEST_SECRET }, listings: () => gw.listings, dashboard: { trackRecord: undefined } });
    expect((await request(off).post('/internal/v1/entities/record').set(bearer('zns:dev:a')).send(body)).status).toBe(502);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The standalone checker, scripts/verify-proof-pack.mjs: built from the Gateway's own primitives only, so what a stranger
// runs is held to what the Gateway really signs and what AirnodeHub really attests.
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { airnodeRequestHash, airnodeSignedDigest } from '../src/services/AirnodeClient.js';
import { addressFromPublicKey, signDigest } from '../src/services/evm.js';

describe('scripts/verify-proof-pack.mjs', () => {
  const SCRIPT = path.resolve(__dirname, '../scripts/verify-proof-pack.mjs');

  /** A sealed AirnodeHub answer, signed the way an operator does, and the address that signed it. */
  function sealed(over: { parameters?: Record<string, unknown>; data?: string } = {}) {
    const key = Uint8Array.from({ length: 32 }, (_, i) => i + 7);
    const signer = addressFromPublicKey(secp256k1.getPublicKey(key, false));
    const parameters = { number: '00445790', name: 'Tésco' };
    const data = over.data ?? '{"name":"TESCO PLC"}';
    const requestHash = airnodeRequestHash('getCompany', parameters);
    const timestamp = '1780000000';
    const signature = signDigest(key, airnodeSignedDigest(requestHash, timestamp, data));
    return { signer, source: { source: 'Company register', listingUrl: 'https://airnode-x.fly.dev/', operation: 'getCompany', parameters: over.parameters ?? parameters, attestation: { airnode: 'x', requestHash, timestamp, data, signature } } };
  }

  async function pack(sources: unknown[], mutate?: (body: Record<string, unknown>) => void) {
    gw = await makeGateway();
    const p = await person(gw);
    const body: Record<string, unknown> = { v: 1, assistant: { id: 'l-1', name: 'Supplier Shield' }, runId: '1234', title: 'Acme Ltd', report: 'Verdict: Clear.', receipts: [], sources };
    mutate?.(body);
    const contentHash = createHash('sha256').update(canonicalJson(body)).digest('hex');
    const approval = await p.signer.sign(p.id, { assistantId: 'l-1', assistantName: 'Supplier Shield', runId: '1234', contentHash });
    return { format: 'zynd-proof-pack', version: 1, contentHash, body, approval };
  }

  const run = (p: unknown, ...flags: string[]) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'pack-'));
    try {
      const file = path.join(dir, 'pack.json');
      writeFileSync(file, JSON.stringify(p));
      return spawnSync(process.execPath, [SCRIPT, file, ...flags], { encoding: 'utf8' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  /** Same, without blocking this process: needed when the script has to reach a server this very test is running. */
  const runAsync = async (p: unknown, ...flags: string[]) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'pack-'));
    const file = path.join(dir, 'pack.json');
    writeFileSync(file, JSON.stringify(p));
    try {
      return await new Promise<{ status: number; stdout: string }>((done) => {
        execFile(process.execPath, [SCRIPT, file, ...flags], { encoding: 'utf8' }, (err, stdout) => done({ status: err ? Number((err as { code?: number }).code ?? 1) : 0, stdout }));
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it('uses the same canonical JSON as the Gateway signs with (the literal Studio\'s test also asserts)', () => {
    expect(canonicalJson({ b: [1, { z: null, a: 'x' }], a: true })).toBe('{"a":true,"b":[1,{"a":"x","z":null}]}');
  });

  it('signs a statement as it reads after being saved as JSON, so a key with no value never changes what a checker sees', () => {
    const base = { v: 1, kind: 'zynd.approval', decision: 'approved', developerId: 'zns:dev:x', assistantId: 'a', assistantName: 'n', runId: '1', contentHash: HASH, approvedAt: FIXED.toISOString() } as const;
    const withHole = { ...base, handle: undefined, entityId: undefined } as unknown as SignedApproval['statement'];
    expect(new TextDecoder().decode(approvalMessage(withHole))).toBe(new TextDecoder().decode(approvalMessage(base as unknown as SignedApproval['statement'])));
  });

  it('passes a pack of a signed approval and re-checks each sealed source, naming who signed it', async () => {
    const s = sealed();
    const r = run(await pack([s.source]));
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/✓ signature {2}valid Ed25519 signature by @priya/);
    expect(r.stdout.toLowerCase()).toContain(`✓ source     company register: request matches, signed by ${s.signer.toLowerCase()}`);
    expect(r.stdout).toMatch(/This proof pack checks out/);
  });

  it('fails a pack whose report was changed after signing', async () => {
    const p = (await pack([sealed().source])) as unknown as { body: { report: string } };
    p.body.report = 'Verdict: Stop.';
    const r = run(p);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ content/);
  });

  it('fails a pack signed by someone for a different run than the report', async () => {
    const p = (await pack([])) as unknown as { body: { runId: string } };
    p.body.runId = '9999';
    const r = run(p);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ content/);
  });

  it('flags a source whose answer was never signed for those parameters, even when the whole pack was signed as it stands', async () => {
    const s = sealed({ parameters: { number: '99999999' } }); // asked for one company, answer is for another request hash
    const r = run(await pack([s.source]));
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ source {5}Company register: request DOES NOT match/);
  });

  it('compares a source\'s signer with the address its listing publishes, with --online', async () => {
    const s = sealed();
    const listing = `{"x-airnode":{"address":"${s.signer}"}}`;
    const { createServer } = await import('node:http');
    const server = createServer((_q, res) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(listing));
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    try {
      const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
      const good = await pack([{ ...s.source, listingUrl: url }]);
      expect((await runAsync(good, '--online')).stdout).toContain("= the listing's published signer");
      server.close();
      const other = createServer((_q, res) => res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"x-airnode":{"address":"0x0000000000000000000000000000000000000001"}}'));
      await new Promise<void>((ok) => other.listen(0, '127.0.0.1', ok));
      try {
        const bad = await pack([{ ...s.source, listingUrl: `http://127.0.0.1:${(other.address() as { port: number }).port}/` }]);
        const r = await runAsync(bad, '--online');
        expect(r.status).toBe(1);
        expect(r.stdout).toMatch(/but the listing publishes 0x0000000000000000000000000000000000000001/);
      } finally {
        other.close();
      }
    } finally {
      server.close();
    }
  });

  it('refuses a missing file and something that is not a pack', async () => {
    expect(() => execFileSync(process.execPath, [SCRIPT, '/nonexistent/pack.json'], { stdio: 'pipe' })).toThrow();
    expect(run({ hello: 'world' }).status).toBe(1);
  });
});
