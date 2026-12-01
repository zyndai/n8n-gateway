import { apiFailure, apiSession, json } from '@/lib/api';
import { exploreProfile } from '@/lib/explore';
import { exploreDeps } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** One assistant's profile. Read-only. */
export async function GET(request: Request, ctx: { params: Promise<{ entityId: string }> }) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const { entityId } = await ctx.params;
    const profile = await exploreProfile(exploreDeps(session), session.uid, decodeURIComponent(entityId));
    return profile ? json(200, profile) : json(404, { error: 'not-found' });
  } catch (err) {
    return apiFailure(err, 'GET /api/explore/[entityId]');
  }
}
