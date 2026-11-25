import { apiFailure, apiSession, json } from '@/lib/api';
import { verifyOwner } from '@/lib/identity';
import { gatewayAs } from '@/lib/services';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** Checks the signed-in person's own identity for real. Changes no assistant's status. */
export async function POST(request: Request) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    return json(200, await verifyOwner({ store: getStore(), gateway: gatewayAs(session) }, session.uid));
  } catch (err) {
    return apiFailure(err, 'POST /api/identity/verify');
  }
}
