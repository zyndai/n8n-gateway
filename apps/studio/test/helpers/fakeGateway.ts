import type { IdentityResult } from '@/lib/contracts';
import type { NetworkRecord } from '@/lib/track';
import { GatewayError, type ApprovalCheck, type ApprovalRequest, type DeveloperApi, type SignedApproval, type GatewayClient, type ListingPatch, type ListingTotals, type ListingView, type NewListingBody, type ProvisionedDeveloper, type TaskView, type WalletView } from '@/lib/gateway/client';

/** An in-memory Gateway for one developer: listings, wallets, tasks and analytics. */
export class FakeGateway implements GatewayClient {
  listings: ListingView[] = [];
  tasks: TaskView[] = [];
  entityIdentity = new Map<string, IdentityResult | GatewayError>();
  entityChecks: { entityId: string; card: Record<string, unknown> }[] = [];
  attestationChecks: unknown[] = [];
  attestationResult: { verified: boolean; requestHashMatches: boolean; signedAt: string | null } = { verified: true, requestHashMatches: true, signedAt: null };
  totals: ListingTotals[] = [];
  keyUsage: import('@/lib/gateway/client').KeyUsageReport['keys'] = [];
  keyUsageFails = false;
  series: import('@/lib/gateway/client').DailyStat[] = [];
  /** The network's own counts for agents it hosts (C19), by network ID. */
  records: Record<string, NetworkRecord> = {};
  recordCalls: string[][] = [];
  recordsFail = false;
  /** Approvals (C21): what was asked to be signed, and what signing does. */
  signRequests: ApprovalRequest[] = [];
  signFails: GatewayError | null = null;
  approvedAt = '2026-12-01T10:00:00.000Z';
  approvalCheck: ApprovalCheck = { signatureValid: true, keyBindsDeveloper: true, registryKeyMatches: true, valid: true };
  /** What `activateListing` leaves the listing as. */
  activateAs = 'ACTIVE';
  walletFails = false;
  /** What each agent's own wallet holds. */
  listingBalanceUsd = '0';
  calls: string[] = [];
  private n = 0;
  developers: string[] = [];

  /** Onboarding: what `provision` does. Unset = "not used here". */
  existingDeveloper: { developerId: string; handle: string; name: string } | null = null;
  provisionFails: GatewayError | null = null;
  provisionCalls: { userId: string; name: string }[] = [];
  lookups: string[] = [];
  apiKeys: (import('@/lib/gateway/client').CreatedApiKey)[] = [];
  keyCalls: string[] = [];
  keysFail = false;
  /** What `wallet()` says the owner holds; null = the chain could not be read for the owner. */
  payerBalanceUsd: string | null = '0';
  /** Passport checks: the answer for the owner, and for each assistant by id. */
  ownerIdentity: IdentityResult | GatewayError | null = null;
  agentIdentity = new Map<string, IdentityResult | GatewayError>();

  async provision(userId: string, name: string): Promise<ProvisionedDeveloper> {
    this.provisionCalls.push({ userId, name });
    if (this.provisionFails) throw this.provisionFails;
    if (this.existingDeveloper) return { ...this.existingDeveloper, created: false };
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'user';
    this.existingDeveloper = { developerId: `zns:dev:${userId}`, handle: `${slug}-x7k2`, name };
    return { ...this.existingDeveloper, created: true };
  }

  async findDeveloper(userId: string) {
    this.lookups.push(userId);
    return this.existingDeveloper;
  }

  /** Add a listing straight to the store (as the dashboard, or another developer, might have). */
  seed(over: Partial<ListingView> = {}): ListingView {
    const l = this.make({ name: 'Seeded', summary: 's', category: 'general', tags: [] });
    Object.assign(l, over);
    this.listings.push(l);
    return l;
  }

  private make(b: NewListingBody): ListingView {
    this.n += 1;
    const now = new Date(1_800_000_000_000 + this.n * 1000).toISOString();
    return { id: `listing-${this.n}`, name: b.name, summary: b.summary, category: b.category, tags: b.tags, entityId: null, workflowId: b.workflowId ?? null, priceUsd: b.priceUsd ?? null, status: 'DRAFT', createdAt: now, updatedAt: now };
  }

