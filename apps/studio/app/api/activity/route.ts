import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import { buildFeed } from '@/lib/activity-feed';
import type { ActivityType } from '@/lib/contracts';
import { listAgents } from '@/lib/data';
import { gatewayAs } from '@/lib/services';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** Recent activity: our own events merged with uses of the person's published assistants by other businesses. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const limit = Math.max(1, Math.min(Number(new URL(request.url).searchParams.get('limit') ?? 20) || 20, 100));
    const agents = await listAgents(session).catch(() => []);
    const tasks = await gatewayAs(session).listTasks({ direction: 'INBOUND', limit }).catch(() => []);
    return json(200, { items: buildFeed({ events: getStore().activity.recent(session.uid, limit * 2), tasks, names: Object.fromEntries(agents.map((a) => [a.id, a.name])), limit }) });
  } catch (err) {
    return apiFailure(err, 'GET /api/activity');
  }
}

/** The only event the browser may report itself: that a receipt was opened. Everything else is recorded by the server. */
const REPORTABLE = new Set<ActivityType>(['receipt_opened']);

export async function POST(request: Request) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  const type = body?.type as ActivityType | undefined;
  if (!type || !REPORTABLE.has(type)) return json(400, { error: 'bad-input' });
  try {
    const assistantId = typeof body?.assistantId === 'string' ? body.assistantId : undefined;
    // Only an assistant of the person's own can be named in their activity.
    const mine = assistantId ? (await listAgents(session).catch(() => [])).some((a) => a.id === assistantId) : false;
    getStore().activity.add(session.uid, type, mine ? assistantId : null);
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return apiFailure(err, 'POST /api/activity');
  }
}
