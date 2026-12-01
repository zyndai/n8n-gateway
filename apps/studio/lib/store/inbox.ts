import { randomUUID } from 'node:crypto';
import type { InboxItem, InboxKind, InboxReason, InboxState, SourceReceipt } from '../contracts';
import type { SignedApproval } from '../gateway/client';
import type { ProofSource } from '../n8n/receipts';
import { fingerprint } from '../proof';
import type { Db } from './db';

type Raw = Record<string, string | null>;

const toStamp = (json: string | null): InboxItem['signed'] => {
  if (!json) return null;
  try {
    const s = JSON.parse(json) as SignedApproval;
    return { by: s.statement.handle ?? null, at: s.statement.approvedAt, keyFingerprint: fingerprint(s.publicKey) };
  } catch {
    return null;
  }
};

const toItem = (r: Raw): InboxItem => ({
  id: r.id as string,
  assistantId: r.listing_id as string,
  assistantName: r.assistant_name as string,
  runId: r.run_id as string,
  kind: r.kind as InboxKind,
  state: r.state as InboxState,
  title: r.title as string,
  reason: r.reason as InboxReason,
  draft: r.draft as string,
  receipts: JSON.parse(r.receipts as string) as SourceReceipt[],
  createdAt: r.created_at as string,
  resolvedAt: r.resolved_at ?? null,
  approvedBy: r.approved_by ?? null,
  signed: toStamp(r.signed ?? null),
});

export interface NewInboxItem {
  assistantId: string;
  assistantName: string;
  runId: string;
  kind: InboxKind;
  title: string;
  reason: InboxReason;
  draft: string;
  receipts: SourceReceipt[];
  /** The signed answers behind the sealed receipts (server only; they go into the proof pack when the item is approved). */
  proofSources?: ProofSource[];
}

/** Drafts waiting for the owner (review) and answers held back (held). One item per run, however often it is read. */
export class Inbox {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  /**
   * Adds the item for a run unless that run already has one (UNIQUE on user and run): polling the same finished run
   * twice inserts once. `created` says whether this call made it.
   */
  insertOnce(userId: string, item: NewInboxItem): { item: InboxItem; created: boolean } {
    const id = randomUUID();
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO inbox_item (id, user_id, listing_id, run_id, kind, state, title, reason, draft, receipts, assistant_name, created_at, proof_sources)
         VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, userId, item.assistantId, item.runId, item.kind, item.title, item.reason, item.draft, JSON.stringify(item.receipts), item.assistantName, this.now(), item.proofSources?.length ? JSON.stringify(item.proofSources) : null);
    const stored = this.byRun(userId, item.runId) as InboxItem;
    return { item: stored, created: Number(res.changes) === 1 };
  }

  byRun(userId: string, runId: string): InboxItem | null {
    const r = this.db.prepare('SELECT * FROM inbox_item WHERE user_id = ? AND run_id = ?').get(userId, runId) as Raw | undefined;
    return r ? toItem(r) : null;
  }

  get(userId: string, id: string): InboxItem | null {
    const r = this.db.prepare('SELECT * FROM inbox_item WHERE user_id = ? AND id = ?').get(userId, id) as Raw | undefined;
    return r ? toItem(r) : null;
  }

  list(userId: string, state: 'open' | 'all' = 'all', limit = 100): InboxItem[] {
    const rows = this.db
      .prepare(`SELECT * FROM inbox_item WHERE user_id = ? ${state === 'open' ? "AND state = 'open'" : ''} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
      .all(userId, Math.max(1, Math.min(limit, 500))) as Raw[];
    return rows.map(toItem);
  }

  countOpen(userId: string): number {
    return Number((this.db.prepare("SELECT COUNT(*) AS n FROM inbox_item WHERE user_id = ? AND state = 'open'").get(userId) as { n: number }).n);
  }

  /**
   * Moves an open item to approved or dismissed. A resolved item stays as it was (a second click changes nothing).
   * `by` is the @handle of the person approving; it is kept only for an approval.
   */
  resolve(userId: string, id: string, to: 'approved' | 'dismissed', by?: string): InboxItem | null {
    this.db.prepare("UPDATE inbox_item SET state = ?, resolved_at = ?, approved_by = ? WHERE user_id = ? AND id = ? AND state = 'open'").run(to, this.now(), to === 'approved' ? (by ?? null) : null, userId, id);
    return this.get(userId, id);
  }

  /** The signed answers saved with an item when it was created. Empty for an item that had none. */
  proofSourcesOf(userId: string, id: string): ProofSource[] {
    const r = this.db.prepare('SELECT proof_sources FROM inbox_item WHERE user_id = ? AND id = ?').get(userId, id) as { proof_sources: string | null } | undefined;
    if (!r?.proof_sources) return [];
    try {
      return JSON.parse(r.proof_sources) as ProofSource[];
    } catch {
      return [];
    }
  }

  /**
   * Approves an open item and keeps its signature with the exact proof body that was hashed and signed, in one step. Like
   * `resolve`, only an open item changes: a second approval leaves the first signature in place. `changed` is true only for the
   * call that actually moved the item, so whatever should happen once (counting it) can hang on that.
   */
  approveSigned(userId: string, id: string, by: string | undefined, body: string, signed: SignedApproval): { item: InboxItem | null; changed: boolean } {
    const res = this.db
      .prepare("UPDATE inbox_item SET state = 'approved', resolved_at = ?, approved_by = ?, proof_body = ?, signed = ? WHERE user_id = ? AND id = ? AND state = 'open'")
      .run(this.now(), by ?? null, body, JSON.stringify(signed), userId, id);
    return { item: this.get(userId, id), changed: Number(res.changes) === 1 };
  }

  /** The proof body and signed approval of an approved item, or null when it was not signed. */
  signedOf(userId: string, id: string): { body: string; signed: SignedApproval } | null {
    const r = this.db.prepare('SELECT proof_body, signed FROM inbox_item WHERE user_id = ? AND id = ?').get(userId, id) as { proof_body: string | null; signed: string | null } | undefined;
    if (!r?.proof_body || !r.signed) return null;
    try {
      return { body: r.proof_body, signed: JSON.parse(r.signed) as SignedApproval };
    } catch {
      return null;
    }
  }
}
