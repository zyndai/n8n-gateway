import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import type { ChatTurnIn } from '@/lib/agents/service';
import { startRun } from '@/lib/runs';
import { runsFor } from '@/lib/services';

export const dynamic = 'force-dynamic';

/**
 * Start one run for one message. The browser makes a key per message and sends it as `Idempotency-Key`: the same key
 * returns the same run, so a retry, a double click or a reload never charges twice. It then polls `/runs/<id>`.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  if (!body || typeof body.message !== 'string') return json(400, { error: 'bad-input' });
  const history: ChatTurnIn[] = Array.isArray(body.history)
    ? (body.history as unknown[])
        .filter((t): t is { role: 'user' | 'agent'; text: string } => typeof t === 'object' && t !== null && ['user', 'agent'].includes((t as ChatTurnIn).role) && typeof (t as ChatTurnIn).text === 'string')
        .slice(-6)
    : [];
  try {
    const { id } = await ctx.params;
    const out = await startRun(runsFor(session), session.uid, id, request.headers.get('idempotency-key'), body.message, history);
    return json(202, out);
  } catch (err) {
    return apiFailure(err, 'start run');
  }
}
