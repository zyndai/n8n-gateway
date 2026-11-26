import type { Metadata } from 'next';
import { ChatRoute } from '@/components/chat-view';
import { copy } from '@/lib/copy';
import { appMode } from '@/lib/mode';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.chat.title };
export const dynamic = 'force-dynamic';

/** Ask, without an assistant chosen yet: pick one with @. It only checks that you are signed in. */
export default async function ChatIndexPage() {
  const session = await requireGuidedSession('/chat');
  return <ChatRoute id={undefined} mode={appMode()} viewerName={session.name || session.handle} />;
}
