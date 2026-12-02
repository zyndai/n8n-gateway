import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { developerSetupDeps } from '@/lib/developer-server';
import { readPassword } from '@/lib/developer-setup';
import { HitLimiter } from '@/lib/rate-limit';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** Ten reveals an hour for each person: a brake, because the password is shown in the clear. */
const limiter = new HitLimiter(10, 60 * 60_000);

/** Shows the n8n password. A POST (never a GET: no link, no prefetch), never cached, and each time is recorded. */
export async function POST(request: Request) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    if (!limiter.take(session.uid)) return json(429, { error: 'rate-limited' });
    const password = readPassword(developerSetupDeps(), session.uid);
    if (!password) return json(404, { error: 'none' });
    getStore().activity.add(session.uid, 'dev_n8n_password_shown');
    return json(200, { password });
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/n8n/password');
  }
}
