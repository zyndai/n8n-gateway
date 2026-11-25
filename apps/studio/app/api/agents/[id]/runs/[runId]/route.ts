import { apiFailure, apiSession, json } from '@/lib/api';
import { readRun } from '@/lib/runs';
import { runsFor } from '@/lib/services';

export const dynamic = 'force-dynamic';

/**
 * One run: still working, or its answer, the helpers used, what they cost and the source receipts. Reading never
 * starts or pays for anything. The first read of a finished run may add its item to the review inbox.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string; runId: string }> }) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const { id, runId } = await ctx.params;
    return json(200, await readRun(runsFor(session), session.uid, id, runId));
  } catch (err) {
    return apiFailure(err, 'read run');
  }
}
