import { apiFailure, apiSession, json } from '@/lib/api';
import { approveInbox } from '@/lib/inbox';
import { gatewayAs } from '@/lib/services';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/**
 * Approves one item of the person's own inbox, signed with their own Zynd key (nothing is sent to anyone: the approval
 * stays in the app). If the signature cannot be made, nothing is approved and the item stays open.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const { id } = await ctx.params;
    const item = await approveInbox({ store: getStore(), signer: gatewayAs(session) }, session.uid, id, session.handle);
    return item ? json(200, item) : json(404, { error: 'not-found' });
  } catch (err) {
    return apiFailure(err, 'POST /api/inbox/[id]/approve');
  }
}
