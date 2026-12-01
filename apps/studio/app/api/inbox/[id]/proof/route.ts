import { apiFailure, apiSession, json } from '@/lib/api';
import { buildPack, checkPack } from '@/lib/proof';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

const fileName = (name: string): string => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'answer'}-proof.json`;

/**
 * The proof pack of an approval the person signed: the report, every receipt and sealed source behind it, and the signed
 * approval, as one file anyone can check later without Studio. Only for the person's own signed approvals. A pack that does
 * not check out against itself is never handed over.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const { id } = await ctx.params;
    const kept = getStore().inbox.signedOf(session.uid, id);
    if (!kept) return json(404, { error: 'not-found' });
    const body = JSON.parse(kept.body) as Parameters<typeof buildPack>[0];
    const pack = buildPack(body, kept.signed);
    if (!checkPack(pack).valid) return json(500, { error: 'unavailable' });
    return new Response(JSON.stringify(pack, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${fileName(body.assistant.name)}"`, 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    return apiFailure(err, 'GET /api/inbox/[id]/proof');
  }
}
