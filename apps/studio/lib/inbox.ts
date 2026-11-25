import type { InboxItem } from './contracts';
import type { Store } from './store';

/**
 * Approves or dismisses one of the person's own items, once. A second action on an item that is already handled
 * changes nothing (and is not counted again). Approving is in the app only: Studio sends nothing to anyone.
 */
export function resolveInbox(store: Store, userId: string, id: string, to: 'approved' | 'dismissed'): InboxItem | null {
  const before = store.inbox.get(userId, id);
  if (!before) return null;
  const after = store.inbox.resolve(userId, id, to);
  if (after && before.state === 'open' && after.state === to) {
    store.activity.add(userId, to === 'approved' ? 'review_approved' : 'review_dismissed', before.assistantId, { kind: before.kind });
  }
  return after;
}
