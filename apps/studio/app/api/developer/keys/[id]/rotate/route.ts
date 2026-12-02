import { apiDeveloper, apiFailure, json, readJson } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseId, parseRotate } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** A replacement key (shown once in the reply); the old one keeps working for the chosen number of hours. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const id = parseId((await ctx.params).id);
    return json(200, await devApi(session).rotateApiKey(id, parseRotate(await readJson(request))));
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/keys/:id/rotate');
  }
}
