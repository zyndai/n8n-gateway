'use client';

// The chat history: every chat the person has had, newest first, with New chat at the top. It stands on the right of the
// chat page from the toolbar to the bottom of the screen (a slide-in sheet on narrower screens).
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import type { ChatEntry } from '@/lib/chat-history';
import { cn } from '@/lib/utils';

export interface ChatHistoryProps {
  chats: ChatEntry[];
  /** Assistant names, to say whom each chat is with. */
  names: Record<string, string>;
  /** The chat that is open, if it is one of the listed ones (or a new one that has no message yet). */
  open: { assistantId: string; chatId: string } | null;
  onNew: () => void;
  /** On the page's side panel: shrinks it to a slim rail. Unset in the slide-in sheet. */
  onMinimize?: () => void;
  /** The slim rail: just the buttons to open the panel again and to start a chat. */
  minimized?: boolean;
  /** True while the open chat has no message yet: it shows as a "New chat" row at the top. */
  openIsNew: boolean;
  onDelete: (chat: ChatEntry) => void;
}

const href = (c: ChatEntry) => `/chat/${encodeURIComponent(c.assistantId)}?c=${encodeURIComponent(c.chatId)}`;

function when(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t) || t < 86_400_000) return '';
  const d = new Date(t);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ChatHistory({ chats, names, open, onNew, openIsNew, onDelete, onMinimize, minimized }: ChatHistoryProps) {
  const c = copy.chat.history;
  if (minimized) {
    return (
      <div className="flex h-full flex-col items-center gap-1 py-3">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={c.expand} title={c.expand} onClick={onMinimize}>
          <ChevronLeft aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={c.new} title={c.new} onClick={onNew}>
          <Plus aria-hidden />
        </Button>
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <h2 className="text-title">{c.title}</h2>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={onNew}>
            <Plus aria-hidden />
            {c.new}
          </Button>
          {onMinimize ? (
            <Button type="button" variant="ghost" size="icon-sm" aria-label={c.minimize} title={c.minimize} onClick={onMinimize}>
              <ChevronRight aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto p-2" aria-label={c.title}>
        {openIsNew ? (
          <div aria-current="page" className="mb-0.5 flex h-12 items-center rounded-md border border-border bg-surface px-3 text-small font-medium shadow-raised">
            {c.untitled}
          </div>
        ) : null}
        {chats.length === 0 && !openIsNew ? <p className="px-3 py-6 text-center text-small text-muted-foreground">{c.empty}</p> : null}
        <ul className="flex flex-col gap-0.5 [&>li]:list-none">
          {chats.map((chat) => {
            const active = open?.assistantId === chat.assistantId && open.chatId === chat.chatId && !openIsNew;
            const who = names[chat.assistantId];
            return (
              <li key={`${chat.assistantId}/${chat.chatId}`} className="group relative">
                <Link
                  href={href(chat)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-12 flex-col justify-center rounded-md border border-transparent px-3 py-1.5 pr-10 outline-none transition-[background-color,border-color,box-shadow] duration-200 hover:bg-track focus-visible:ring-2 focus-visible:ring-ring',
                    active && 'border-border bg-surface shadow-raised hover:bg-surface',
                  )}
                >
                  <span className="truncate text-small font-medium">{chat.title || c.untitled}</span>
                  <span className="truncate text-caption text-muted-foreground">{[who ? `@${who}` : '', when(chat.updatedAt)].filter(Boolean).join(' · ')}</span>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-1/2 right-1.5 -translate-y-1/2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 max-xl:opacity-100"
                  aria-label={c.delete(chat.title || c.untitled)}
                  onClick={() => onDelete(chat)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
