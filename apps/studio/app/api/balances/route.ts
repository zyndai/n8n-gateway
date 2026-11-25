import { apiFailure, apiSession, json } from '@/lib/api';
import { readBalances } from '@/lib/data';

export const dynamic = 'force-dynamic';

/** The owner's balance and each assistant's own, in dollars. `?fresh=1` reads the chain again. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, await readBalances(session, { fresh: new URL(request.url).searchParams.get('fresh') === '1' }));
  } catch (err) {
    return apiFailure(err, 'GET /api/balances');
  }
}
