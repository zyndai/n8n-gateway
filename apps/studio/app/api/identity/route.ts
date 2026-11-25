import { apiFailure, apiSession, json } from '@/lib/api';
import { lastResults } from '@/lib/identity';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The last passport check of the person and of each assistant (no new check is made). */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, lastResults({ store: getStore() }, session.uid));
  } catch (err) {
    return apiFailure(err, 'GET /api/identity');
  }
}
