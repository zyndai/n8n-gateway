import { apiFailure, apiSession } from '@/lib/api';
import { exportNotebook } from '@/lib/memory';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The person's kept notes as a file to take with them. Only theirs; nothing staged, forgotten or still waiting for a yes. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const file = exportNotebook(getStore().memory.list(session.uid, ['saved']));
    return new Response(JSON.stringify(file, null, 2), { status: 200, headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="zynd-notebook.json"', 'Cache-Control': 'no-store' } });
  } catch (err) {
    return apiFailure(err, 'GET /api/notebook/export');
  }
}
