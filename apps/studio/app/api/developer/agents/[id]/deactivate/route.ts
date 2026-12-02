import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseId } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** Pauses a live agent: it stops answering until it is activated again. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    return json(200, await devApi(session).deactivateListing(parseId((await ctx.params).id)));
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/agents/:id/deactivate');
  }
}
