'use client';

// The chat history stays mounted while you move between chats (it lives in the chat layout, not in a chat), so choosing a
// chat only moves the "selected" mark: the list does not reload, replay its entrance or change its order.
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { createContext, useContext, useMemo, useState, type CSSProperties } from 'react';
import { ChatHistory } from '@/components/chat-history';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { deleteChat, DEFAULT_CHAT, latestChatId, newChatId, useChatHistory, type ChatEntry } from '@/lib/chat-history';
import { copy } from '@/lib/copy';
import { placeKeys, readPlace, writePlace } from '@/lib/place';
import { useAssistants } from '@/lib/queries';

interface ShellState {
  openSheet: () => void;
}
const Ctx = createContext<ShellState>({ openSheet: () => undefined });
export const useChatShell = () => useContext(Ctx);

export function ChatShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const asked = useSearchParams().get('c');
  const assistants = useAssistants().data;
  const { chats } = useChatHistory((assistants ?? []).map((a) => a.id));
  // Minimized: a slim rail instead of the list (kept for this tab, like the network panel's toggle).
  const [minimized, setMinimized] = useState(() => readPlace(placeKeys.history) === 'min');
  const [sheet, setSheet] = useState(false);
  const h = copy.chat.history;

  const assistantId = params.id ? decodeURIComponent(params.id) : null;
  const chatId = asked ?? (assistantId ? latestChatId(assistantId, chats) : DEFAULT_CHAT);
  const names = useMemo(() => Object.fromEntries((assistants ?? []).map((a) => [a.id, a.name])), [assistants]);
  const open = assistantId ? { assistantId, chatId } : null;
  const openIsNew = open !== null && !chats.some((c) => c.assistantId === open.assistantId && c.chatId === open.chatId);

  const fresh = (id: string) => `/chat/${encodeURIComponent(id)}?c=${newChatId()}`;
  const startNew = () => {
    setSheet(false);
    router.push(assistantId ? fresh(assistantId) : '/chat');
  };
  const remove = (chat: ChatEntry) => {
    deleteChat(chat.assistantId, chat.chatId);
    if (open && chat.assistantId === open.assistantId && chat.chatId === open.chatId) router.replace(fresh(chat.assistantId));
  };
  const state = useMemo<ShellState>(() => ({ openSheet: () => setSheet(true) }), []);
  const toggleMinimized = () =>
    setMinimized((m) => {
      writePlace(placeKeys.history, m ? null : 'min');
      return !m;
    });
  const props = { chats, names, open, openIsNew, onNew: startNew, onDelete: remove };

  return (
    <Ctx.Provider value={state}>
      {/* The width the page leaves on the right: the panel, or the slim rail. */}
      <div style={{ '--history-width': minimized ? '3.25rem' : '18rem' } as CSSProperties}>
        <div className="transition-[padding] duration-200 motion-reduce:transition-none xl:pr-[var(--history-width)]">{children}</div>
        {/* From the toolbar to the bottom of the screen. */}
        <aside className="fixed top-[var(--toolbar-height)] right-0 bottom-0 z-20 hidden w-[var(--history-width)] overflow-hidden border-l border-border bg-background transition-[width] duration-200 motion-reduce:transition-none xl:block" aria-label={h.title}>
          <ChatHistory {...props} minimized={minimized} onMinimize={toggleMinimized} />
        </aside>
      </div>
      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent className="gap-0 p-0 sm:max-w-[320px]" showCloseButton={false} aria-describedby={undefined}>
          <SheetTitle className="sr-only">{h.title}</SheetTitle>
          <div className="h-full" onClickCapture={(e) => ((e.target as HTMLElement).closest('a') ? setSheet(false) : undefined)}>
            <ChatHistory {...props} />
          </div>
        </SheetContent>
      </Sheet>
    </Ctx.Provider>
  );
}
