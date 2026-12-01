import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import { isEntityId } from '@/lib/explore';
import { startOfUtcDay } from '@/lib/mandate';
import { toMandateView } from '@/lib/mandate-view';
import { toMicros } from '@/lib/network';
import { agentsFor } from '@/lib/services';
import { getStore } from '@/lib/store/server';
import { NOTEBOOK_PAGES, type NotebookPage } from '@/lib/store/mandates';

export const dynamic = 'force-dynamic';

const view = (uid: string, listingId: string) => {
  const store = getStore();
  const m = store.mandates.get(uid, listingId);
  return m ? toMandateView(m, store.runRequests.spentSince(uid, listingId, startOfUtcDay(Date.now()))) : null;
};
const pagesOf = (v: unknown): NotebookPage[] | null => (Array.isArray(v) && v.every((p) => typeof p === 'string' && (NOTEBOOK_PAGES as readonly string[]).includes(p)) ? (v as NotebookPage[]) : null);
const capOf = (v: unknown): number | null => (typeof v === 'string' && /^\d{1,3}(\.\d{1,6})?$/.test(v) && toMicros(v) <= 100_000_000 ? toMicros(v) : null);

/** The mandate of one of the person's own assistants, or null. Read-only. */
export async function GET(request: Request, ctx: { params: Promise<{ listingId: string }> }) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const { listingId } = await ctx.params;
    await agentsFor(session).load(listingId);
    return json(200, { mandate: view(session.uid, listingId) });
  } catch (err) {
    return apiFailure(err, 'GET /api/mandates/[listingId]');
  }
}

/** Signs (or signs again) the mandate: whom the assistant hires, the daily allowance and the notebook pages it may read. */
export async function POST(request: Request, ctx: { params: Promise<{ listingId: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  const cap = capOf(body?.dailyCapUsd);
  const pages = pagesOf(body?.pages);
  if (!body || typeof body.targetEntity !== 'string' || !isEntityId(body.targetEntity) || cap === null || pages === null) return json(400, { error: 'bad-input' });
  try {
    const { listingId } = await ctx.params;
    await agentsFor(session).load(listingId);
    getStore().mandates.sign(session.uid, { listingId, targetEntity: body.targetEntity, dailyCapMicros: cap, pages });
    return json(200, { mandate: view(session.uid, listingId) });
  } catch (err) {
    return apiFailure(err, 'POST /api/mandates/[listingId]');
  }
}

/** Pause, resume or revoke; or change the allowance or pages while it is not revoked. */
export async function PATCH(request: Request, ctx: { params: Promise<{ listingId: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  if (!body) return json(400, { error: 'bad-input' });
  try {
    const { listingId } = await ctx.params;
    await agentsFor(session).load(listingId);
    const store = getStore();
    if (!store.mandates.get(session.uid, listingId)) return json(404, { error: 'not-found' });
    if (body.state === 'revoked') store.mandates.revoke(session.uid, listingId);
    else if (body.state === 'paused' || body.state === 'active') store.mandates.setState(session.uid, listingId, body.state);
    else if (body.state !== undefined) return json(400, { error: 'bad-input' });
    const cap = body.dailyCapUsd === undefined ? undefined : capOf(body.dailyCapUsd);
    const pages = body.pages === undefined ? undefined : pagesOf(body.pages);
    if (cap === null || pages === null) return json(400, { error: 'bad-input' });
    if (cap !== undefined || pages !== undefined) store.mandates.update(session.uid, listingId, { ...(cap !== undefined ? { dailyCapMicros: cap } : {}), ...(pages !== undefined ? { pages } : {}) });
    return json(200, { mandate: view(session.uid, listingId) });
  } catch (err) {
    return apiFailure(err, 'PATCH /api/mandates/[listingId]');
  }
}
