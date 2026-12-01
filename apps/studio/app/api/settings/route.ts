import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The person's rule about trust. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, { minTrust: getStore().accounts.get(session.uid)?.minTrust ?? null });
  } catch (err) {
    return apiFailure(err, 'GET /api/settings');
  }
}

/** Sets the lowest trust score the person will use an assistant at: 1 to 100, or null for no rule. */
export async function PATCH(request: Request) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  const v = body?.minTrust;
  if (!(v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 100))) return json(400, { error: 'bad-input' });
  try {
    return json(200, { minTrust: getStore().accounts.setMinTrust(session.uid, v).minTrust });
  } catch (err) {
    return apiFailure(err, 'PATCH /api/settings');
  }
}
