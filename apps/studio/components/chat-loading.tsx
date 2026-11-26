'use client';

import { useSyncExternalStore } from 'react';
import { ChatSkeleton } from '@/components/ds/skeletons';
import { peekPendingAsk } from '@/lib/pending-ask';

const subscribe = () => () => {};

/** The chat's placeholder. If a question was just sent from Home or Ask, it shows that question and the thinking indicator at once. */
export function ChatLoading() {
  const ask = useSyncExternalStore(subscribe, () => peekPendingAsk()?.message ?? null, () => null);
  return <ChatSkeleton {...(ask ? { ask } : {})} />;
}
