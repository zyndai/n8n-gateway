// C21: approving is signed with the person's own key, nothing is approved if it cannot be signed, and the proof pack that comes
// out can be checked by a stranger: here by the same function and by the standalone script, with a real Ed25519 signature.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SourceReceipt } from '../lib/contracts';
import type { ApprovalRequest, SignedApproval } from '../lib/gateway/client';
import { approveInbox } from '../lib/inbox';
import type { ProofSource } from '../lib/n8n/receipts';
import { APPROVAL_DOMAIN, buildBody, buildPack, canonicalJson, checkPack, fingerprint, hashBody, type ProofPack } from '../lib/proof';
import { createStore, type Store } from '../lib/store';

const U = 'priya';
const L = 'l-shield';
const SCRIPT = path.resolve(__dirname, '../../../scripts/verify-proof-pack.mjs');

const receipt: SourceReceipt = { source: 'Company register', provider: 'AirnodeHub', operation: 'getCompany', verified: true, signedAt: '2026-12-01T09:00:00.000Z', dataUpdatedAt: null, checkedAt: '2026-12-01T09:00:05.000Z', amountUsd: '0.050000', paidBy: 'assistant', paymentRecorded: true, freshness: 'current' };
const source: ProofSource = {
  source: 'Company register',
  listingUrl: 'https://airnode-x.fly.dev/',
  operation: 'getCompany',
  parameters: { number: '00445790' },
  attestation: { airnode: 'x', requestHash: `0x${'ab'.repeat(32)}`, timestamp: '1780000000', data: '{"name":"TESCO PLC"}', signature: `0x${'cd'.repeat(65)}` },
};

/** A signer holding a real Ed25519 key, working as the Gateway does: it adds who and when, and signs the canonical statement. */
function realSigner(opts: { handle?: string; tamper?: (r: ApprovalRequest) => ApprovalRequest } = {}) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  const developerId = `zns:dev:${createHash('sha256').update(raw).digest('hex').slice(0, 32)}`;
  const asked: ApprovalRequest[] = [];
  return {
    asked,
    developerId,
    signApproval: async (req: ApprovalRequest): Promise<SignedApproval> => {
      asked.push(req);
      const r = opts.tamper ? opts.tamper(req) : req;
      const statement = { v: 1 as const, kind: 'zynd.approval' as const, decision: 'approved' as const, developerId, handle: opts.handle ?? 'priya', assistantId: r.assistantId, assistantName: r.assistantName, ...(r.entityId ? { entityId: r.entityId } : {}), runId: r.runId, contentHash: r.contentHash, approvedAt: '2026-12-01T10:00:00.000Z' };
      const signature = sign(null, Buffer.from(APPROVAL_DOMAIN + canonicalJson(statement), 'utf8'), privateKey);
      return { statement, signature: `ed25519:${signature.toString('base64')}`, publicKey: `ed25519:${raw.toString('base64')}` };
    },
  };
}

let store: Store;
beforeEach(() => {
  store = createStore(':memory:', { log: { info: () => {} } });
  store.assistants.setEntity(U, L, 'zns:aaaa1111222233334444555566667777');
});
afterEach(() => store.close());

const add = (runId = '300', proofSources: ProofSource[] = [source]) => store.inbox.insertOnce(U, { assistantId: L, assistantName: 'Supplier Shield', runId, kind: 'review', title: 'Acme Ltd', reason: 'asks_before', draft: 'Verdict: Clear.', receipts: [receipt], proofSources }).item;

