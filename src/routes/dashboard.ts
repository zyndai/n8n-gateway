import { Router, type Request } from 'express';
import type { Config } from '../config.js';
import { ApiError } from '../errors.js';
import { createSessionAuth } from '../middleware/sessionAuth.js';
import type { ApiKeyService } from '../services/ApiKeyService.js';
import type { ApiKeyUsage } from '../services/ApiKeyUsage.js';
import type { NewListing } from '../services/ListingStore.js';
import type { ListingService, ListingUpdate } from '../services/ListingService.js';
import { summarizeAnalytics } from '../services/analytics.js';
import type { TaskRow, TaskStoreLike } from '../services/TaskStore.js';
import type { WalletService } from '../services/WalletService.js';
import type { AirnodeClient } from '../services/AirnodeClient.js';
import { parseApprovalInput, parseSignedApproval, type ApprovalSigner } from '../services/ApprovalSigner.js';
import type { IdentityProof } from '../services/IdentityProof.js';
import { MAX_RECORD_ENTITIES, type TrackRecordSource } from '../services/TrackRecord.js';
import { RateLimiter } from '../services/RateLimiter.js';

export interface DashboardDeps {
  config: Pick<Config, 'sessionJwtSecret'>;
  listings: () => ListingService;
  apiKeys: () => ApiKeyService;
  tasks: () => Pick<TaskStoreLike, 'listByDeveloper' | 'analytics'>;
  wallet: () => WalletService;
  /** Studio passports: absent when the Gateway has no registry key source (the routes then answer 503). */
  identityProof?: () => Pick<IdentityProof, 'verifyOwner' | 'verifyAgent' | 'verifyEntity'>;
  /** Re-checking an AirnodeHub attestation (free, read-only). Absent when AirnodeHub is not enabled. */
  airnode?: () => Pick<AirnodeClient, 'verify'>;
  /** Identity checks per developer; defaults to 10 a minute. */
  verifyLimiter?: RateLimiter;
  /** What the Gateway has seen agents it hosts do (C19). Absent: the route answers 503. */
  trackRecord?: () => TrackRecordSource;
  /** Signs a person's approval with their own key (C21). Absent: the routes answer 503. */
  approvals?: () => Pick<ApprovalSigner, 'sign' | 'check'>;
  /** Requests per API key per day. Absent: the usage route answers 503. */
  apiKeyUsage?: () => Pick<ApiKeyUsage, 'report'>;
  /** Track-record reads per developer; defaults to 60 a minute. */
  recordLimiter?: RateLimiter;
  /** Approvals signed per developer; defaults to 20 a minute. */
  signLimiter?: RateLimiter;
}

/** M4.9: task history rows. Payloads (`input`, `output`) stay in the Gateway; the table only needs metadata. */
export interface TaskHistoryItem {
  id: string;
  listingId: string | null;
  direction: TaskRow['direction'];
  callerId: string | null;
  status: TaskRow['status'];
  paymentUsd: string | null;
  paymentTxn: string | null;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const taskItem = (t: TaskRow): TaskHistoryItem => ({
  id: t.id,
  listingId: t.listingId,
  direction: t.direction,
  callerId: t.callerId,
  status: t.status,
  paymentUsd: t.paymentUsd,
  paymentTxn: t.paymentTxn,
  error: t.error,
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
});

function queryInt(raw: unknown, name: string, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === '') return fallback;
  const n = typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw new ApiError('BAD_REQUEST', `${name} must be an integer between ${min} and ${max}`);
  return n;
}

/** AgentDNS rejects registration with 400 "summary must be 200 characters or less". */
export const SUMMARY_MAX = 200;

/** PATCH body: any of name, summary, tags, workflowId (null clears it) and priceUsd (null = Gateway default). */
export function parseListingUpdate(raw: unknown): ListingUpdate {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ApiError('BAD_REQUEST', 'Expected a JSON object');
  const body = raw as Record<string, unknown>;
  const out: ListingUpdate = {};
  if ('name' in body) out.name = str(body, 'name', 100) as string;
  if ('summary' in body) out.summary = str(body, 'summary', SUMMARY_MAX) as string;
  if ('tags' in body) out.tags = parseTags(body.tags);
  if ('workflowId' in body) out.workflowId = body.workflowId === null ? null : (str(body, 'workflowId', 100) as string);
  if ('priceUsd' in body) out.priceUsd = parsePrice(body.priceUsd);
  if (Object.keys(out).length === 0) throw new ApiError('BAD_REQUEST', 'Send at least one of name, summary, tags, workflowId, priceUsd');
  return out;
}

