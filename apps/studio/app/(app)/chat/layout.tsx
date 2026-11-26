import { ChatShell } from '@/components/chat-shell';

/** The chat pages share one history panel that stays in place while you move between chats. */
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <ChatShell>{children}</ChatShell>;
}
