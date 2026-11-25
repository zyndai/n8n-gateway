'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type { InboxItem } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';

/** Approve or dismiss one inbox item, saved on the server (locally only in preview). Returns the item as it is now, or null. */
export function useResolveInbox(preview: boolean): { resolve(item: InboxItem, to: 'approved' | 'dismissed'): Promise<InboxItem | null>; busy: boolean } {
  const [busy, setBusy] = useState(false);
  const resolve = useCallback(
    async (item: InboxItem, to: 'approved' | 'dismissed'): Promise<InboxItem | null> => {
      setBusy(true);
      try {
        if (preview) return { ...item, state: to, resolvedAt: new Date().toISOString() };
        const res = await fetch(`/api/inbox/${encodeURIComponent(item.id)}/${to === 'approved' ? 'approve' : 'dismiss'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const body = (await res.json().catch(() => ({}))) as InboxItem & { error?: string };
        if (!res.ok) {
          toast.error(apiMessage(body.error));
          return null;
        }
        return body;
      } catch {
        toast.error(copy.review.failed);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [preview],
  );
  return { resolve, busy };
}
