// What Studio itself has seen agents do (C19). Two small facts per run: that an agent was hired and whether it answered, and
// how many of the facts it showed carried a seal. Plus the problems people reported. Together with the Gateway's own counts
// (for agents it hosts) this is what the trust score is made of: nothing here is filled in, and an agent nobody has used
// has no rows.
//
// Self-dealing does not count: a person hiring their own assistant, or reporting a problem with it, is left out of the
// totals when the caller says who made the agent.
import { randomUUID } from 'node:crypto';
import type { Db } from './db';

export interface LedgerEntry {
  entityId: string;
  /** 'hired': someone's assistant hired it. 'ran': it was the assistant that answered, so only its facts count. */
  role: 'hired' | 'ran';
  userId: string;
  runId: string;
  /** Hired: it answered. Ran: always true. */
  ok: boolean;
  factsTotal?: number;
  factsSealed?: number;
}

/** What Studio has seen of one agent. */
export interface Seen {
  /** Times it was hired by someone other than its maker, and how many of those it answered. */
  hires: number;
  answered: number;
  factsTotal: number;
  factsSealed: number;
  /** The first time Studio saw it at work (ISO), or null. */
  firstSeen: string | null;
}

export class TrustLedger {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  /** Records one fact about one run. The same run read twice records once: true only for the first. */
  add(e: LedgerEntry): boolean {
    const res = this.db
      .prepare('INSERT OR IGNORE INTO trust_record (entity_id, role, user_id, run_id, ok, facts_total, facts_sealed, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(e.entityId, e.role, e.userId, e.runId, e.ok ? 1 : 0, Math.max(0, Math.trunc(e.factsTotal ?? 0)), Math.max(0, Math.trunc(e.factsSealed ?? 0)), this.now());
    return Number(res.changes) === 1;
  }

  /** What Studio has seen of this agent. `makerUserId`: that person's own hires are not counted (but their facts are). */
  seen(entityId: string, makerUserId?: string | null): Seen {
    const maker = makerUserId ?? '';
    const r = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN role = 'hired' AND user_id <> ? THEN 1 ELSE 0 END), 0) AS hires,
           COALESCE(SUM(CASE WHEN role = 'hired' AND user_id <> ? AND ok = 1 THEN 1 ELSE 0 END), 0) AS answered,
           COALESCE(SUM(facts_total), 0) AS facts_total,
           COALESCE(SUM(facts_sealed), 0) AS facts_sealed,
           MIN(at) AS first_seen
         FROM trust_record WHERE entity_id = ?`,
      )
      .get(maker, maker, entityId) as { hires: number; answered: number; facts_total: number; facts_sealed: number; first_seen: string | null };
    return { hires: Number(r.hires), answered: Number(r.answered), factsTotal: Number(r.facts_total), factsSealed: Number(r.facts_sealed), firstSeen: r.first_seen };
  }

  /** Records a problem a person reported with an answer. One per person per run per agent: true only for the first. */
  report(entityId: string, userId: string, runId: string): boolean {
    const res = this.db.prepare('INSERT OR IGNORE INTO dispute (id, entity_id, user_id, run_id, at) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), entityId, userId, runId, this.now());
    return Number(res.changes) === 1;
  }

  /** How many different people reported a problem with this agent, not counting its maker. */
  disputes(entityId: string, makerUserId?: string | null): number {
    const r = this.db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM dispute WHERE entity_id = ? AND user_id <> ?').get(entityId, makerUserId ?? '') as { n: number };
    return Number(r.n);
  }

  /** Has this person already reported this run? (So the button can show it.) */
  reported(userId: string, runId: string): boolean {
    return this.db.prepare('SELECT 1 AS x FROM dispute WHERE user_id = ? AND run_id = ? LIMIT 1').get(userId, runId) !== undefined;
  }
}
