import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChatView } from '@/components/chat-view';
import { copy } from '@/lib/copy';
import { listAgents } from '@/lib/data';
import { appMode } from '@/lib/mode';
import { agentsFor } from '@/lib/services';
import { requireGuidedSession } from '@/lib/session';
import { readinessOf } from '@/lib/status';

export const metadata: Metadata = { title: copy.chat.title };
export const dynamic = 'force-dynamic';

/**
 * One assistant's thread. The assistant is looked up in the signed-in person's own list: another person's id, or an id
 * that does not exist, is the same "nothing here", and nothing about it is revealed.
 */
export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireGuidedSession(`/chat/${id}`);
  const agents = await listAgents(session).catch(() => null);
  if (agents === null) throw new Error('The assistants could not be read');
  const agent = agents.find((a) => a.id === id);
  if (!agent) notFound();
  const mode = appMode();
  // The picture of the network starts from the assistant's credit and its own steps; without it the chat still works.
  const network = mode === 'live' && agent.hasWorkflow ? await agentsFor(session).network(id).catch(() => null) : null;
  return (
    <ChatView
      assistants={agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a) }))}
      current={{ id: agent.id, name: agent.name, ...readinessOf(agent), creditUsd: agent.creditUsd, hasWorkflow: agent.hasWorkflow }}
      mode={mode}
      network={network}
      viewerName={session.name || session.handle}
    />
  );
}
