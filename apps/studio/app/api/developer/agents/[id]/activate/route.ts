import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseId } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Puts the agent on the network (or turns a paused one back on). Safe to repeat. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    return json(200, await devApi(session).activateListing(parseId((await ctx.params).id)));
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/agents/:id/activate');
  }
}
