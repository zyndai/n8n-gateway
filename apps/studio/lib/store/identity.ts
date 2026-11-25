import type { IdentityOverview, IdentityResult } from '../contracts';
import type { Db } from './db';

/** The last identity check of each subject (the owner, and each assistant). Only the last result is kept. */
export class IdentityChecks {
  constructor(private readonly db: Db) {}

  save(userId: string, result: IdentityResult): void {
    this.db
      .prepare(
        `INSERT INTO identity_check (user_id, subject_type, subject_id, status, reason, checks, result, checked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, subject_type, subject_id) DO UPDATE SET
           status = excluded.status, reason = excluded.reason, checks = excluded.checks, result = excluded.result, checked_at = excluded.checked_at`,
      )
      .run(userId, result.subject.type, result.subject.id, result.status, result.reason ?? null, JSON.stringify(result.checks), JSON.stringify(result), result.checkedAt);
  }

  last(userId: string, type: 'owner' | 'agent', subjectId: string): IdentityResult | null {
    const r = this.db.prepare('SELECT result FROM identity_check WHERE user_id = ? AND subject_type = ? AND subject_id = ?').get(userId, type, subjectId) as { result: string } | undefined;
    return r ? (JSON.parse(r.result) as IdentityResult) : null;
  }

  overview(userId: string): IdentityOverview {
    const rows = this.db.prepare('SELECT subject_type, subject_id, result FROM identity_check WHERE user_id = ?').all(userId) as { subject_type: string; subject_id: string; result: string }[];
    const out: IdentityOverview = { owner: null, agents: {} };
    for (const r of rows) {
      const result = JSON.parse(r.result) as IdentityResult;
      if (r.subject_type === 'owner') out.owner = result;
      else out.agents[r.subject_id] = result;
    }
    return out;
  }

  forget(userId: string, subjectId: string): void {
    this.db.prepare('DELETE FROM identity_check WHERE user_id = ? AND subject_id = ?').run(userId, subjectId);
  }
}
