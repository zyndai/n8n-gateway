#!/usr/bin/env node
// Checks a Zynd Studio proof pack (the file "Download proof" gives you), without Studio, the Gateway or any network.
//
//   node scripts/verify-proof-pack.mjs <proof-pack.json> [--online]
//
// It needs only Node 20 or later. What it checks, and what each check means:
//
//   1. content   the report, receipts and sources in "body" hash (SHA-256 of canonical JSON) to the number in the pack AND to
//                the number inside the approval, so none of it was changed after the person signed.
//   2. signature the approval carries a valid Ed25519 signature, made with the public key written in the pack.
//   3. person    that key is the approver's own: their Zynd id ("zns:dev:...") is derived from it, so only the holder of the
//                matching private key could have signed under that id.
//   4. subject   what was signed is about this very report: the same run and the same assistant.
//   5. sources   (optional) each sealed AirnodeHub answer is re-checked: its request hash, and the address that signed it.
//                This needs "@noble/curves" and "@noble/hashes" (npm i @noble/curves @noble/hashes); without them the sources
//                are only listed. With --online it also reads each listing to confirm the signer is the one it publishes.
//
// Exit code 0 only when checks 1-4 pass (and, when the packages are there, every source checks out).
import { createHash, createPublicKey, verify } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { TextEncoder } from 'node:util';

const { AbortSignal } = globalThis;

const args = process.argv.slice(2);
const online = args.includes('--online');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Usage: node scripts/verify-proof-pack.mjs <proof-pack.json> [--online]');
  process.exit(2);
}

let pack;
try {
  pack = JSON.parse(readFileSync(file, 'utf8'));
} catch (err) {
  console.error(`Could not read ${file}: ${err.message}`);
  process.exit(2);
}

const ok = [];
const bad = [];
const note = (pass, text) => (pass ? ok : bad).push(text);

// Sorted keys, no spaces: the same text the Gateway and Studio signed.
function canonicalJson(value) {
  if (value === null || value === undefined) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) throw new Error('non-finite number');
      return Object.is(value, -0) ? '0' : JSON.stringify(value);
    case 'string':
      return JSON.stringify(value);
    case 'object': {
      if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
      const entries = Object.entries(value).filter(([, v]) => v !== undefined);
      entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
    }
    default:
      throw new Error(`unsupported value: ${typeof value}`);
  }
}

const unprefix = (s) => String(s).replace(/^ed25519:/, '');
const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

function checkApproval() {
  if (!pack || pack.format !== 'zynd-proof-pack' || pack.version !== 1 || !pack.body || !pack.approval?.statement) {
    note(false, 'This is not a Zynd proof pack (format "zynd-proof-pack", version 1).');
    return;
  }
  const { statement, signature, publicKey } = pack.approval;
  const hash = createHash('sha256').update(canonicalJson(pack.body), 'utf8').digest('hex');
  const contentOk = pack.contentHash === hash && statement.contentHash === hash;
  note(contentOk, contentOk ? `content    the report and its sources hash to ${hash.slice(0, 16)}…, the number the person signed` : `content    the report or its sources were changed after signing (they hash to ${hash.slice(0, 16)}…, the person signed ${String(statement.contentHash).slice(0, 16)}…)`);

  const key = Buffer.from(unprefix(publicKey), 'base64');
  const sig = Buffer.from(unprefix(signature), 'base64');
  let valid = false;
  if (key.length === 32 && sig.length === 64) {
    try {
      const pub = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, key]), format: 'der', type: 'spki' });
      valid = verify(null, Buffer.from(`ZYND-APPROVAL-v1\n${canonicalJson(statement)}`, 'utf8'), pub, sig);
    } catch {
      valid = false;
    }
  }
  note(valid, valid ? `signature  valid Ed25519 signature by ${statement.handle ? `@${statement.handle}` : statement.developerId} on ${statement.approvedAt}` : 'signature  the signature is not valid for this approval');

  const derived = key.length === 32 ? `zns:dev:${createHash('sha256').update(key).digest('hex').slice(0, 32)}` : null;
  note(derived !== null && derived === statement.developerId, derived === statement.developerId ? `person     the key belongs to ${statement.developerId}` : `person     the key does not belong to ${statement.developerId}`);

  const b = pack.body;
  const same = statement.runId === b.runId && statement.assistantId === b.assistant?.id && statement.assistantName === b.assistant?.name && (statement.entityId ?? null) === (b.assistant?.entityId ?? null);
  note(same, same ? `subject    approves "${b.title}" by ${b.assistant?.name} (run ${b.runId})` : 'subject    the approval is about a different run or assistant than the report');
}

