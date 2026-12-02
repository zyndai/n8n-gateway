import { apiDeveloper, apiFailure, json, readJson } from '@/lib/api';
import { devApi } from '@/lib/developer-server';
import { parseNewAgent } from '@/lib/developer-service';

export const dynamic = 'force-dynamic';

/** The person's agents (Gateway listings), newest first. */
export async function GET(request: Request) {
  const session = await apiDeveloper(request, { write: false });
  if (session instanceof Response) return session;
  try {
    const agents = await devApi(session).listListings();
    return json(200, { agents: [...agents].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
  } catch (err) {
    return apiFailure(err, 'GET /api/developer/agents');
  }
}

/** A new draft agent. Nothing goes on the network until it is activated. */
export async function POST(request: Request) {
  const session = await apiDeveloper(request, { write: true });
  if (session instanceof Response) return session;
  try {
    return json(201, await devApi(session).createListing(parseNewAgent(await readJson(request))));
  } catch (err) {
    return apiFailure(err, 'POST /api/developer/agents');
  }
}
