// Zynd Studio passports (docs/studio/DESIGN.md §5): real cryptographic checks of an owner's and an assistant's
// identity. Read-only: nothing here writes to the database, and private keys, nonces and signatures never leave
// this file (the result carries check names and a short key fingerprint only).
//
// The registry's own `verified` flag on a handle is self-asserted (`POST /v1/handles/{h}/verify` with method
// "github" records a claim and checks nothing), so it is never consulted. What is checked instead:
//   Owner: the registry key hashes to the developer id; the handle resolves to this developer; the key Zynd holds
//          is the registry's key; and a fresh signature made with the held key verifies against the registry's key.
//   Agent: the registry knows the entity under its derived key; the id follows from that key; the agent card is
//          signed by that key; the owner signed for the agent (derivation proof) and the registry says the same owner.
import { ed25519 } from '@noble/curves/ed25519.js';
import { randomBytes } from 'node:crypto';
import { ApiError } from '../errors.js';
import { AgentDnsError, LOOKUP_TIMEOUT_MS, type AgentDnsClient } from './AgentDnsClient.js';
import type { AgentCardService } from './AgentCard.js';
import type { DeveloperDirectory } from './DeveloperStore.js';
import { canonicalJson } from './canonical.js';
import { developerIdFor, entityIdFor, publicKeyString, verifyDerivationProof, type DerivationProof, type IdentityService } from './IdentityService.js';
import type { ListingStoreLike } from './ListingStore.js';

export type IdentityStatus = 'verified' | 'failed' | 'unavailable';

export type IdentityReason =
  | 'not_published'
  | 'not_registered'
  | 'registry_key_mismatch'
  | 'handle_mismatch'
  | 'stored_key_mismatch'
  | 'signature_invalid'
  | 'card_signature_invalid'
  | 'owner_proof_invalid'
  | 'registry_owner_mismatch'
  | 'registry_unavailable';

export interface IdentityResult {
  subject: { type: 'owner' | 'agent'; id: string; handle?: string; draftId?: string; networkId?: string; keyFingerprint?: string };
  status: IdentityStatus;
  reason?: IdentityReason;
  checks: { name: string; ok: boolean }[];
  checkedAt: string;
}

export interface IdentityProofDeps {
  registry: Pick<AgentDnsClient, 'getDeveloper' | 'getHandle' | 'getEntity'>;
  developers: Pick<DeveloperDirectory, 'findByDeveloperId'>;
  identity: Pick<IdentityService, 'withDeveloperKeypair' | 'getListingKeypair'>;
  store: Pick<ListingStoreLike, 'getOwned'>;
  cards: Pick<AgentCardService, 'build'>;
  now?: () => Date;
  /** 32 random bytes; tests pass a fixed value. */
  nonce?: () => Uint8Array;
}

