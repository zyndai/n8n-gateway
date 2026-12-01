import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import { isEntityId, trustOf } from '@/lib/explore';
import { agentsFor, exploreDeps, services } from '@/lib/services';
import { getStore } from '@/lib/store/server';
import { adoptHelper } from '@/lib/use-it';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Makes the person's own one-helper assistant from another assistant (once per key). Nothing is paid here: the first question is. */
export async function POST(request: Request, ctx: { params: Promise<{ entityId: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  const { entityId: raw } = await ctx.params;
  const entityId = decodeURIComponent(raw);
  if (!isEntityId(entityId) || typeof body?.key !== 'string') return json(400, { error: 'bad-input' });
  try {
    const store = getStore();
    const out = await adoptHelper({ store, agents: agentsFor(session), registry: services().registry, trust: (id) => trustOf(exploreDeps(session), id) }, session.uid, entityId, body.key);
    return json(out.reused ? 200 : 201, out);
  } catch (err) {
    return apiFailure(err, 'POST /api/explore/[entityId]/use');
  }
}
