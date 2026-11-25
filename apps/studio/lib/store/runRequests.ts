import type { Db } from './db';

/** A start that has been pending longer than this died with its process: the key may be used again. */
const PENDING_STALE_MS = 2 * 60_000;

export type BeginResult = { state: 'new' } | { state: 'pending' } | { state: 'existing'; runId: string; listingId: string };

/**
 * Message key -> run, so a retried send never starts a second (paid) run (docs/studio/DESIGN.md §9). A key is
 * claimed with `begin` before the run starts, so two requests with the same key cannot both start one.
 */
export class RunRequests {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  /**
   * Claims the key. `new`: this caller starts the run (and must `complete` or `abandon`). `pending`: another request
   * holds it right now. `existing`: the run already started, and this is its id.
   */
  begin(userId: string, key: string, listingId: string): BeginResult {
    const t = this.now();
    const inserted = this.db.prepare("INSERT OR IGNORE INTO run_request (user_id, idem_key, listing_id, run_id, created_at) VALUES (?, ?, ?, '', ?)").run(userId, key, listingId, t);
    if (Number(inserted.changes) === 1) return { state: 'new' };
    const row = this.db.prepare('SELECT listing_id, run_id, created_at FROM run_request WHERE user_id = ? AND idem_key = ?').get(userId, key) as { listing_id: string; run_id: string; created_at: string };
    if (row.run_id) return { state: 'existing', runId: row.run_id, listingId: row.listing_id };
    if (Date.parse(t) - Date.parse(row.created_at) > PENDING_STALE_MS) {
      // The process that held it is gone. Take it over, unless someone else did first.
      const taken = this.db.prepare("UPDATE run_request SET created_at = ?, listing_id = ? WHERE user_id = ? AND idem_key = ? AND run_id = '' AND created_at = ?").run(t, listingId, userId, key, row.created_at);
      if (Number(taken.changes) === 1) return { state: 'new' };
    }
    return { state: 'pending' };
  }

  /** The run started: the key now means this run. */
  complete(userId: string, key: string, runId: string): void {
    this.db.prepare('UPDATE run_request SET run_id = ? WHERE user_id = ? AND idem_key = ?').run(runId, userId, key);
  }

  /** The start failed (nothing was charged): the key may be used again. */
  abandon(userId: string, key: string): void {
    this.db.prepare("DELETE FROM run_request WHERE user_id = ? AND idem_key = ? AND run_id = ''").run(userId, key);
  }

  find(userId: string, key: string): { listingId: string; runId: string } | null {
    const r = this.db.prepare("SELECT listing_id, run_id FROM run_request WHERE user_id = ? AND idem_key = ? AND run_id <> ''").get(userId, key) as { listing_id: string; run_id: string } | undefined;
    return r ? { listingId: r.listing_id, runId: r.run_id } : null;
  }

  /** Records a started run in one step (tests and tools; the routes use begin and complete). The earlier pairing wins. */
  put(userId: string, key: string, listingId: string, runId: string): { listingId: string; runId: string } {
    this.db.prepare('INSERT OR IGNORE INTO run_request (user_id, idem_key, listing_id, run_id, created_at) VALUES (?, ?, ?, ?, ?)').run(userId, key, listingId, runId, this.now());
    return this.find(userId, key) as { listingId: string; runId: string };
  }

  /**
   * Marks a run as seen finished. True for the first caller only, so "run completed" is counted once however often
   * the run is read. False for a run this person did not start through Studio.
   */
  markFinished(userId: string, runId: string): boolean {
    return Number(this.db.prepare('UPDATE run_request SET finished_at = ? WHERE user_id = ? AND run_id = ? AND finished_at IS NULL').run(this.now(), userId, runId).changes) === 1;
  }

  /** Forgets keys older than `days` (a retry that late is a new message). */
  prune(days = 30): number {
    const cutoff = new Date(Date.parse(this.now()) - days * 86_400_000).toISOString();
    return Number(this.db.prepare('DELETE FROM run_request WHERE created_at < ?').run(cutoff).changes);
  }
}
