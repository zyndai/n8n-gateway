// Studio's server talks to the Gateway two ways (docs/LLD.md): `provision` with the service token, and everything
// else with a short Session JWT for one developer. The developer id always comes from Studio's own checked
// session, never from a request, so one user cannot name another.
import type { IdentityResult } from '../contracts';
import type { NetworkRecord } from '../track';
import { mintSessionToken } from './token';

export class GatewayError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** The Gateway's error code (`NOT_FOUND`, `GATEWAY_UNAVAILABLE`…), or `UNREACHABLE`. */
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'GatewayError';
  }
}

export interface ProvisionedDeveloper {
  developerId: string;
  handle: string;
  name: string;
  created: boolean;
}

export interface ApiKeyView {
  id: string;
  name: string;
  keyPrefix: string;
  permissions: string[];
  spendCapUsd: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  /** Spent so far against the cap, USD. */
  spentUsd?: string;
  lastUsedAt?: string | null;
  createdAt?: string;
}

export interface CreatedApiKey extends ApiKeyView {
  /** The plaintext, shown once. */
  key: string;
}

export interface ListingView {
  id: string;
  name: string;
  summary: string;
  category: string;
  tags: string[];
  entityId: string | null;
  workflowId: string | null;
  priceUsd: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface WalletView {
  payer: string;
  payerBalanceUsd: string | null;
  listings: { listingId: string; name: string; address: string; balanceUsd: string | null }[];
}

export interface NewListingBody {
  name: string;
  summary: string;
  category: string;
  tags: string[];
  workflowId?: string;
  priceUsd?: string;
}

export interface ListingPatch {
  name?: string;
  summary?: string;
  tags?: string[];
  /** `null` clears it. */
  workflowId?: string | null;
  /** `"0"` for free, `null` for the Gateway default. */
  priceUsd?: string | null;
}

export interface TaskView {
  id: string;
  listingId: string | null;
  direction: 'INBOUND' | 'OUTBOUND';
  callerId: string | null;
  status: string;
  paymentUsd: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListingTotals {
  listingId: string | null;
  calls: number;
  completed: number;
  failed: number;
  errorRate: number | null;
  /** Settled payments of completed inbound calls, a decimal string. */
  revenueUsd: string;
}

/** One UTC day of one listing's inbound calls. */
export interface DailyStat {
  day: string;
  listingId: string | null;
  calls: number;
  completed: number;
  failed: number;
  revenueUsd: string;
}

/** How often each of the developer's API keys was used over a number of days. */
export interface KeyUsageReport {
  days: number;
  since: string;
  keys: { keyId: string; requests: number; errors: number; rateLimited: number; series: { day: string; requests: number; errors: number; rateLimited: number }[] }[];
}

export interface GatewayConfig {
  baseUrl: string;
  sessionSecret: string;
  serviceToken: string;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function send<T>(fetchImpl: typeof fetch, url: string, method: Method, token: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new GatewayError('The Gateway could not be reached', 502, 'UNREACHABLE');
  }
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // A proxy or crash page: never pass its HTML on.
    throw new GatewayError('Unexpected response from the Gateway', res.status >= 500 ? 502 : res.status, 'UNEXPECTED');
  }
  if (!res.ok) {
    const e = (parsed ?? {}) as { error?: string; code?: string; details?: unknown };
    throw new GatewayError(e.error ?? `Gateway answered ${res.status}`, res.status, e.code ?? 'UNKNOWN', e.details);
  }
  return parsed as T;
}

/** One agent in the Gateway's directory (`GET /internal/v1/directory`). */
export interface DirectoryAgent {
  entityId: string;
  entityUrl: string;
  name: string;
  summary: string;
  category: string;
  tags: string[];
  priceUsd: string | null;
  online: boolean;
  maker: { name: string | null; handle: string | null };
  registeredAt: string;
}

export interface DeveloperApi {
  listListings(): Promise<ListingView[]>;
  getListing(id: string): Promise<ListingView>;
  createListing(body: NewListingBody): Promise<ListingView>;
  updateListing(id: string, patch: ListingPatch): Promise<ListingView>;
  deleteListing(id: string): Promise<unknown>;
  /** Registers the listing on the network (or turns a paused one back on) and starts its heartbeat. Idempotent. */
  activateListing(id: string): Promise<ListingView>;
  /** Live -> paused: stops the heartbeat. Only for a listing that has been live. */
  deactivateListing(id: string): Promise<ListingView>;
  /** Tasks of this developer, newest first (metadata only: never input or output). */
  listTasks(query: { listingId?: string; direction?: 'INBOUND' | 'OUTBOUND'; limit?: number }): Promise<TaskView[]>;
  /** Per-listing totals over the last `days` days (inbound calls only). */
  analytics(query: { days?: number; listingId?: string }): Promise<ListingTotals[]>;
  /** The same over the last `days` days, with the per-day rows (UTC days, inbound calls only). */
  analyticsSeries(query: { days?: number; listingId?: string }): Promise<{ series: DailyStat[]; totals: ListingTotals[] }>;
  /** Requests per API key over the last `days` days. The Gateway answers 503 when it does not count them. */
  apiKeyUsage(days: number): Promise<KeyUsageReport>;
  listApiKeys(): Promise<ApiKeyView[]>;
  createApiKey(body: { name: string; permissions?: string[]; spendCapUsd?: string }): Promise<CreatedApiKey>;
  rotateApiKey(id: string, body: { graceHours: number }): Promise<CreatedApiKey>;
  revokeApiKey(id: string): Promise<unknown>;
  wallet(): Promise<WalletView>;
  /** The owner's passport check (DESIGN §5.1): real checks of the registry key, the handle and a fresh signature. */
  verifyOwner(): Promise<IdentityResult>;
  /** One assistant's passport check (DESIGN §5.2). `not_published` for a draft. */
  verifyAgent(listingId: string): Promise<IdentityResult>;
  /** Any agent's passport, from the public card Studio fetched (docs/studio-demo C14). Read-only. */
  verifyEntity(entityId: string, card: Record<string, unknown>): Promise<IdentityResult>;
  /** A helper's signed AirnodeHub answer, re-checked against the signer its listing publishes now (C13). Read-only, free. */
  verifyAttestation(req: { listingUrl: string; operation: string; parameters?: Record<string, unknown>; attestation: Record<string, unknown> }): Promise<AttestationCheck>;
  /** The network's own counts for these agents, those it hosts only (C19). Read-only; at most 24 at a time. */
  entityRecords(entityIds: string[]): Promise<Record<string, NetworkRecord>>;
  /** Agents other people registered through the Gateway (never this developer's own). Public facts only. */
  directory(): Promise<DirectoryAgent[]>;
  /** Signs the person's approval with their own key (C21). The Gateway adds who and when. */
  signApproval(req: ApprovalRequest): Promise<SignedApproval>;
  /** Re-checks a signed approval, and asks the registry whether it lists the same key (C21). Read-only. */
  verifyApproval(signed: SignedApproval): Promise<ApprovalCheck>;
}

export interface AttestationCheck {
  verified: boolean;
  requestHashMatches: boolean;
  signedAt: string | null;
}

/** What Studio asks the Gateway to sign for an approval (C21). */
export interface ApprovalRequest {
  assistantId: string;
  assistantName: string;
  entityId?: string;
  runId: string;
  /** SHA-256, in hex, of the proof pack's body. */
  contentHash: string;
}

/** An approval signed with the person's own key. Whoever holds this can check it without Studio. */
export interface SignedApproval {
  statement: {
    v: 1;
    kind: 'zynd.approval';
    decision: 'approved';
    developerId: string;
    handle?: string;
    assistantId: string;
    assistantName: string;
    entityId?: string;
    runId: string;
    contentHash: string;
    approvedAt: string;
  };
  signature: string;
  publicKey: string;
}

export interface ApprovalCheck {
  signatureValid: boolean;
  keyBindsDeveloper: boolean;
  /** Null when the registry could not be asked. */
  registryKeyMatches: boolean | null;
  valid: boolean;
}

export interface GatewayClient {
  provision(userId: string, name: string): Promise<ProvisionedDeveloper>;
  /** Read-only: the developer (with a handle) this Supabase user already has, or null. Creates nothing. */
  findDeveloper(userId: string): Promise<{ developerId: string; handle: string; name: string } | null>;
  /** Calls scoped to one developer, with a fresh Session JWT per request. */
  as(developerId: string): DeveloperApi;
}

export function createGatewayClient(cfg: GatewayConfig, fetchImpl: typeof fetch = fetch): GatewayClient {
  const base = cfg.baseUrl.replace(/\/+$/, '');
  return {
    provision: (userId, name) => send(fetchImpl, `${base}/internal/v1/provision`, 'POST', cfg.serviceToken, { userId, name }),
    findDeveloper: async (userId) => {
      try {
        return await send(fetchImpl, `${base}/internal/v1/provision/${encodeURIComponent(userId)}`, 'GET', cfg.serviceToken);
      } catch (err) {
        if (err instanceof GatewayError && err.status === 404) return null;
        throw err;
      }
    },
    as(developerId) {
      const call = <T>(method: Method, path: string, body?: unknown) =>
        send<T>(fetchImpl, `${base}/internal/v1${path}`, method, mintSessionToken(developerId, cfg.sessionSecret), body);
      return {
        listListings: async () => (await call<{ listings: ListingView[] }>('GET', '/listings')).listings,
        getListing: (id) => call('GET', `/listings/${encodeURIComponent(id)}`),
        createListing: (body) => call('POST', '/listings', body),
        updateListing: (id, patch) => call('PATCH', `/listings/${encodeURIComponent(id)}`, patch),
        deleteListing: (id) => call('DELETE', `/listings/${encodeURIComponent(id)}`),
        activateListing: (id) => call('POST', `/listings/${encodeURIComponent(id)}/activate`),
        deactivateListing: (id) => call('POST', `/listings/${encodeURIComponent(id)}/deactivate`),
        listTasks: async (q) => {
          const qs = new URLSearchParams();
          if (q.listingId) qs.set('listingId', q.listingId);
          if (q.direction) qs.set('direction', q.direction);
          qs.set('limit', String(q.limit ?? 25));
          return (await call<{ tasks: TaskView[] }>('GET', `/tasks?${qs}`)).tasks;
        },
        analytics: async (q) => {
          const qs = new URLSearchParams({ days: String(q.days ?? 30) });
          if (q.listingId) qs.set('listingId', q.listingId);
          return (await call<{ totals: ListingTotals[] }>('GET', `/analytics?${qs}`)).totals;
        },
        analyticsSeries: async (q) => {
          const qs = new URLSearchParams({ days: String(q.days ?? 30) });
          if (q.listingId) qs.set('listingId', q.listingId);
          const out = await call<{ series?: DailyStat[]; totals?: ListingTotals[] }>('GET', `/analytics?${qs}`);
          return { series: out.series ?? [], totals: out.totals ?? [] };
        },
        apiKeyUsage: (days) => call('GET', `/api-keys/usage?days=${encodeURIComponent(String(days))}`),
        listApiKeys: async () => (await call<{ keys: ApiKeyView[] }>('GET', '/api-keys')).keys,
        createApiKey: (body) => call('POST', '/api-keys', body),
        rotateApiKey: (id, body) => call('POST', `/api-keys/${encodeURIComponent(id)}/rotate`, body),
        revokeApiKey: (id) => call('DELETE', `/api-keys/${encodeURIComponent(id)}`),
        wallet: () => call('GET', '/wallet'),
        verifyOwner: () => call('POST', '/identity/verify', {}),
        verifyAgent: (id) => call('POST', `/listings/${encodeURIComponent(id)}/identity/verify`, {}),
        verifyEntity: (entityId, card) => call('POST', '/identity/verify-entity', { entityId, card }),
        verifyAttestation: async (req) => {
          const out = await call<{ verified?: unknown; requestHashMatches?: unknown; signedAt?: unknown }>('POST', '/attestations/verify', req);
          return { verified: out.verified === true, requestHashMatches: out.requestHashMatches === true, signedAt: typeof out.signedAt === 'string' ? out.signedAt : null };
        },
        directory: async () => (await call<{ agents: DirectoryAgent[] }>('GET', '/directory')).agents ?? [],
        entityRecords: async (entityIds) => (await call<{ records: Record<string, NetworkRecord> }>('POST', '/entities/record', { entityIds })).records ?? {},
        signApproval: (req) => call('POST', '/approvals/sign', req),
        verifyApproval: (signed) => call('POST', '/approvals/verify', signed),
      };
    },
  };
}
