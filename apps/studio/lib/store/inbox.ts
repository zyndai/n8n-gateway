import { randomUUID } from 'node:crypto';
import type { InboxItem, InboxKind, InboxReason, InboxState, SourceReceipt } from '../contracts';
import type { Db } from './db';

type Raw = Record<string, string | null>;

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
        `INSERT OR IGNORE INTO inbox_item (id, user_id, listing_id, run_id, kind, state, title, reason, draft, receipts, assistant_name, created_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, userId, item.assistantId, item.runId, item.kind, item.title, item.reason, item.draft, JSON.stringify(item.receipts), item.assistantName, this.now());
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

  /** Moves an open item to approved or dismissed. A resolved item stays as it was (a second click changes nothing). */
  resolve(userId: string, id: string, to: 'approved' | 'dismissed'): InboxItem | null {
    this.db.prepare("UPDATE inbox_item SET state = ?, resolved_at = ? WHERE user_id = ? AND id = ? AND state = 'open'").run(to, this.now(), userId, id);
    return this.get(userId, id);
  }
}
