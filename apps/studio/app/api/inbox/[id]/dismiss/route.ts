import { apiFailure, apiSession, json } from '@/lib/api';
import { resolveInbox } from '@/lib/inbox';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** Dismisss one item of the person's own inbox. In the app only: nothing is sent to anyone. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const { id } = await ctx.params;
    const item = resolveInbox(getStore(), session.uid, id, 'dismissed');
    return item ? json(200, item) : json(404, { error: 'not-found' });
  } catch (err) {
    return apiFailure(err, 'POST /api/inbox/[id]/dismiss');
  }
}
