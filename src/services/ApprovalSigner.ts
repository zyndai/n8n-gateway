// C21: a person's approval, signed with their own Zynd key. Studio never holds the key: it sends what was approved (a hash
// of the proof pack), the Gateway adds who and when from its own session and clock, signs, and returns the signature.
//
//   message   = "ZYND-APPROVAL-v1\n" + canonicalJson(statement)
//   signature = Ed25519 over the UTF-8 bytes of that message, with the developer key
//   anyone    = checks the signature with the public key in the statement's pack, and that the key hashes to the
//               developer id (the id IS derived from the key), and, if they want, that the registry lists the same key.
//
// The statement says "approved" and nothing else: a signature is only ever made for an approval the person chose to give.
import { ed25519 } from '@noble/curves/ed25519.js';
import { ApiError } from '../errors.js';
import type { AgentDnsClient } from './AgentDnsClient.js';
import { LOOKUP_TIMEOUT_MS } from './AgentDnsClient.js';
import type { DeveloperDirectory } from './DeveloperStore.js';
import { canonicalJson } from './canonical.js';
import { developerIdFor, publicKeyString, type IdentityService } from './IdentityService.js';

export const APPROVAL_DOMAIN = 'ZYND-APPROVAL-v1\n';
const ED = 'ed25519:';

/** What Studio asks to have signed. */
export interface ApprovalInput {
  assistantId: string;
  assistantName: string;
  /** The assistant's network id, when it has been published. */
  entityId?: string;
  runId: string;
  /** SHA-256 (hex) of the proof pack's body: the report, its sources and its receipts. */
  contentHash: string;
}

/** What is signed. */
export interface ApprovalStatement extends ApprovalInput {
  v: 1;
  kind: 'zynd.approval';
  decision: 'approved';
  developerId: string;
  handle?: string;
  /** From the Gateway's clock, never from the request. */
  approvedAt: string;
}

export interface SignedApproval {
  statement: ApprovalStatement;
  signature: string;
  publicKey: string;
}

export interface ApprovalCheck {
  /** The signature is valid for this statement under this public key. */
  signatureValid: boolean;
  /** The public key hashes to the developer id in the statement. */
  keyBindsDeveloper: boolean;
  /** The registry lists the same key for the developer. Null when the registry could not be asked. */
  registryKeyMatches: boolean | null;
  /** All of the above that could be checked passed. */
  valid: boolean;
}

export interface ApprovalSignerDeps {
  identity: Pick<IdentityService, 'withDeveloperKeypair'>;
  developers: Pick<DeveloperDirectory, 'findByDeveloperId'>;
  registry: Pick<AgentDnsClient, 'getDeveloper'>;
  now?: () => Date;
}

const text = (v: unknown, name: string, max: number): string => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new ApiError('BAD_REQUEST', `${name} must be a non-empty string of at most ${max} characters`);
  return v.trim();
};

/** The input of a sign request, checked and cut down to exactly the fields that are signed. */
export function parseApprovalInput(raw: unknown): ApprovalInput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ApiError('BAD_REQUEST', 'Expected a JSON object');
  const b = raw as Record<string, unknown>;
  const contentHash = text(b.contentHash, 'contentHash', 64).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(contentHash)) throw new ApiError('BAD_REQUEST', 'contentHash must be a SHA-256 in hex (64 characters)');
  const entityId = b.entityId === undefined || b.entityId === null ? undefined : text(b.entityId, 'entityId', 100);
  if (entityId !== undefined && !/^zns:[A-Za-z0-9_-]{8,80}$/.test(entityId)) throw new ApiError('BAD_REQUEST', 'entityId must be a network id such as zns:0ee8…');
  return {
    assistantId: text(b.assistantId, 'assistantId', 100),
    assistantName: text(b.assistantName, 'assistantName', 100),
    ...(entityId ? { entityId } : {}),
    runId: text(b.runId, 'runId', 100),
    contentHash,
  };
}

