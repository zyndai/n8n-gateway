import type { ActivityEvent, ActivityType } from '../contracts';
import type { Db } from './db';

type Props = Record<string, string | number | boolean>;

/**
 * Our own events (docs/studio/DESIGN.md §11). `props` hold ids, statuses and amounts only: never names, prompts or
 * traveller data. Each write also logs one JSON line, so a log search can answer the same questions.
 */
export class ActivityLog {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
    private readonly log: Pick<Console, 'info'> = console,
  ) {}

  add(userId: string, type: ActivityType, listingId?: string | null, props: Props = {}): void {
    const at = this.now();
    this.db.prepare('INSERT INTO activity (user_id, type, listing_id, at, props) VALUES (?, ?, ?, ?, ?)').run(userId, type, listingId ?? null, at, JSON.stringify(props));
    // No user id and no props here: the log line is for counting, the table is for the person's own history.
    this.log.info(JSON.stringify({ event: 'studio.activity', type, at }));
  }

  recent(userId: string, limit = 20): (ActivityEvent & { id: number })[] {
    const rows = this.db.prepare('SELECT id, type, listing_id, at, props FROM activity WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT ?').all(userId, Math.max(1, Math.min(limit, 200))) as {
      id: number;
      type: string;
      listing_id: string | null;
      at: string;
      props: string;
    }[];
    return rows.map((r) => ({ id: r.id, type: r.type as ActivityType, ...(r.listing_id ? { assistantId: r.listing_id } : {}), at: r.at, props: JSON.parse(r.props) as Props }));
  }

  /** Has this person already had a first successful run? */
  has(userId: string, type: ActivityType): boolean {
    return this.db.prepare('SELECT 1 AS x FROM activity WHERE user_id = ? AND type = ? LIMIT 1').get(userId, type) !== undefined;
  }

  count(userId: string, type: ActivityType): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM activity WHERE user_id = ? AND type = ?').get(userId, type) as { n: number }).n);
  }

  /** How many times Studio has seen this network ID hired, by anyone's assistant. */
  hiresOf(entityId: string): number {
    return Number((this.db.prepare("SELECT COUNT(*) AS n FROM activity WHERE type = 'assistant_hired' AND json_extract(props, '$.hiredId') = ?").get(entityId) as { n: number }).n);
  }

  /** Whom this assistant has hired, most often first: network ID and how many times (Studio's own record). */
  helpersOf(listingId: string, limit = 8): { entityId: string; hires: number }[] {
    const rows = this.db
      .prepare("SELECT json_extract(props, '$.hiredId') AS hired, COUNT(*) AS n FROM activity WHERE type = 'assistant_hired' AND listing_id = ? GROUP BY hired ORDER BY n DESC, hired LIMIT ?")
      .all(listingId, Math.max(1, Math.min(limit, 50))) as { hired: string; n: number }[];
    return rows.map((r) => ({ entityId: r.hired, hires: Number(r.n) }));
  }
}
