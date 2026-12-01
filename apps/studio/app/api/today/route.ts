import { apiFailure, apiSession, json } from '@/lib/api';
import { agentsFor } from '@/lib/services';
import { getStore } from '@/lib/store/server';
import { buildToday } from '@/lib/today';

export const dynamic = 'force-dynamic';

/** What Home's "Today" strip shows: money in and out today, answers being worked on, drafts waiting and one note. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const store = getStore();
    // The network being slow or down only blanks the two money figures: the rest is Studio's own and is always there.
    const money = await agentsFor(session).today().catch(() => ({ inUsd: null, outUsd: null }));
    return json(200, buildToday({ ...money, working: store.runRequests.working(session.uid, Date.now()), waiting: store.inbox.countOpen(session.uid), notes: store.memory.list(session.uid, ['saved']) }));
  } catch (err) {
    return apiFailure(err, 'GET /api/today');
  }
}