function parseTags(tags: unknown): string[] {
  if (!Array.isArray(tags) || tags.length > 10 || tags.some((t) => typeof t !== 'string' || !t.trim() || t.length > 40)) {
    throw new ApiError('BAD_REQUEST', 'tags must be an array of at most 10 non-empty strings (40 characters max)');
  }
  return (tags as string[]).map((t) => t.trim());
}

function str(body: Record<string, unknown>, key: string, max: number, required = true): string | undefined {
  const v = body[key];
  if (v === undefined || v === null) {
    if (required) throw new ApiError('BAD_REQUEST', `${key} is required`);
    return undefined;
  }
  if (typeof v !== 'string' || !v.trim() || v.length > max) {
    throw new ApiError('BAD_REQUEST', `${key} must be a non-empty string of at most ${max} characters`);
  }
  return v.trim();
}

export function parseNewListing(raw: unknown): NewListing {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ApiError('BAD_REQUEST', 'Expected a JSON object');
  const body = raw as Record<string, unknown>;
  const tags = parseTags(body.tags ?? []);
  const workflowId = str(body, 'workflowId', 100, false);
  const price = body.priceUsd === undefined ? undefined : parsePrice(body.priceUsd);
  if (price === null) throw new ApiError('BAD_REQUEST', 'priceUsd must be a USD amount');
  return {
    name: str(body, 'name', 100) as string,
    summary: str(body, 'summary', SUMMARY_MAX) as string,
    category: str(body, 'category', 50) as string,
    tags,
    ...(workflowId ? { workflowId } : {}),
    ...(price !== undefined ? { priceUsd: price } : {}),
  };
}

function parsePrice(v: unknown): string | null {
  if (v === null) return null;
  if (typeof v !== 'string' && typeof v !== 'number') throw new ApiError('BAD_REQUEST', 'priceUsd must be a USD amount or null');
  return String(v);
}

const developerOf = (req: Request): string => {
  if (!req.developerId) throw new ApiError('AUTH_INVALID', 'Invalid session token');
  return req.developerId;
};

/**
 * Internal routes for the dashboard (G9 decision), mounted at `/internal/v1`. The dashboard's
 * server routes (`/api/n8n/listings…`) call these with a Session JWT; every route is scoped to
 * the JWT's developer and answers 404 for anything that developer does not own.
 */
