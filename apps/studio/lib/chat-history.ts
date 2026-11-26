'use client';

// Many chats per assistant, kept in this browser (the chat history panel on the right of the chat page).
//
// A chat is one thread of turns under `studio.chat.<assistant>[.<chat>]`; the list of chats is `studio.chats`. The thread an
// assistant had before there were many chats is the chat called `default`: it keeps its old key, so nothing is moved, and it is
// listed even though the index does not know it yet. Every read and write is guarded: without storage the chat just starts fresh.
import { useMemo, useSyncExternalStore } from 'react';
import type { ChatTurn } from './types';

export const DEFAULT_CHAT = 'default';
const INDEX_KEY = 'studio.chats';
const CHANGED = 'studio:chats-changed';
const MAX_CHATS = 100;

export interface ChatEntry {
  assistantId: string;
  chatId: string;
  title: string;
  /** ISO time of the last turn. */
  updatedAt: string;
}

/** Where a chat's thread is kept. The first chat keeps the key it always had. */
export const threadKey = (assistantId: string, chatId: string) => (chatId === DEFAULT_CHAT ? `studio.chat.${assistantId}` : `studio.chat.${assistantId}.${chatId}`);

export const newChatId = () => globalThis.crypto.randomUUID().slice(0, 8);

const get = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const notify = () => window.dispatchEvent(new Event(CHANGED));

function readIndex(): ChatEntry[] {
  try {
    const v = JSON.parse(get(INDEX_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as ChatEntry[]).filter((e) => e && typeof e.assistantId === 'string' && typeof e.chatId === 'string') : [];
  } catch {
    return [];
  }
}

function writeIndex(entries: ChatEntry[]): void {
  try {
    const kept = [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, MAX_CHATS);
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(kept));
  } catch {
    /* the list is not kept */
  }
  notify();
}

/** A short title from the first thing the person asked. */
export function titleOf(turns: ChatTurn[]): string {
  const first = turns.find((t) => t.role === 'user')?.text.replace(/\s+/g, ' ').trim() ?? '';
  return first.length > 60 ? `${first.slice(0, 57)}…` : first;
}

/** Saves a chat's thread and lists it. An empty thread is not listed (a new chat only appears once it has a message). */
export function saveChat(assistantId: string, chatId: string, turns: ChatTurn[]): void {
  if (!turns.length) return;
  try {
    window.localStorage.setItem(threadKey(assistantId, chatId), JSON.stringify(turns.slice(-30)));
  } catch {
    /* the chat just does not come back after a reload */
  }
  const index = readIndex();
  const before = index.find((e) => e.assistantId === assistantId && e.chatId === chatId) ?? legacyEntry(assistantId, chatId);
  // Only a new message moves a chat in the list: opening an old one keeps its place (older turns carry no time).
  const at = [...turns].reverse().find((t) => t.at)?.at ?? before?.updatedAt ?? new Date().toISOString();
  const title = titleOf(turns);
  if (before && before.updatedAt === at && before.title === title && index.some((e) => e === before)) return;
  writeIndex([...index.filter((e) => e !== before), { assistantId, chatId, title, updatedAt: at }]);
}

export function deleteChat(assistantId: string, chatId: string): void {
  try {
    window.localStorage.removeItem(threadKey(assistantId, chatId));
  } catch {
    /* nothing to remove */
  }
  writeIndex(readIndex().filter((e) => !(e.assistantId === assistantId && e.chatId === chatId)));
}

/** The chat an assistant had before there were many: listed from its thread, so it needs no move. */
function legacyEntry(assistantId: string, chatId = DEFAULT_CHAT): ChatEntry | null {
  if (chatId !== DEFAULT_CHAT) return null;
  const raw = get(threadKey(assistantId, DEFAULT_CHAT));
  if (!raw) return null;
  try {
    const turns = JSON.parse(raw) as ChatTurn[];
    if (!Array.isArray(turns) || !turns.length) return null;
    const at = [...turns].reverse().find((t) => t.at)?.at ?? '1970-01-01T00:00:00.000Z';
    return { assistantId, chatId: DEFAULT_CHAT, title: titleOf(turns), updatedAt: at };
  } catch {
    return null;
  }
}

const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGED, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(CHANGED, cb);
    window.removeEventListener('storage', cb);
  };
};

/**
 * The person's chats, newest first, for the assistants they still have. `ready` is false while the page is being
 * server-rendered or hydrated, so the first client render matches the server's.
 */
export function useChatHistory(assistantIds: string[]): { chats: ChatEntry[]; ready: boolean } {
  // The snapshot is the raw index text: it changes exactly when a chat is saved or deleted (here or in another tab).
  const snapshot = useSyncExternalStore(
    subscribe,
    () => get(INDEX_KEY) ?? '',
    () => null,
  );
  const ready = snapshot !== null;
  const ids = assistantIds.join('\u0000');
  const chats = useMemo(() => {
    if (!ready) return [];
    const known = new Set(ids ? ids.split('\u0000') : []);
    const indexed = readIndex().filter((e) => known.has(e.assistantId));
    const legacy = [...known].filter((id) => !indexed.some((e) => e.assistantId === id && e.chatId === DEFAULT_CHAT)).flatMap((id) => legacyEntry(id) ?? []);
    return [...indexed, ...legacy].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, snapshot, ids]);
  return { chats, ready };
}

/** The chat to open for an assistant when the address names none: its newest, else the first one. */
export const latestChatId = (assistantId: string, chats: ChatEntry[]): string => chats.find((c) => c.assistantId === assistantId)?.chatId ?? DEFAULT_CHAT;
