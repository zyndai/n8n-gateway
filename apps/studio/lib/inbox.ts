import type { InboxItem } from './contracts';
import type { DeveloperApi } from './gateway/client';
import { buildBody, canonicalJson, hashBody } from './proof';
import type { Store } from './store';

/**
 * Dismisses one of the person's own items, once. A second action on an item that is already handled changes nothing (and
 * is not counted again). Approving is a separate step because it is signed: see {@link approveInbox}.
 */
export function resolveInbox(store: Store, userId: string, id: string, to: 'approved' | 'dismissed', by?: string): InboxItem | null {
  const before = store.inbox.get(userId, id);
  if (!before) return null;
  const after = store.inbox.resolve(userId, id, to, by);
  if (after && before.state === 'open' && after.state === to) {
    store.activity.add(userId, to === 'approved' ? 'review_approved' : 'review_dismissed', before.assistantId, { kind: before.kind });
  }
  return after;
}

export interface ApproveDeps {
  store: Store;
  /** The Gateway as the signed-in person: it signs with their own key. Studio never holds the key. */
  signer: Pick<DeveloperApi, 'signApproval'>;
}

/**
 * Approves one of the person's own items, signed with their own Zynd key (C21). Approving is in the app only: Studio sends
 * nothing to anyone. The signature covers a hash of the report and everything it rested on, and is stored with the exact text
 * that was hashed, so the proof pack can be rebuilt byte for byte. If the Gateway cannot sign, nothing is approved: the item
 * stays open and the error goes to the person. A second approval of an item already handled changes nothing.
 */
export async function approveInbox(deps: ApproveDeps, userId: string, id: string, by?: string): Promise<InboxItem | null> {
  const { store } = deps;
  const before = store.inbox.get(userId, id);
  if (!before) return null;
  if (before.state !== 'open') return before;
  const entityId = store.assistants.entityOf(before.assistantId);
  const body = buildBody({
    assistantId: before.assistantId,
    assistantName: before.assistantName,
    entityId,
    runId: before.runId,
    title: before.title,
    report: before.draft,
    receipts: before.receipts,
    sources: store.inbox.proofSourcesOf(userId, id),
  });
  const contentHash = hashBody(body);
  const signed = await deps.signer.signApproval({ assistantId: before.assistantId, assistantName: before.assistantName, ...(entityId ? { entityId } : {}), runId: before.runId, contentHash });
  // What comes back is only kept if it is about exactly what was sent.
  const st = signed.statement;
  if (st.contentHash !== contentHash || st.runId !== before.runId || st.assistantId !== before.assistantId || st.assistantName !== before.assistantName || (st.entityId ?? null) !== (entityId ?? null)) {
    throw new Error('The signed approval is not for this answer');
  }
  const { item: after, changed } = store.inbox.approveSigned(userId, id, by, canonicalJson(body), signed);
  // Counted once: only the call that actually moved the item from open counts.
  if (changed) store.activity.add(userId, 'review_approved', before.assistantId, { kind: before.kind, signed: true });
  return after;
}
