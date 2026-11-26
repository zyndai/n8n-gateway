import { apiFailure, apiSession, json } from '@/lib/api';
import { agentsFor } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** What one assistant did lately: its recent runs and what other businesses paid it. Read-only. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const { id } = await ctx.params;
    return json(200, { items: await agentsFor(session).activity(id) });
  } catch (err) {
    return apiFailure(err, 'GET /api/agents/[id]/activity');
  }
}
