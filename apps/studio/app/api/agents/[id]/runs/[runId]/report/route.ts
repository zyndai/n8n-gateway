import { apiFailure, apiSession, json } from '@/lib/api';
import { reportProblem } from '@/lib/runs';
import { runsFor } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** The person says there was a problem with this answer (it counts toward the answering assistant's trust). Once per person per answer. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string; runId: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const { id, runId } = await ctx.params;
    return json(200, await reportProblem(runsFor(session), session.uid, id, runId));
  } catch (err) {
    return apiFailure(err, 'POST /api/agents/[id]/runs/[runId]/report');
  }
}