// ---- optional: the sealed sources -------------------------------------------------------------------------------------

const canonicalEntries = (v) => (Array.isArray(v) ? v.map(canonicalEntries) : v && typeof v === 'object' ? Object.keys(v).filter((k) => v[k] !== undefined).sort(byCodePoint).map((k) => [k, canonicalEntries(v[k])]) : v);
function byCodePoint(a, b) {
  const x = Array.from(a);
  const y = Array.from(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = x[i].codePointAt(0) - y[i].codePointAt(0);
    if (d !== 0) return d;
  }
  return x.length - y.length;
}

async function checkSources() {
  const sources = Array.isArray(pack?.body?.sources) ? pack.body.sources : [];
  if (sources.length === 0) return console.log('sources    none: this approval rested on no sealed source');
  let noble;
  try {
    const [curves, hashes] = await Promise.all([import('@noble/curves/secp256k1.js'), import('@noble/hashes/sha3.js')]);
    noble = { secp256k1: curves.secp256k1, keccak: hashes.keccak_256 };
  } catch {
    console.log(`sources    ${sources.length} sealed source(s) are listed below. To re-check their signatures run: npm i @noble/curves @noble/hashes`);
    for (const s of sources) console.log(`           - ${s.source}${s.via ? ` (via ${s.via})` : ''}: ${s.operation} at ${s.listingUrl}`);
    return;
  }
  const hex = (u) => Buffer.from(u).toString('hex');
  const fromHex = (h) => Uint8Array.from(Buffer.from(String(h).replace(/^0x/, ''), 'hex'));
  for (const s of sources) {
    const label = `${s.source}${s.via ? ` (via ${s.via})` : ''}`;
    try {
      const a = s.attestation;
      const requestHash = `0x${hex(noble.keccak(new TextEncoder().encode(JSON.stringify([s.operation, canonicalEntries(s.parameters ?? {})]))))}`;
      const hashOk = requestHash.toLowerCase() === String(a.requestHash).toLowerCase();
      const ts = new Uint8Array(32);
      let t = BigInt(a.timestamp);
      for (let i = 31; i >= 0; i--) {
        ts[i] = Number(t & 0xffn);
        t >>= 8n;
      }
      const body = new TextEncoder().encode(a.data);
      const packed = new Uint8Array(64 + body.length);
      packed.set(fromHex(a.requestHash), 0);
      packed.set(ts, 32);
      packed.set(body, 64);
      const prefix = new TextEncoder().encode('\x19Ethereum Signed Message:\n32');
      const eip = new Uint8Array(prefix.length + 32);
      eip.set(prefix, 0);
      eip.set(noble.keccak(packed), prefix.length);
      const digest = noble.keccak(eip);
      const raw = fromHex(a.signature);
      const v = raw[64] >= 27 ? raw[64] - 27 : raw[64];
      const pub = noble.secp256k1.recoverPublicKey(Uint8Array.from([v, ...raw.slice(0, 64)]), digest, { prehash: false });
      const uncompressed = noble.secp256k1.Point.fromBytes(pub).toBytes(false);
      const signer = `0x${hex(noble.keccak(uncompressed.slice(1)).slice(-20))}`;
      let published = null;
      if (online) {
        const res = await fetch(s.listingUrl, { headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15000) }).catch(() => null);
        const doc = res?.ok ? await res.json().catch(() => null) : null;
        published = typeof doc?.['x-airnode']?.address === 'string' ? doc['x-airnode'].address : null;
      }
      const signerOk = published === null ? null : published.toLowerCase() === signer.toLowerCase();
      const pass = hashOk && signerOk !== false;
      note(pass, `source     ${label}: request ${hashOk ? 'matches' : 'DOES NOT match'}, signed by ${signer}${published === null ? (online ? ' (the listing did not publish a signer to compare)' : ' (run with --online to compare it with the address the listing publishes)') : signerOk ? ' = the listing\'s published signer' : ` but the listing publishes ${published}`}`);
    } catch (err) {
      note(false, `source     ${label}: could not be checked (${err.message})`);
    }
  }
}

checkApproval();
await checkSources();
for (const line of ok) console.log(`✓ ${line}`);
for (const line of bad) console.log(`✗ ${line}`);
console.log(bad.length === 0 ? '\nThis proof pack checks out.' : '\nThis proof pack does NOT check out.');
process.exit(bad.length === 0 ? 0 : 1);
