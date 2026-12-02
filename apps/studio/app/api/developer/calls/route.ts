import { apiDeveloper, apiFailure, json } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseCallsQuery } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** Calls in and out, newest first: `?direction=INBOUND|OUTBOUND&listingId=&limit=` (metadata only, never the content). */
export async function GET(request: Request) {
  const session = await apiDeveloper(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, { calls: await devApi(session).listTasks(parseCallsQuery(new URL(request.url).searchParams)) });
  } catch (err) {
    return apiFailure(err, 'GET /api/developer/calls');
  }
}
