import { apiFailure, apiSession, json } from '@/lib/api';
import { exploreCards } from '@/lib/explore';
import { exploreDeps } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** One page of what a person can find (`kind` assistant or service, optional search words and page size), never their own. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const params = new URL(request.url).searchParams;
    const query = params.get('q') ?? undefined;
    const kind = params.get('kind') === 'service' ? 'service' : 'agent';
    const limit = Number(params.get('limit')) || undefined;
    return json(200, await exploreCards(exploreDeps(session), session.uid, { ...(query ? { query } : {}), kind, ...(limit ? { limit } : {}) }));
  } catch (err) {
    return apiFailure(err, 'GET /api/explore');
  }
}
