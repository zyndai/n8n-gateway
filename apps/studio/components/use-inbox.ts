'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type { InboxItem } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { keys, setInboxItem, useQueryClient, useQueryEnv } from '@/lib/queries';

/**
 * Approve or dismiss one inbox item. The screen changes at once (the item moves to Done in the browser's cache, which the
 * review count, Home and the chat all read), then the server confirms. If the server refuses, the item goes back and the
 * person is told why. Returns the item as it is now, or null. Preview only changes the screen.
 */
export function useResolveInbox(handle?: string): { resolve(item: InboxItem, to: 'approved' | 'dismissed'): Promise<InboxItem | null>; busy: boolean } {
  const client = useQueryClient();
  const { mode } = useQueryEnv();
  const preview = mode === 'preview';
  const [busy, setBusy] = useState(false);
  const resolve = useCallback(
    async (item: InboxItem, to: 'approved' | 'dismissed'): Promise<InboxItem | null> => {
      const optimistic: InboxItem = { ...item, state: to, resolvedAt: new Date().toISOString(), approvedBy: to === 'approved' ? (handle ?? null) : null };
      setInboxItem(client, optimistic);
      if (preview) return optimistic;
      setBusy(true);
      const undo = () => void setInboxItem(client, item);
      try {
        const res = await fetch(`/api/inbox/${encodeURIComponent(item.id)}/${to === 'approved' ? 'approve' : 'dismiss'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const body = (await res.json().catch(() => ({}))) as InboxItem & { error?: string };
        if (!res.ok) {
          undo();
          toast.error(apiMessage(body.error));
          return null;
        }
        setInboxItem(client, body);
        // The server is the record: read the list again so anything it changed alongside shows too.
        void client.invalidateQueries({ queryKey: keys.inbox });
        void client.invalidateQueries({ queryKey: keys.feed });
        return body;
      } catch {
        undo();
        toast.error(copy.review.failed);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, handle, preview],
  );
  return { resolve, busy };
}