/**
 * The bytes that are signed. The statement is taken through JSON first, so it reads exactly as it does to anyone who checks the
 * signature from the file it was saved in (a key with no value is not there), whatever the object held in memory.
 */
export const approvalMessage = (statement: ApprovalStatement): Uint8Array => new TextEncoder().encode(APPROVAL_DOMAIN + canonicalJson(JSON.parse(JSON.stringify(statement)) as unknown));

const stripPrefix = (s: string): string => (s.startsWith(ED) ? s.slice(ED.length) : s);
const fromB64 = (s: string): Uint8Array => new Uint8Array(Buffer.from(stripPrefix(s), 'base64'));

/** The checks that need no network: the signature, and that the key is the developer's own. */
export function checkApprovalOffline(signed: SignedApproval): Pick<ApprovalCheck, 'signatureValid' | 'keyBindsDeveloper'> {
  try {
    const key = fromB64(signed.publicKey);
    const sig = fromB64(signed.signature);
    const signatureValid = key.length === 32 && sig.length === 64 && ed25519.verify(sig, approvalMessage(signed.statement), key);
    return { signatureValid, keyBindsDeveloper: key.length === 32 && developerIdFor(key) === signed.statement.developerId };
  } catch {
    return { signatureValid: false, keyBindsDeveloper: false };
  }
}

export class ApprovalSigner {
  private readonly now: () => Date;

  constructor(private readonly deps: ApprovalSignerDeps) {
    this.now = deps.now ?? (() => new Date());
  }

  async sign(developerId: string, input: ApprovalInput): Promise<SignedApproval> {
    const row = await this.deps.developers.findByDeveloperId(developerId);
    const statement: ApprovalStatement = {
      v: 1,
      kind: 'zynd.approval',
      decision: 'approved',
      developerId,
      ...(row?.username ? { handle: row.username } : {}),
      assistantId: input.assistantId,
      assistantName: input.assistantName,
      ...(input.entityId ? { entityId: input.entityId } : {}),
      runId: input.runId,
      contentHash: input.contentHash,
      approvedAt: this.now().toISOString(),
    };
    return this.deps.identity.withDeveloperKeypair(developerId, (kp) => ({
      statement,
      signature: `${ED}${Buffer.from(ed25519.sign(approvalMessage(statement), kp.privateKey)).toString('base64')}`,
      publicKey: publicKeyString(kp.publicKey),
    }));
  }

  /** Re-checks a signed approval, and asks the registry whether it lists the same key (null if it cannot be asked). */
  async check(signed: SignedApproval): Promise<ApprovalCheck> {
    const offline = checkApprovalOffline(signed);
    let registryKeyMatches: boolean | null = null;
    try {
      const dev = await this.deps.registry.getDeveloper(signed.statement.developerId, LOOKUP_TIMEOUT_MS);
      registryKeyMatches = Boolean(dev?.public_key && stripPrefix(dev.public_key) === stripPrefix(signed.publicKey));
    } catch {
      registryKeyMatches = null;
    }
    return { ...offline, registryKeyMatches, valid: offline.signatureValid && offline.keyBindsDeveloper && registryKeyMatches !== false };
  }
}

/** The body of a verify request, shaped and bounded before anything is checked. */
export function parseSignedApproval(raw: unknown): SignedApproval {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ApiError('BAD_REQUEST', 'Expected a JSON object');
  const b = raw as Record<string, unknown>;
  const s = b.statement;
  if (!s || typeof s !== 'object' || Array.isArray(s) || JSON.stringify(s).length > 4096) throw new ApiError('BAD_REQUEST', 'statement must be the signed statement object');
  const st = s as Record<string, unknown>;
  if (st.v !== 1 || st.kind !== 'zynd.approval' || st.decision !== 'approved' || typeof st.developerId !== 'string' || typeof st.approvedAt !== 'string') throw new ApiError('BAD_REQUEST', 'statement is not an approval');
  return { statement: s as ApprovalStatement, signature: text(b.signature, 'signature', 200), publicKey: text(b.publicKey, 'publicKey', 200) };
}