describe('approveInbox', () => {
  it('signs once, stores the signature with the exact body that was hashed, and records it', async () => {
    const signer = realSigner();
    const item = add();
    const done = await approveInbox({ store, signer }, U, item.id, 'priya-x7k2');
    expect(done).toMatchObject({ state: 'approved', approvedBy: 'priya-x7k2', signed: { by: 'priya', at: '2026-12-01T10:00:00.000Z' } });
    expect(done?.signed?.keyFingerprint).toMatch(/…/);
    expect(signer.asked).toHaveLength(1);
    const kept = store.inbox.signedOf(U, item.id);
    expect(sha(kept!.body)).toBe(signer.asked[0]?.contentHash);
    expect(JSON.parse(kept!.body)).toMatchObject({ assistant: { name: 'Supplier Shield', entityId: 'zns:aaaa1111222233334444555566667777' }, report: 'Verdict: Clear.', sources: [source] });
    expect(store.activity.count(U, 'review_approved')).toBe(1);
  });
  it('approving again, or at the same moment, signs and records once', async () => {
    const signer = realSigner();
    const item = add();
    const [a, b] = await Promise.all([approveInbox({ store, signer }, U, item.id), approveInbox({ store, signer }, U, item.id)]);
    expect(a?.state).toBe('approved');
    expect(b?.state).toBe('approved');
    const again = await approveInbox({ store, signer }, U, item.id);
    expect(again?.signed?.at).toBe(a?.signed?.at);
    expect(store.activity.count(U, 'review_approved')).toBe(1);
    expect(signer.asked.length).toBeLessThanOrEqual(2); // the two that raced; the third found it already handled
  });
  it('approves nothing when it cannot be signed: the item stays open and nothing is recorded', async () => {
    const item = add();
    await expect(approveInbox({ store, signer: { signApproval: async () => Promise.reject(new Error('gateway down')) } }, U, item.id)).rejects.toThrow('gateway down');
    expect(store.inbox.get(U, item.id)).toMatchObject({ state: 'open', signed: null, approvedBy: null });
    expect(store.inbox.signedOf(U, item.id)).toBeNull();
    expect(store.activity.count(U, 'review_approved')).toBe(0);
  });
  it('refuses an answer from the signer that is not about what was sent', async () => {
    const item = add();
    for (const tamper of [(r: ApprovalRequest) => ({ ...r, contentHash: 'f'.repeat(64) }), (r: ApprovalRequest) => ({ ...r, runId: '999' }), (r: ApprovalRequest) => ({ ...r, assistantName: 'Evil' })]) {
      await expect(approveInbox({ store, signer: realSigner({ tamper }) }, U, item.id)).rejects.toThrow(/not for this answer/);
    }
    expect(store.inbox.get(U, item.id)?.state).toBe('open');
  });
  it('is the person\'s own: another person cannot approve it, and an unknown item is nothing', async () => {
    const signer = realSigner();
    const item = add();
    expect(await approveInbox({ store, signer }, 'someone-else', item.id)).toBeNull();
    expect(await approveInbox({ store, signer }, U, 'nope')).toBeNull();
    expect(signer.asked).toHaveLength(0);
  });
  it('leaves an approval made before signing as it was, with no proof to download', () => {
    const item = add();
    store.inbox.resolve(U, item.id, 'approved', 'priya');
    expect(store.inbox.get(U, item.id)).toMatchObject({ state: 'approved', signed: null });
    expect(store.inbox.signedOf(U, item.id)).toBeNull();
  });
});

const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');

