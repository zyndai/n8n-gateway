import { apiFailure, apiSession, json, readJson } from '@/lib/api';
import { forgetNote, saveNote } from '@/lib/memory';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** Saves a proposal: the one thing that turns an assistant's suggestion into a note. */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const body = await readJson(request);
  if (body?.action !== 'save') return json(400, { error: 'bad-input' });
  try {
    const { id } = await ctx.params;
    const note = saveNote(getStore(), session.uid, id);
    return note ? json(200, note) : json(404, { error: 'not-found' });
  } catch (err) {
    return apiFailure(err, 'PATCH /api/notebook/[id]');
  }
}

/** Forgets a note, or turns a proposal down. It never reaches a question again. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const { id } = await ctx.params;
    const note = forgetNote(getStore(), session.uid, id);
    return note ? json(200, note) : json(404, { error: 'not-found' });
  } catch (err) {
    return apiFailure(err, 'DELETE /api/notebook/[id]');
  }
}