const ED = 'ed25519:';
const stripPrefix = (s: string): string => (s.startsWith(ED) ? s.slice(ED.length) : s);
const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');
const b64urlToBytes = (s: string): Uint8Array => new Uint8Array(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
const keyBytes = (s: string): Uint8Array => new Uint8Array(Buffer.from(stripPrefix(s), 'base64'));

/** First and last 6 characters of a public key's base64, for the evidence list: enough to recognise, not to use. */
export function fingerprintOf(publicKey: string): string {
  const k = stripPrefix(publicKey);
  return k.length > 14 ? `${k.slice(0, 6)}…${k.slice(-6)}` : k;
}

/** Ed25519 verify that returns false instead of throwing on bad input. */
function verifies(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean {
  try {
    return signature.length === 64 && publicKey.length === 32 && ed25519.verify(signature, message, publicKey);
  } catch {
    return false;
  }
}

/** The registry could not be asked (or answered with a server error): not a failed identity, just no answer. */
function isOutage(err: unknown): boolean {
  return err instanceof AgentDnsError && (err.status === undefined || err.status >= 500 || err.status === 429 || err.status === 408);
}

class Checks {
  readonly list: { name: string; ok: boolean }[] = [];
  reason: IdentityReason | undefined;
  /** Records a check. The first one that fails decides the reason. Returns `ok`. */
  add(name: string, ok: boolean, reason: IdentityReason): boolean {
    this.list.push({ name, ok });
    if (!ok && !this.reason) this.reason = reason;
    return ok;
  }
}

export class IdentityProof {
  private readonly now: () => Date;
  private readonly nonce: () => Uint8Array;

  constructor(private readonly deps: IdentityProofDeps) {
    this.now = deps.now ?? (() => new Date());
    this.nonce = deps.nonce ?? (() => randomBytes(32));
  }

  /** The signed-in developer's own passport. */
  async verifyOwner(developerId: string): Promise<IdentityResult> {
    const checkedAt = this.now().toISOString();
    const row = await this.deps.developers.findByDeveloperId(developerId);
    const subject: IdentityResult['subject'] = { type: 'owner', id: developerId, ...(row?.username ? { handle: row.username } : {}) };
    const result = (status: IdentityStatus, checks: Checks, reason?: IdentityReason): IdentityResult => ({
      subject,
      status,
      ...(reason ? { reason } : {}),
      checks: checks.list,
      checkedAt,
    });
    const checks = new Checks();
    try {
      const dev = await this.deps.registry.getDeveloper(developerId, LOOKUP_TIMEOUT_MS);
      if (!dev?.public_key) return result('failed', checks, 'not_registered');
      subject.keyFingerprint = fingerprintOf(dev.public_key);
      const registryKey = keyBytes(dev.public_key);

      checks.add('registry_key_binds_id', registryKey.length === 32 && developerIdFor(registryKey) === developerId, 'registry_key_mismatch');

      let handleOk = false;
      if (row?.username) {
        const h = await this.deps.registry.getHandle(row.username, LOOKUP_TIMEOUT_MS);
        handleOk = h !== null && h.developer_id === developerId && h.handle === row.username;
      }
      checks.add('handle_resolves', handleOk, 'handle_mismatch');

      // The key Zynd holds must be the registry's key; only then can a signature made with it prove anything.
      const proved = await this.deps.identity
        .withDeveloperKeypair(developerId, (kp) => {
          const holdsKey = b64(kp.publicKey) === stripPrefix(dev.public_key as string);
          const storedMatches = !row?.publicKey || stripPrefix(row.publicKey) === b64(kp.publicKey);
          const nonce = Buffer.from(this.nonce()).toString('hex');
          const message = new TextEncoder().encode(`ZYND-OWNER-PROOF-v1\n${nonce}\n${developerId}\n${this.now().toISOString()}`);
          const signature = ed25519.sign(message, kp.privateKey);
          // Verified with the REGISTRY's key, not the one we hold: that is what makes the check independent.
          return { stored: holdsKey && storedMatches, live: verifies(signature, message, registryKey) };
        })
        .catch((err: unknown) => {
          // A key that cannot be read or does not match its stored public key is a failed check, not an outage.
          if (err instanceof ApiError) return { stored: false, live: false, skipped: true };
          throw err;
        });
      checks.add('stored_key_matches', proved.stored, 'stored_key_mismatch');
      if (!('skipped' in proved)) checks.add('live_signature', proved.live, 'signature_invalid');
      return result(checks.reason ? 'failed' : 'verified', checks, checks.reason);
    } catch (err) {
      if (isOutage(err)) return result('unavailable', checks, 'registry_unavailable');
      throw err;
    }
  }

  /**
   * Any agent's passport, from its public card (C14). The card is untrusted input (Studio fetched it from the address the
   * registry lists); every check ties it back to what the REGISTRY says: the entity's key, the id that follows from that
   * key, the card's own signature, and the owner's derivation proof against the owner's key in the registry. An entity the
   * registry gives no owner cannot have its proof tied to anyone, so it does not pass.
   */
  async verifyEntity(entityId: string, card: Record<string, unknown>): Promise<IdentityResult> {
    const checkedAt = this.now().toISOString();
    const subject: IdentityResult['subject'] = { type: 'agent', id: entityId, networkId: entityId };
    const checks = new Checks();
    const result = (status: IdentityStatus, reason?: IdentityReason): IdentityResult => ({ subject, status, ...(reason ? { reason } : {}), checks: checks.list, checkedAt });
    try {
      const entity = await this.deps.registry.getEntity(entityId, LOOKUP_TIMEOUT_MS);
      if (!entity?.public_key) return result('failed', 'not_registered');
      subject.keyFingerprint = fingerprintOf(entity.public_key);
      const registryKey = keyBytes(entity.public_key);
      const zynd = (card['x-zynd'] ?? {}) as { publicKey?: unknown; developerProof?: DerivationProof };
      const cardKey = typeof zynd.publicKey === 'string' ? zynd.publicKey : undefined;

      // The card must name the key the registry holds for this entity.
      checks.add('registry_entity_key', cardKey !== undefined && stripPrefix(cardKey) === stripPrefix(entity.public_key), 'registry_key_mismatch');
      checks.add('id_derives_from_key', registryKey.length === 32 && entityIdFor(registryKey) === entityId, 'registry_key_mismatch');
      checks.add('card_signature', cardVerifies(card, entity.public_key), 'card_signature_invalid');

      const ownerId = entity.developer_id;
      const owner = ownerId ? await this.deps.registry.getDeveloper(ownerId, LOOKUP_TIMEOUT_MS) : null;
      const proof = zynd.developerProof;
      checks.add(
        'owner_signed_agent',
        Boolean(proof && owner?.public_key && stripPrefix(proof.developer_public_key) === stripPrefix(owner.public_key) && verifyDerivationProof(proof, entity.public_key)),
        'owner_proof_invalid',
      );
      return result(checks.reason ? 'failed' : 'verified', checks.reason);
    } catch (err) {
      if (isOutage(err)) return result('unavailable', 'registry_unavailable');
      throw err;
    }
  }

  /** One assistant's passport. 404 (NOT_FOUND) when the developer does not own it. */
  async verifyAgent(developerId: string, listingId: string): Promise<IdentityResult> {
    const owned = await this.deps.store.getOwned(developerId, listingId);
    if (!owned) throw new ApiError('NOT_FOUND', 'Listing not found');
    const { listing } = owned;
    const checkedAt = this.now().toISOString();
    const subject: IdentityResult['subject'] = { type: 'agent', id: listingId };
    const checks = new Checks();
    const result = (status: IdentityStatus, reason?: IdentityReason): IdentityResult => ({ subject, status, ...(reason ? { reason } : {}), checks: checks.list, checkedAt });

    // A draft has no network identity yet: it only has the draft id. Nothing to check, and it must not pass.
    if (!listing.entityId) {
      subject.draftId = listingId;
      return result('failed', 'not_published');
    }
    const entityId = listing.entityId;
    subject.networkId = entityId;
    try {
      const [entity, owner, agent] = await Promise.all([
        this.deps.registry.getEntity(entityId, LOOKUP_TIMEOUT_MS),
        this.deps.registry.getDeveloper(developerId, LOOKUP_TIMEOUT_MS),
        this.deps.identity.getListingKeypair({ listingId: listing.id, developerId: listing.developerId, derivedKeyIndex: listing.derivedKeyIndex }),
      ]);
      const agentPublic = publicKeyString(agent.publicKey);
      subject.keyFingerprint = fingerprintOf(agentPublic);
      if (!entity?.public_key) return result('failed', 'not_registered');

      checks.add('registry_entity_key', stripPrefix(entity.public_key) === stripPrefix(agentPublic), 'registry_key_mismatch');
      checks.add('id_derives_from_key', entityIdFor(agent.publicKey) === entityId, 'registry_key_mismatch');

      const card = await this.deps.cards.build(entityId);
      checks.add('card_signature', cardVerifies(card, agentPublic), 'card_signature_invalid');

      const proof = (card['x-zynd'] as { developerProof?: DerivationProof } | undefined)?.developerProof;
      const ownerKey = owner?.public_key;
      checks.add(
        'owner_signed_agent',
        Boolean(proof && ownerKey && stripPrefix(proof.developer_public_key) === stripPrefix(ownerKey) && verifyDerivationProof(proof, agentPublic)),
        'owner_proof_invalid',
      );
      // Only counted when the registry names an owner: an absent field is never treated as a pass.
      if (entity.developer_id !== undefined) checks.add('registry_owner', entity.developer_id === developerId, 'registry_owner_mismatch');

      return result(checks.reason ? 'failed' : 'verified', checks.reason);
    } catch (err) {
      if (isOutage(err)) return result('unavailable', 'registry_unavailable');
      throw err;
    }
  }
}

/** The card's detached JWS: `protected + "." + JCS(card without signatures)`, signed by the key in `kid` (= x-zynd.publicKey). */
function cardVerifies(card: Record<string, unknown>, agentPublic: string): boolean {
  try {
    const sigs = card.signatures as { protected: string; signature: string; header: { kid: string } }[] | undefined;
    const first = sigs?.[0];
    if (!first) return false;
    const claimed = (card['x-zynd'] as { publicKey?: string } | undefined)?.publicKey;
    // The key that signed must be the agent's own key, and the card must say so itself.
    if (!claimed || first.header.kid !== claimed || stripPrefix(claimed) !== stripPrefix(agentPublic)) return false;
    const { signatures: _s, signature: _g, ...body } = card;
    const message = new TextEncoder().encode(`${first.protected}.${canonicalJson(body)}`);
    return verifies(b64urlToBytes(first.signature), message, keyBytes(first.header.kid));
  } catch {
    return false;
  }
}