export function createDashboardRouter(deps: DashboardDeps): Router {
  const router = Router();
  router.use(createSessionAuth(() => deps.config.sessionJwtSecret));
  // Identity checks call the registry and sign with a developer key: 10 a minute per developer is plenty for a person.
  const verifyLimiter = deps.verifyLimiter ?? new RateLimiter({ perMinute: 10, burst: 10 });
  const limitVerify = (req: Request, res: import('express').Response): void => {
    const d = verifyLimiter.take(developerOf(req));
    if (d.allowed) return;
    res.setHeader('Retry-After', String(d.retryAfterSec));
    throw new ApiError('RATE_LIMITED', `Too many identity checks: retry in ${d.retryAfterSec} s`, { retryAfterSec: d.retryAfterSec });
  };
  const proofs = () => {
    if (!deps.identityProof) throw new ApiError('GATEWAY_UNAVAILABLE', 'Identity checks are not configured on this Gateway');
    return deps.identityProof();
  };

  // Cheaper reads and signing have their own budgets, so the passport button cannot use up a person's approvals.
  const recordLimiter = deps.recordLimiter ?? new RateLimiter({ perMinute: 60, burst: 30 });
  const signLimiter = deps.signLimiter ?? new RateLimiter({ perMinute: 20, burst: 10 });
  const limit = (limiter: RateLimiter, what: string) => (req: Request, res: import('express').Response): void => {
    const d = limiter.take(developerOf(req));
    if (d.allowed) return;
    res.setHeader('Retry-After', String(d.retryAfterSec));
    throw new ApiError('RATE_LIMITED', `Too many ${what}: retry in ${d.retryAfterSec} s`, { retryAfterSec: d.retryAfterSec });
  };

  // Studio passports (docs/studio/DESIGN.md §5). Read-only: they verify, they never change anything.
  router.post('/identity/verify', async (req, res) => {
    limitVerify(req, res);
    res.json(await proofs().verifyOwner(developerOf(req)));
  });

  router.post('/listings/:id/identity/verify', async (req, res) => {
    limitVerify(req, res);
    res.json(await proofs().verifyAgent(developerOf(req), req.params.id as string));
  });

  // Any agent on the network, checked from its public card (docs/studio-demo C14). Read-only. The card is bounded in size.
  router.post('/identity/verify-entity', async (req, res) => {
    limitVerify(req, res);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const card = b.card;
    if (typeof b.entityId !== 'string' || !/^zns:[A-Za-z0-9]{8,64}$/.test(b.entityId)) throw new ApiError('BAD_REQUEST', 'entityId must be a network id such as zns:0ee8…');
    if (typeof card !== 'object' || card === null || Array.isArray(card) || JSON.stringify(card).length > 200_000) throw new ApiError('BAD_REQUEST', 'card must be the agent card as a JSON object');
    res.json(await proofs().verifyEntity(b.entityId, card as Record<string, unknown>));
  });

  // A signed AirnodeHub answer a helper returned, re-checked against the signer its listing publishes now (C13). Read-only.
  router.post('/attestations/verify', async (req, res) => {
    limitVerify(req, res);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const airnode = deps.airnode?.();
    if (!airnode) throw new ApiError('NOT_IMPLEMENTED', 'AirnodeHub checks are not enabled on this Gateway');
    res.json(await airnode.verify({ listingUrl: b.listingUrl, operation: b.operation, parameters: b.parameters, attestation: b.attestation }));
  });

  // C19: how often agents this Gateway hosts were called, and how those calls ended. Counts only; any signed-in person may ask,
  // the way a marketplace shows how many jobs an agent has done. An agent hosted elsewhere is left out of the answer.
  router.post('/entities/record', async (req, res) => {
    limit(recordLimiter, 'reads')(req, res);
    const source = deps.trackRecord?.();
    if (!source) throw new ApiError('GATEWAY_UNAVAILABLE', 'Track records are not configured on this Gateway');
    const ids = (req.body as { entityIds?: unknown } | undefined)?.entityIds;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_RECORD_ENTITIES || ids.some((i) => typeof i !== 'string' || !/^zns:[A-Za-z0-9_-]{8,80}$/.test(i))) {
      throw new ApiError('BAD_REQUEST', `entityIds must be 1 to ${MAX_RECORD_ENTITIES} network ids such as zns:0ee8…`);
    }
    res.json({ records: await source.forEntities(ids as string[]) });
  });

  // C21: the person's own key signs "I approved this". The statement carries who and when from the Gateway, not from the request.
  router.post('/approvals/sign', async (req, res) => {
    limit(signLimiter, 'approvals')(req, res);
    const signer = deps.approvals?.();
    if (!signer) throw new ApiError('GATEWAY_UNAVAILABLE', 'Approvals are not configured on this Gateway');
    res.json(await signer.sign(developerOf(req), parseApprovalInput(req.body)));
  });

  // Anyone's signed approval, re-checked, with the registry asked whether it lists the same key (read-only).
  router.post('/approvals/verify', async (req, res) => {
    limitVerify(req, res);
    const signer = deps.approvals?.();
    if (!signer) throw new ApiError('GATEWAY_UNAVAILABLE', 'Approvals are not configured on this Gateway');
    res.json(await signer.check(parseSignedApproval(req.body)));
  });

  // The directory: agents other people registered through this Gateway (Studio's Explore). The caller's own are left out.
  // Public facts only, the same as each agent's card; any signed-in person may read it, like a marketplace.
  router.get('/directory', async (req, res) => {
    limit(recordLimiter, 'reads')(req, res);
    res.json({ agents: await deps.listings().directory(developerOf(req)) });
  });

  router.post('/listings', async (req, res) => {
    const listing = await deps.listings().create(developerOf(req), parseNewListing(req.body));
    res.status(201).json(listing);
  });

  router.get('/listings', async (req, res) => {
    res.json({ listings: await deps.listings().list(developerOf(req)) });
  });

  router.get('/listings/:id', async (req, res) => {
    res.json(await deps.listings().get(developerOf(req), req.params.id as string));
  });

  // M4.1 / G17: edit name, summary, tags, workflowId and price (`"0.05"`, "0" for free, null for the Gateway default).
  router.patch('/listings/:id', async (req, res) => {
    res.json(await deps.listings().update(developerOf(req), req.params.id as string, parseListingUpdate(req.body)));
  });

  // M4.1: stop the heartbeat and delete.
  router.delete('/listings/:id', async (req, res) => {
    res.json(await deps.listings().remove(developerOf(req), req.params.id as string));
  });

  // M1.8: one-click activation = register on AgentDNS (+ heartbeat once a webhook is bound).
  router.post('/listings/:id/activate', async (req, res) => {
    res.json(await deps.listings().activate(developerOf(req), req.params.id as string));
  });

  router.post('/listings/:id/deactivate', async (req, res) => {
    res.json(await deps.listings().deactivate(developerOf(req), req.params.id as string));
  });

  // M4.2: API keys. The plaintext is in the POST response only.
  router.post('/api-keys', async (req, res) => {
    res.status(201).json(await deps.apiKeys().create(developerOf(req), req.body));
  });

  router.get('/api-keys', async (req, res) => {
    res.json({ keys: await deps.apiKeys().list(developerOf(req)) });
  });

  // M6.4: issue a replacement and let the old key expire after `graceHours` (default 24, 0 = now).
  router.post('/api-keys/:id/rotate', async (req, res) => {
    const out = await deps.apiKeys().rotate(developerOf(req), req.params.id as string, req.body);
    res.status(201).json({ ...out.created, previous: out.previous });
  });

  // G4.3: how often each of the developer's keys was used. ?days (1-90, default 30). Only their own keys are ever counted.
  router.get('/api-keys/usage', async (req, res) => {
    if (!deps.apiKeyUsage) throw new ApiError('GATEWAY_UNAVAILABLE', 'API key usage is not available on this Gateway');
    res.json(await deps.apiKeyUsage().report(developerOf(req), queryInt(req.query.days, 'days', 30, 1, 90)));
  });

  router.delete('/api-keys/:id', async (req, res) => {
    res.json(await deps.apiKeys().revoke(developerOf(req), req.params.id as string));
  });

  // M4.9: task history, newest first. ?listingId&direction=INBOUND|OUTBOUND&limit(1-100)&offset
  router.get('/tasks', async (req, res) => {
    const dir = req.query.direction;
    if (dir !== undefined && dir !== '' && dir !== 'INBOUND' && dir !== 'OUTBOUND') throw new ApiError('BAD_REQUEST', 'direction must be INBOUND or OUTBOUND');
    const listingId = req.query.listingId;
    if (listingId !== undefined && (typeof listingId !== 'string' || listingId.length > 100)) throw new ApiError('BAD_REQUEST', 'listingId must be a string');
    const rows = await deps.tasks().listByDeveloper(developerOf(req), {
      ...(listingId ? { listingId } : {}),
      ...(dir ? { direction: dir } : {}),
      limit: queryInt(req.query.limit, 'limit', 25, 1, 100),
      offset: queryInt(req.query.offset, 'offset', 0, 0, 100_000),
    });
    res.json({ tasks: rows.map(taskItem) });
  });

  // M6.2: listing analytics. ?days(1-365, default 30)&listingId. Inbound calls only, UTC days.
  router.get('/analytics', async (req, res) => {
    const listingId = req.query.listingId;
    if (listingId !== undefined && (typeof listingId !== 'string' || listingId.length > 100)) throw new ApiError('BAD_REQUEST', 'listingId must be a string');
    const days = queryInt(req.query.days, 'days', 30, 1, 365);
    const now = new Date();
    // Start of the UTC day (days - 1) days ago, so `days` full calendar days including today.
    const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)));
    const series = await deps.tasks().analytics(developerOf(req), { since, ...(listingId ? { listingId } : {}) });
    res.json({ days, since: since.toISOString(), ...summarizeAnalytics(series) });
  });

  // M4.10: public EVM addresses only.
  router.get('/wallet', async (req, res) => {
    res.json(await deps.wallet().forDeveloper(developerOf(req)));
  });

  return router;
}
