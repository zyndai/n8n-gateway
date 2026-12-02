import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { devApi } from '@/lib/developer-server';

export const dynamic = 'force-dynamic';

/** Public addresses and balances only: the owner's and each agent's own. */
export async function GET(request: Request) {
  const session = await apiDeveloper(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, await devApi(session).wallet());
  } catch (err) {
    return apiFailure(err, 'GET /api/developer/wallet');
  }
}