  as(developerId: string): DeveloperApi {
    this.developers.push(developerId);
    const find = (id: string) => {
      const l = this.listings.find((x) => x.id === id);
      if (!l) throw new GatewayError('Listing not found', 404, 'NOT_FOUND');
      return l;
    };
    const log = <T>(s: string, v: T): T => (this.calls.push(s), v);
    return {
      listListings: async () => this.listings.map((l) => ({ ...l })),
      getListing: async (id) => ({ ...find(id) }),
      createListing: async (b) => {
        const l = this.make(b);
        this.listings.push(l);
        return log(`create ${l.id}`, { ...l });
      },
      updateListing: async (id, p: ListingPatch) => {
        const l = find(id);
        Object.assign(l, Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)));
        return log(`update ${id} ${Object.keys(p).join(',')}`, { ...l });
      },
      deleteListing: async (id) => {
        find(id);
        this.listings = this.listings.filter((l) => l.id !== id);
        return log(`delete ${id}`, { id, deleted: true });
      },
      activateListing: async (id) => {
        const l = find(id);
        l.status = this.activateAs;
        return log(`activate ${id}`, { ...l });
      },
      deactivateListing: async (id) => {
        const l = find(id);
        if (l.status === 'DRAFT') throw new GatewayError('Cannot deactivate a DRAFT listing', 409, 'CONFLICT');
        l.status = 'INACTIVE';
        return log(`deactivate ${id}`, { ...l });
      },
      listTasks: async (q) => this.tasks.filter((t) => !q.listingId || t.listingId === q.listingId),
      analytics: async () => this.totals,
      analyticsSeries: async () => ({ series: this.series, totals: this.totals }),
      apiKeyUsage: async (days) => {
        if (this.keyUsageFails) throw new GatewayError('not counted here', 503, 'GATEWAY_UNAVAILABLE');
        return { days, since: '2026-11-01', keys: this.keyUsage };
      },
      wallet: async (): Promise<WalletView> => {
        if (this.walletFails) throw new GatewayError('chain down', 502, 'GATEWAY_UNAVAILABLE');
        return { payer: '0x90eba483ad984DeC6F0416e23fe68F138a015583', payerBalanceUsd: this.payerBalanceUsd, listings: this.listings.map((l, i) => ({ listingId: l.id, name: l.name, address: `0x${(i + 1).toString(16).padStart(40, '0')}`, balanceUsd: this.listingBalanceUsd })) };
      },
      verifyOwner: async () => {
        const r = this.ownerIdentity;
        if (!r) throw new Error('no owner identity set');
        if (r instanceof GatewayError) throw r;
        return r;
      },
      verifyAgent: async (id) => {
        const r = this.agentIdentity.get(id);
        if (!r) throw new GatewayError('Listing not found', 404, 'NOT_FOUND');
        if (r instanceof GatewayError) throw r;
        return r;
      },
      verifyEntity: async (entityId, card) => {
        this.entityChecks.push({ entityId, card });
        const r = this.entityIdentity.get(entityId);
        if (!r) throw new GatewayError('not found', 404, 'NOT_FOUND');
        if (r instanceof GatewayError) throw r;
        return r;
      },
      verifyAttestation: async (req) => {
        this.attestationChecks.push(req);
        return this.attestationResult;
      },
      directory: async () => [],
      entityRecords: async (ids) => {
        this.recordCalls.push([...ids]);
        if (this.recordsFail) throw new GatewayError('records down', 502, 'GATEWAY_UNAVAILABLE');
        return Object.fromEntries(ids.filter((id) => this.records[id]).map((id) => [id, this.records[id] as NetworkRecord]));
      },
      signApproval: async (req): Promise<SignedApproval> => {
        this.signRequests.push(req);
        if (this.signFails) throw this.signFails;
        return {
          statement: { v: 1, kind: 'zynd.approval', decision: 'approved', developerId: developerId, handle: 'priya', assistantId: req.assistantId, assistantName: req.assistantName, ...(req.entityId ? { entityId: req.entityId } : {}), runId: req.runId, contentHash: req.contentHash, approvedAt: this.approvedAt },
          signature: 'ed25519:c2ln',
          publicKey: 'ed25519:a2V5',
        };
      },
      verifyApproval: async () => this.approvalCheck,
      listApiKeys: async () => this.apiKeys.map((k) => ({ id: k.id, name: k.name, keyPrefix: k.keyPrefix, permissions: k.permissions, spendCapUsd: k.spendCapUsd, expiresAt: k.expiresAt, revokedAt: k.revokedAt })),
      createApiKey: async (b) => {
        this.keyCalls.push(`create ${b.name}`);
        if (this.keysFail) throw new GatewayError('keys down', 502, 'GATEWAY_UNAVAILABLE');
        const k = { id: `key-${this.apiKeys.length + 1}`, name: b.name, keyPrefix: 'zk_live_', permissions: b.permissions ?? [], spendCapUsd: b.spendCapUsd ?? null, expiresAt: null, revokedAt: null, key: `zk_live_secret_${this.apiKeys.length + 1}` };
        this.apiKeys.push(k);
        return k;
      },
      rotateApiKey: async (id) => {
        this.keyCalls.push(`rotate ${id}`);
        const k = this.apiKeys.find((x) => x.id === id);
        if (!k) throw new GatewayError('Key not found', 404, 'NOT_FOUND');
        k.key = `${k.key}_rotated`;
        return { ...k };
      },
      revokeApiKey: async (id) => {
        this.keyCalls.push(`revoke ${id}`);
        const k = this.apiKeys.find((x) => x.id === id);
        if (k) k.revokedAt = new Date().toISOString();
        return {};
      },
    };
  }
}
