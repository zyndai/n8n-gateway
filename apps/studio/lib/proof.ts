// The proof pack of an approval (C21): one file that holds the report the person approved, every receipt and every sealed
// source behind it, and the approval signed with their own Zynd key. Anyone can check it later without Studio:
//
//   1. the hash of `body` (canonical JSON, SHA-256) is the one the person's key signed,
//   2. the signature is valid under the public key in the pack,
//   3. that key belongs to the person: their Zynd id is derived from it (`zns:dev:` + the first 16 bytes of SHA-256, in hex),
//   4. what was signed is about this very report (same run, same assistant).
//
// The same four checks are in `scripts/verify-proof-pack.mjs`, which needs nothing but Node. They use only Node's own crypto, so
// no package is needed to check a pack. The sealed sources inside can be checked on their own with AirnodeHub's signer (see
// the script). Pure and server-side: it reads no network.
import { createHash, createPublicKey, verify } from 'node:crypto';
import type { SourceReceipt } from './contracts';
import type { SignedApproval } from './gateway/client';
import type { ProofSource } from './n8n/receipts';

export const APPROVAL_DOMAIN = 'ZYND-APPROVAL-v1\n';
export const PACK_FORMAT = 'zynd-proof-pack';

/** Sorted keys, no spaces: byte-identical to the Gateway's `canonicalJson` for the values a pack holds. */
export function canonicalJson(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) throw new Error('canonicalJson: non-finite number');
      return Object.is(value, -0) ? '0' : JSON.stringify(value);
    case 'string':
      return JSON.stringify(value);
    case 'object': {
      if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
      const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
      entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
    }
    default:
      throw new Error(`canonicalJson: unsupported value type: ${typeof value}`);
  }
}

export const sha256Hex = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

/** What the person approved, and what it rested on. This is what the signature covers (by its hash). */
export interface ProofBody {
  v: 1;
  assistant: { id: string; name: string; entityId?: string };
  runId: string;
  /** The short title of the question. */
  title: string;
  /** The report as the person saw it when they approved. */
  report: string;
  /** The receipts shown with it, as Studio showed them. */
  receipts: SourceReceipt[];
  /** The signed answers behind the sealed receipts, exactly as the sources sent them. */
  sources: ProofSource[];
}

export function buildBody(input: { assistantId: string; assistantName: string; entityId?: string | null; runId: string; title: string; report: string; receipts: readonly SourceReceipt[]; sources: readonly ProofSource[] }): ProofBody {
  return {
    v: 1,
    assistant: { id: input.assistantId, name: input.assistantName, ...(input.entityId ? { entityId: input.entityId } : {}) },
    runId: input.runId,
    title: input.title,
    report: input.report,
    receipts: [...input.receipts],
    sources: [...input.sources],
  };
}

/** The hash the person's key signs for this body. */
export const hashBody = (body: ProofBody): string => sha256Hex(canonicalJson(body));

export interface ProofPack {
  format: typeof PACK_FORMAT;
  version: 1;
  /** SHA-256 of the canonical JSON of `body`: the number the signature covers. Recomputed by anyone who checks. */
  contentHash: string;
  body: ProofBody;
  approval: SignedApproval;
  howToCheck: string[];
}

export const HOW_TO_CHECK: string[] = [
  'Run: node scripts/verify-proof-pack.mjs <this file>   (the script is in the zynd-n8n-gateway repository and needs only Node).',
  'It recomputes the SHA-256 of "body" written as canonical JSON (keys sorted, no spaces) and compares it with "contentHash" and with the hash inside the signed statement.',
  'It checks the Ed25519 signature over "ZYND-APPROVAL-v1\\n" + canonical JSON of "approval.statement" with "approval.publicKey".',
  'It checks the key belongs to the approver: "approval.statement.developerId" is "zns:dev:" + the first 16 bytes of SHA-256 of the public key, in hex.',
  'Each entry in "body.sources" is a signed AirnodeHub answer. Its signer is the address the listing at "listingUrl" publishes as "x-airnode.address".',
];

export function buildPack(body: ProofBody, approval: SignedApproval): ProofPack {
  return { format: PACK_FORMAT, version: 1, contentHash: hashBody(body), body, approval, howToCheck: HOW_TO_CHECK };
}

const ED_PREFIX = 'ed25519:';
/** The fixed start of an Ed25519 public key in SPKI form; the 32 key bytes follow. */
const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const unprefix = (s: string): string => (s.startsWith(ED_PREFIX) ? s.slice(ED_PREFIX.length) : s);
const bytes = (s: string): Buffer => Buffer.from(unprefix(s), 'base64');

/** First and last 6 characters of a public key, to recognise it by and not to use. */
export function fingerprint(publicKey: string): string {
  const k = unprefix(publicKey);
  return k.length > 14 ? `${k.slice(0, 6)}…${k.slice(-6)}` : k;
}

export interface PackCheck {
  /** `body` hashes to `contentHash` and to the hash the person's key signed. */
  contentMatches: boolean;
  signatureValid: boolean;
  keyBindsDeveloper: boolean;
  /** The signed statement is about this body's assistant and run. */
  statementMatchesBody: boolean;
  valid: boolean;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks a pack the way a stranger would. Never throws: anything it cannot read is a failed check. */
export function checkPack(raw: unknown): PackCheck {
  const none: PackCheck = { contentMatches: false, signatureValid: false, keyBindsDeveloper: false, statementMatchesBody: false, valid: false };
  try {
    if (!isObj(raw) || raw.format !== PACK_FORMAT || raw.version !== 1 || !isObj(raw.body) || !isObj(raw.approval)) return none;
    const body = raw.body as unknown as ProofBody;
    const approval = raw.approval as unknown as SignedApproval;
    const st = approval.statement;
    const actual = sha256Hex(canonicalJson(body));
    const contentMatches = raw.contentHash === actual && st.contentHash === actual;

    const key = bytes(approval.publicKey);
    const sig = bytes(approval.signature);
    let signatureValid = false;
    if (key.length === 32 && sig.length === 64) {
      const publicKey = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, key]), format: 'der', type: 'spki' });
      signatureValid = verify(null, Buffer.from(APPROVAL_DOMAIN + canonicalJson(st), 'utf8'), publicKey, sig);
    }
    const keyBindsDeveloper = key.length === 32 && st.developerId === `zns:dev:${createHash('sha256').update(key).digest('hex').slice(0, 32)}`;
    const statementMatchesBody = st.runId === body.runId && st.assistantId === body.assistant?.id && st.assistantName === body.assistant?.name && (st.entityId ?? null) === (body.assistant?.entityId ?? null);
    return { contentMatches, signatureValid, keyBindsDeveloper, statementMatchesBody, valid: contentMatches && signatureValid && keyBindsDeveloper && statementMatchesBody };
  } catch {
    return none;
  }
}
