import type { Metadata } from 'next';
import { ChatView } from '@/components/chat-view';
import { copy } from '@/lib/copy';
import { listAgents } from '@/lib/data';
import { appMode } from '@/lib/mode';
import { requireGuidedSession } from '@/lib/session';
import { readinessOf } from '@/lib/status';

export const metadata: Metadata = { title: copy.chat.title };
export const dynamic = 'force-dynamic';

/** Ask, without an assistant chosen yet: pick one with @. */
export default async function ChatIndexPage() {
  const session = await requireGuidedSession('/chat');
  const agents = await listAgents(session).catch(() => []);
  return <ChatView assistants={agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a) }))} current={null} mode={appMode()} network={null} viewerName={session.name || session.handle} />;
}
