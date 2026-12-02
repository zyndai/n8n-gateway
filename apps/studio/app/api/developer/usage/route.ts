import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseDays, parseId, usageView } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** Calls, results and earnings per day for the last 7, 30 or 90 days, optionally for one agent (`?listingId=`), and requests per key. */
export async function GET(request: Request) {
  const session = await apiDeveloper(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const params = new URL(request.url).searchParams;
    const days = parseDays(params.get('days'));
    const listingId = params.get('listingId');
    const api = devApi(session);
    const [{ series, totals }, keyUsage] = await Promise.all([
      api.analyticsSeries({ days, ...(listingId ? { listingId: parseId(listingId) } : {}) }),
      // Counting requests per key is newer than the rest: a Gateway without it just leaves that part out.
      api.apiKeyUsage(days).then((r) => r.keys, () => undefined),
    ]);
    return json(200, usageView(days, series, totals, new Date(), keyUsage));
  } catch (err) {
    return apiFailure(err, 'GET /api/developer/usage');
  }
}
