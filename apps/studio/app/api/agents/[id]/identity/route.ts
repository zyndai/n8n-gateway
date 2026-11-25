import { apiFailure, apiSession, json } from '@/lib/api';
import { verifyAgent } from '@/lib/identity';
import { agentsFor, gatewayAs } from '@/lib/services';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** Checks one assistant's identity. A draft answers "not on the network yet", which is the result, not an error. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const { id } = await ctx.params;
    // Ownership first: a stranger's assistant is a plain not-found, before the Gateway is asked anything.
    await agentsFor(session).load(id);
    return json(200, await verifyAgent({ store: getStore(), gateway: gatewayAs(session) }, session.uid, id));
  } catch (err) {
    return apiFailure(err, 'POST /api/agents/[id]/identity');
  }
}
