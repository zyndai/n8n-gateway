// What the developer portal's routes do besides calling the Gateway (docs/DEVELOPER_PORTAL_PLAN.md): check what
// came in, and shape what goes out. Pure functions and small helpers, so every rule is testable without a server.
import type { DevKeyView, N8nAccessView, UsageView } from './developer-contracts';
import type { DailyStat, ApiKeyView, KeyUsageReport, ListingPatch, NewListingBody } from './gateway/client';
import type { DeveloperEnv } from './env';
import type { DeveloperN8nRow } from './store';

/** Something the person sent is not acceptable. The route answers 400 `bad-input`; the message is for the log. */
export class DevInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DevInputError';
  }
}

const PERMISSIONS = ['search', 'call', 'complete'] as const;
export const GRACE_HOURS = [0, 1, 24, 72] as const;
const USD = /^\d{1,6}(\.\d{1,6})?$/;
const obj = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new DevInputError('expected a JSON object');
  return v as Record<string, unknown>;
};
const text = (b: Record<string, unknown>, key: string, max: number, required = true): string | undefined => {
  const v = b[key];
  if (v === undefined || v === null || v === '') {
    if (required) throw new DevInputError(`${key} is required`);
    return undefined;
  }
  if (typeof v !== 'string') throw new DevInputError(`${key} must be text`);
  const t = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  if (!t || t.length > max) throw new DevInputError(`${key} must be 1-${max} characters`);
  return t;
};
const usd = (v: unknown, key: string): string => {
  const s = typeof v === 'number' ? String(v) : v;
  if (typeof s !== 'string' || !USD.test(s.trim())) throw new DevInputError(`${key} must be a USD amount like 0.05`);
  return s.trim();
};

export interface NewKey {
  name: string;
  permissions: string[];
  spendCapUsd?: string;
}

/** `POST /api/developer/keys`: a name, at least one permission, an optional spend cap. */
export function parseNewKey(raw: unknown): NewKey {
  const b = obj(raw);
  const name = text(b, 'name', 100) as string;
  let permissions: string[] = [...PERMISSIONS];
  if (b.permissions !== undefined) {
    const p = b.permissions;
    if (!Array.isArray(p) || p.length === 0 || p.some((x) => !PERMISSIONS.includes(x as (typeof PERMISSIONS)[number]))) throw new DevInputError(`permissions must be a non-empty subset of ${PERMISSIONS.join(', ')}`);
    permissions = [...new Set(p as string[])];
  }
  const cap = b.spendCapUsd === undefined || b.spendCapUsd === null || b.spendCapUsd === '' ? undefined : usd(b.spendCapUsd, 'spendCapUsd');
  return { name, permissions, ...(cap ? { spendCapUsd: cap } : {}) };
}

/** `POST /api/developer/keys/:id/rotate`: how long the old key keeps working. */
export function parseRotate(raw: unknown): { graceHours: number } {
  const g = obj(raw).graceHours;
  if (typeof g !== 'number' || !(GRACE_HOURS as readonly number[]).includes(g)) throw new DevInputError(`graceHours must be one of ${GRACE_HOURS.join(', ')}`);
  return { graceHours: g };
}

/** A listing id or key id from the URL: letters, digits, dashes and underscores only. */
export function parseId(raw: string | undefined): string {
  if (!raw || !/^[A-Za-z0-9_-]{1,100}$/.test(raw)) throw new DevInputError('not an id');
  return raw;
}

/** `POST /api/developer/agents`: a draft agent. Developers describe it in a sentence; the price is optional. */
export function parseNewAgent(raw: unknown): NewListingBody {
  const b = obj(raw);
  const price = b.priceUsd === undefined || b.priceUsd === null || b.priceUsd === '' ? undefined : usd(b.priceUsd, 'priceUsd');
  return { name: text(b, 'name', 100) as string, summary: text(b, 'summary', 280) as string, category: 'general', tags: ['n8n'], ...(price !== undefined ? { priceUsd: price } : {}) };
}

