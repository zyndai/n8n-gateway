import { apiFailure, apiSession, json } from '@/lib/api';
import { readAssistants } from '@/lib/assistants';
import { agentsFor } from '@/lib/services';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

/** The person's assistants, each with its purpose. The browser reads this to refresh what it keeps. Read-only. */
export async function GET(request: Request) {
  const session = await apiSession(request, { write: false });
  if (session instanceof Response) return session;
  try {
    return json(200, { assistants: await readAssistants(session) });
  } catch (err) {
    return apiFailure(err, 'GET /api/agents');
  }
}

/** Create a draft agent (with starter credit when it is due). */
export async function POST(request: Request) {
  const session = await apiSession(request, { write: true });
  if (session instanceof Response) return session;
  try {
    const created = await agentsFor(session).create();
    getStore().activity.add(session.uid, 'assistant_created', created.id);
    return json(201, created);
  } catch (err) {
    return apiFailure(err, 'create agent');
  }
}