describe('the proof pack', () => {
  async function pack() {
    const item = add();
    await approveInbox({ store, signer: realSigner() }, U, item.id);
    const kept = store.inbox.signedOf(U, item.id)!;
    return buildPack(JSON.parse(kept.body), kept.signed);
  }
  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

  it('checks out as built, and says why', async () => {
    const p = await pack();
    expect(checkPack(p)).toEqual({ contentMatches: true, signatureValid: true, keyBindsDeveloper: true, statementMatchesBody: true, valid: true });
    expect(p.contentHash).toBe(hashBody(p.body));
    expect(p.howToCheck.length).toBeGreaterThan(3);
  });
  it.each([
    ['the report', (p: ProofPack) => void (p.body.report = 'Verdict: Stop.')],
    ['a sealed source', (p: ProofPack) => void (p.body.sources[0]!.attestation.data = '{"name":"ACME"}')],
    ['a receipt', (p: ProofPack) => void (p.body.receipts[0]!.verified = false)],
    ['the stated hash', (p: ProofPack) => void (p.contentHash = 'a'.repeat(64))],
    ['who approved', (p: ProofPack) => void (p.approval.statement.developerId = 'zns:dev:00000000000000000000000000000000')],
    ['when it was approved', (p: ProofPack) => void (p.approval.statement.approvedAt = '2025-01-01T00:00:00.000Z')],
    ['the signature', (p: ProofPack) => void (p.approval.signature = `ed25519:${Buffer.alloc(64, 1).toString('base64')}`)],
    ['the run it is about', (p: ProofPack) => void (p.body.runId = '999')],
  ])('does not check out when %s is changed afterwards', async (_what, change) => {
    const p = clone(await pack());
    change(p);
    expect(checkPack(p).valid).toBe(false);
  });
  it('does not check out under someone else\'s key, even a valid one of their own', async () => {
    const p = clone(await pack());
    const other = await (async () => {
      const item = add('301');
      await approveInbox({ store, signer: realSigner() }, U, item.id);
      return clone(buildPack(JSON.parse(store.inbox.signedOf(U, item.id)!.body), store.inbox.signedOf(U, item.id)!.signed));
    })();
    p.approval.publicKey = other.approval.publicKey;
    expect(checkPack(p)).toMatchObject({ signatureValid: false, keyBindsDeveloper: false, valid: false });
  });
  it('never throws on junk', () => {
    for (const junk of [null, 5, 'x', {}, { format: 'zynd-proof-pack', version: 1, body: {}, approval: {} }, { format: 'zynd-proof-pack', version: 1, body: {}, approval: { statement: {}, signature: 5, publicKey: [] } }]) expect(checkPack(junk).valid).toBe(false);
  });
  it('hashes the same text on every machine: canonical JSON has sorted keys and no spaces', () => {
    // The same literal is asserted against the Gateway's canonicalJson in test/approvals.test.ts.
    expect(canonicalJson({ b: [1, { z: null, a: 'x' }], a: true })).toBe('{"a":true,"b":[1,{"a":"x","z":null}]}');
    // a key with no value is not there, as it is not in the saved file
    expect(canonicalJson({ a: 1, c: undefined })).toBe('{"a":1}');
  });
  it('a key is shown only by its ends', () => {
    expect(fingerprint('ed25519:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')).toBe('AAAAAA…AAAAAA');
  });

  describe('the standalone checker (needs only Node)', () => {
    const run = (p: unknown) => {
      const dir = mkdtempSync(path.join(tmpdir(), 'pack-'));
      try {
        const file = path.join(dir, 'pack.json');
        writeFileSync(file, JSON.stringify(p));
        return spawnSync(process.execPath, [SCRIPT, file], { encoding: 'utf8' });
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };
    it('passes a real pack, and says what it checked', async () => {
      // No sealed sources here: re-checking those needs AirnodeHub signatures, which the Gateway's own tests cover.
      const item = add('302', []);
      await approveInbox({ store, signer: realSigner() }, U, item.id);
      const kept = store.inbox.signedOf(U, item.id)!;
      const r = run(buildPack(JSON.parse(kept.body), kept.signed));
      expect(r.status, r.stdout + r.stderr).toBe(0);
      expect(r.stdout).toMatch(/✓ signature {2}valid Ed25519 signature by @priya/);
      expect(r.stdout).toMatch(/✓ content/);
      expect(r.stdout).toMatch(/✓ person/);
      expect(r.stdout).toMatch(/✓ subject/);
      expect(r.stdout).toMatch(/This proof pack checks out/);
    });
    it('fails a pack changed after signing, and the checks agree with the in-app check', async () => {
      const item = add('303', []);
      await approveInbox({ store, signer: realSigner() }, U, item.id);
      const kept = store.inbox.signedOf(U, item.id)!;
      const good = buildPack(JSON.parse(kept.body), kept.signed);
      const bad = clone(good);
      bad.body.report = 'Verdict: Stop.';
      const r = run(bad);
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/✗ content/);
      expect(r.stdout).toMatch(/does NOT check out/);
      expect(checkPack(bad).valid).toBe(false);
      expect(checkPack(good).valid).toBe(true);
    });
    it('refuses something that is not a pack, and a missing file', () => {
      expect(run({ hello: 'world' }).status).toBe(1);
      expect(() => execFileSync(process.execPath, [SCRIPT, '/nonexistent/pack.json'], { stdio: 'pipe' })).toThrow();
      expect(spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' }).status).toBe(2);
    });
  });
});

describe('buildBody', () => {
  it('holds exactly the report, its receipts and its sources', () => {
    const b = buildBody({ assistantId: L, assistantName: 'Shield', runId: '1', title: 't', report: 'r', receipts: [receipt], sources: [source] });
    expect(Object.keys(b).sort()).toEqual(['assistant', 'receipts', 'report', 'runId', 'sources', 'title', 'v']);
    expect(b.assistant).toEqual({ id: L, name: 'Shield' });
  });
});