/** `PATCH /api/developer/agents/:id`: name, summary or price. `priceUsd: null` goes back to the platform default. */
export function parseAgentPatch(raw: unknown): ListingPatch {
  const b = obj(raw);
  const out: ListingPatch = {};
  if ('name' in b) out.name = text(b, 'name', 100) as string;
  if ('summary' in b) out.summary = text(b, 'summary', 280) as string;
  if ('priceUsd' in b) out.priceUsd = b.priceUsd === null || b.priceUsd === '' ? null : usd(b.priceUsd, 'priceUsd');
  if (Object.keys(out).length === 0) throw new DevInputError('send at least one of name, summary, priceUsd');
  return out;
}

/** `?days=` for Usage: 7, 30 or 90. */
export function parseDays(raw: string | null): 7 | 30 | 90 {
  const n = raw === null || raw === '' ? 30 : Number(raw);
  if (n !== 7 && n !== 30 && n !== 90) throw new DevInputError('days must be 7, 30 or 90');
  return n;
}

export interface CallsQuery {
  direction?: 'INBOUND' | 'OUTBOUND';
  listingId?: string;
  limit: number;
}

/** `?direction=&listingId=&limit=` for Calls. */
export function parseCallsQuery(params: URLSearchParams): CallsQuery {
  const d = params.get('direction');
  if (d && d !== 'INBOUND' && d !== 'OUTBOUND') throw new DevInputError('direction must be INBOUND or OUTBOUND');
  const listingId = params.get('listingId');
  if (listingId) parseId(listingId);
  const limitRaw = params.get('limit');
  const limit = limitRaw === null || limitRaw === '' ? 50 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new DevInputError('limit must be 1-100');
  return { ...(d ? { direction: d as 'INBOUND' | 'OUTBOUND' } : {}), ...(listingId ? { listingId } : {}), limit };
}

/** The keys as the portal lists them: which one backs the person's n8n credential is marked. */
export function keysView(keys: ApiKeyView[], row: Pick<DeveloperN8nRow, 'gatewayKeyId'> | null): DevKeyView[] {
  return keys.map((k) => ({ ...k, usedByN8n: row?.gatewayKeyId === k.id && !k.revokedAt }));
}

/** One bar per day for `days` days ending today (UTC), summed over listings; days without calls are zeros. */
export function usageView(days: number, series: DailyStat[], totals: UsageView['totals'], now: Date = new Date(), keyUsage?: KeyUsageReport['keys']): UsageView {
  const byDay = new Map<string, { calls: number; completed: number; failed: number; micro: bigint }>();
  for (const d of series) {
    const e = byDay.get(d.day) ?? { calls: 0, completed: 0, failed: 0, micro: 0n };
    e.calls += d.calls;
    e.completed += d.completed;
    e.failed += d.failed;
    e.micro += microUsd(d.revenueUsd);
    byDay.set(d.day, e);
  }
  const out: UsageView['series'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)).toISOString().slice(0, 10);
    const e = byDay.get(day);
    out.push({ day, calls: e?.calls ?? 0, completed: e?.completed ?? 0, failed: e?.failed ?? 0, revenueUsd: formatMicro(e?.micro ?? 0n) });
  }
  return { days, totals, series: out, ...(keyUsage ? { keys: keyUsage.map((k) => ({ keyId: k.keyId, requests: k.requests, errors: k.errors, rateLimited: k.rateLimited })) } : {}) };
}

function microUsd(s: string): bigint {
  const [whole = '0', frac = ''] = s.split('.');
  return BigInt(whole || '0') * 1_000_000n + BigInt((frac + '000000').slice(0, 6) || '0');
}
function formatMicro(m: bigint): string {
  const whole = m / 1_000_000n;
  const frac = (m % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '').padEnd(2, '0');
  return `${whole}.${frac}`;
}

/** Where the person's n8n account stands, for the portal. Never holds the password. */
export function n8nAccessView(row: DeveloperN8nRow | null, env: DeveloperEnv, email: string, busy = false): N8nAccessView {
  const base = { url: env.n8nUrl, email: row?.email ?? email.trim().toLowerCase() };
  if (!env.n8nEnabled) return { ...base, state: 'off', failedStep: null, busy: false, hasCredential: false, passwordSetAt: null };
  if (!row) return { ...base, state: 'none', failedStep: null, busy: false, hasCredential: false, passwordSetAt: null };
  return { ...base, state: row.state, failedStep: row.state === 'failed' ? row.failedStep : null, busy: row.state === 'failed' && busy, hasCredential: Boolean(row.credentialId), passwordSetAt: row.passwordSetAt };
}
