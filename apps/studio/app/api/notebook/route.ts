import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import { addNote } from '@/lib/memory';
import { NOTEBOOK_PAGES, type NotebookPage } from '@/lib/store/mandates';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The person's notes: saved ones, and proposals waiting for a yes. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, { notes: getStore().memory.list(session.uid, ['saved', 'proposed']) });
  } catch (err) {
    return apiFailure(err, 'GET /api/notebook');
  }
}

/** Adds a note the person wrote themselves. */
export async function POST(request: Request) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  if (!body || typeof body.text !== 'string' || !body.text.trim() || typeof body.page !== 'string' || !(NOTEBOOK_PAGES as readonly string[]).includes(body.page)) return json(400, { error: 'bad-input' });
  try {
    return json(201, addNote(getStore(), session.uid, body.page as NotebookPage, body.text));
  } catch (err) {
    return apiFailure(err, 'POST /api/notebook');
  }
}
