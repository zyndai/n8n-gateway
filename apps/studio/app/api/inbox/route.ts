import { apiFailure, apiSession, json } from '@/lib/api';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The owner's review inbox: drafts waiting (Needs you), answers held back (Held) and the ones already handled (Done). */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const state = new URL(request.url).searchParams.get('state') === 'open' ? 'open' : 'all';
    return json(200, { items: getStore().inbox.list(session.uid, state, 200) });
  } catch (err) {
    return apiFailure(err, 'GET /api/inbox');
  }
}
