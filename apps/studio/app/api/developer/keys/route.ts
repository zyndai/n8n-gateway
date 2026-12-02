import { apiDeveloper, apiFailure, json, readJson } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { keysView, parseNewKey } from '@/lib/developer-service';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The person's Gateway API keys (never the secrets: only a prefix). */
export async function GET(request: Request) {
  const session = await apiDeveloper(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, { keys: keysView(await devApi(session).listApiKeys(), getStore().developerN8n.get(session.uid)) });
  } catch (err) {
    return apiFailure(err, 'GET /api/developer/keys');
  }
}

/** A new key. The reply holds the full key once; it cannot be read again. */
export async function POST(request: Request) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const body = parseNewKey(await readJson(request));
    return json(201, await devApi(session).createApiKey(body));
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/keys');
  }
}

