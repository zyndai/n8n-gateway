import { apiFailure, apiSession, json } from '@/lib/api';
import { exploreCards } from '@/lib/explore';
import { exploreDeps } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** The assistants a person can find, with optional search words. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const q = new URL(request.url).searchParams.get('q') ?? undefined;
    const cards = await exploreCards(exploreDeps(session), session.uid, q);
    return json(200, { cards });
  } catch (err) {
    return apiFailure(err, 'GET /api/explore');
  }
}
