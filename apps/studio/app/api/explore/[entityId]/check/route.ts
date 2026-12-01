import { apiFailure, apiSession, json } from '@/lib/api';
import { isEntityId } from '@/lib/explore';
import { gatewayAs, services } from '@/lib/services';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Checks another agent's passport from its public card (or returns the check from the last 10 minutes). Read-only: it
 * changes nothing anywhere. "Couldn't check" is a 503, never a failed passport.
 */
export async function POST(request: Request, ctx: { params: Promise<{ entityId: string }> }) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  const { entityId: raw } = await ctx.params;
  const entityId = decodeURIComponent(raw);
  if (!isEntityId(entityId)) return json(400, { error: 'bad-input' });
  try {
    const result = await services().entities.check(entityId, gatewayAs(session));
    return result ? json(200, result) : json(503, { error: 'unavailable' });
  } catch (err) {
    return apiFailure(err, 'POST /api/explore/[entityId]/check');
  }
}
