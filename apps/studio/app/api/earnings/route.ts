import { apiFailure, apiSession, json } from '@/lib/api';
import { agentsFor } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** One of the person's own assistants' day: what came in and what it paid on. `?id=<assistant>&days=1`. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  const params = new URL(request.url).searchParams;
  const id = params.get('id');
  const days = Math.min(30, Math.max(1, Math.trunc(Number(params.get('days') ?? '1')) || 1));
  if (!id || id.length > 100) return json(400, { error: 'bad-input' });
  try {
    return json(200, await agentsFor(session).earningsDay(id, days));
  } catch (err) {
    return apiFailure(err, 'GET /api/earnings');
  }
}
