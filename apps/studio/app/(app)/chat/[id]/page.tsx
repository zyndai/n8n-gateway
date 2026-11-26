import type { Metadata } from 'next';
import { ChatRoute } from '@/components/chat-view';
import { copy } from '@/lib/copy';
import { appMode } from '@/lib/mode';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.chat.title };
export const dynamic = 'force-dynamic';

/**
 * One assistant's thread. The page does not wait for anything but the sign-in check: the assistant is looked up in the
 * person's own list in the browser's data cache (another person's id, or an id that does not exist, is the same "nothing
 * here"), and the network panel reads its own start after the page shows.
 */
export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireGuidedSession(`/chat/${id}`);
  return <ChatRoute id={id} mode={appMode()} viewerName={session.name || session.handle} />;
}
