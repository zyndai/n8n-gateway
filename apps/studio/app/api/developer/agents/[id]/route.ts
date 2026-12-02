import { apiDeveloper, apiFailure, json, readJson } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseAgentPatch, parseId } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** Name, summary or price. An agent that is not theirs answers not-found. */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const id = parseId((await ctx.params).id);
    return json(200, await devApi(session).updateListing(id, parseAgentPatch(await readJson(request))));
  } catch (err) {
    return apiFailure(err, 'PATCH /api/developer/agents/:id');
  }
}

/** Stops the agent if it is live and deletes it. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    await devApi(session).deleteListing(parseId((await ctx.params).id));
    return json(200, { deleted: true });
  } catch (err) {
    return apiFailure(err, 'DELETE /api/developer/agents/:id');
  }
}
