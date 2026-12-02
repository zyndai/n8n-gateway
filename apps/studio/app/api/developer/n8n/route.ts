import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { developerSetupDeps } from '@/lib/developer-server';
import { n8nAccessView } from '@/lib/developer-service';
import { DeveloperSetupError, setupDeveloperN8n } from '@/lib/developer-setup';
import { developerEnv } from '@/lib/env';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Where the person's n8n account stands. Never the password. */
export async function GET(request: Request) {
  const session = await apiDeveloper(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, n8nAccessView(getStore().developerN8n.get(session.uid), developerEnv(), session.email));
  } catch (err) {
    return apiFailure(err, 'GET /api/developer/n8n');
  }
}

/** Sets the account up (or finishes it): safe to repeat, and a double click runs it once. The reply is the new state. */
export async function POST(request: Request) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  const env = developerEnv();
  if (!env.n8nEnabled) return json(409, { error: 'off' });
  try {
    const row = await setupDeveloperN8n(developerSetupDeps(), session);
    return json(200, n8nAccessView(row, env, session.email));
  } catch (err) {
    if (err instanceof DeveloperSetupError && err.step !== 'config') {
      // The row says which step stopped; the screen shows it with a "Try again".
      console.error(`POST /api/developer/n8n: ${err.message}`);
      return json(err.busy ? 429 : 502, { error: err.busy ? 'busy' : 'unavailable', access: n8nAccessView(getStore().developerN8n.get(session.uid), env, session.email, err.busy) });
    }
    return apiFailure(err, 'POST /api/developer/n8n');
  }
}
