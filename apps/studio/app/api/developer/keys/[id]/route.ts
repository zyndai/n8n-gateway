import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseId } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** Revokes a key at once. Anything still using it stops working. A key that is not theirs answers not-found. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    await devApi(session).revokeApiKey(parseId((await ctx.params).id));
    return json(200, { revoked: true });
  } catch (err) {
    return apiFailure(err, 'DELETE /api/developer/keys/:id');
  }
}
