import 'server-only';
import { listAgents } from './data';
import type { StudioSession } from './session-cookie';
import { getStore } from './store/server';
import type { AssistantItem } from './types';

/**
 * The person's assistants as the browser keeps them: each agent with its purpose. The layout reads it to fill the
 * browser's cache on a full page load, and `GET /api/agents` serves it for the background refreshes, so both agree.
 * Throws when the agent list cannot be read: the caller decides what that means (the browser keeps what it has).
 */
export async function readAssistants(session: StudioSession): Promise<AssistantItem[]> {
  const agents = await listAgents(session);
  const purposes = getStore().assistants.listFor(session.uid);
  return agents.map((a) => ({ ...a, purpose: purposes[a.id] ?? null }));
}
