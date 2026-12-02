import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { developerSetupDeps } from '@/lib/developer-server';
import { resetPassword } from '@/lib/developer-setup';
import { HitLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const limiter = new HitLimiter(5, 60 * 60_000);

/** A new n8n password, shown once in the reply. Signs in to n8n with the stored one, so it is also rate limited by n8n. */
export async function POST(request: Request) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    if (!limiter.take(session.uid)) return json(429, { error: 'rate-limited' });
    return json(200, { password: await resetPassword(developerSetupDeps(), session.uid) });
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/n8n/reset');
  }
}
