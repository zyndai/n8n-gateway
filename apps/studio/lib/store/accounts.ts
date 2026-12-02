import type { AccountProfile, Experience, OnboardingStage } from '../contracts';
import type { Db } from './db';

export interface AccountRow {
  userId: string;
  experience: Experience | null;
  stage: OnboardingStage;
  displayName: string | null;
  developerId: string | null;
  handle: string | null;
  returning: boolean;
  /** The lowest trust score the person will use an assistant at. Null: no rule. */
  minTrust: number | null;
  createdAt: string;
  updatedAt: string;
}

type Raw = Record<string, string | number | null>;

const toRow = (r: Raw): AccountRow => ({
  userId: r.user_id as string,
  experience: r.experience as Experience | null,
  stage: r.stage as OnboardingStage,
  displayName: r.display_name as string | null,
  developerId: r.developer_id as string | null,
  handle: r.handle as string | null,
  returning: r.returning_user === 1,
  minTrust: r.min_trust === null || r.min_trust === undefined ? null : Number(r.min_trust),
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

export const toProfile = (a: AccountRow | null): AccountProfile =>
  a
    ? { experience: a.experience, stage: a.stage, displayName: a.displayName, handle: a.handle, returning: a.returning }
    : { experience: null, stage: 'choose', displayName: null, handle: null, returning: false };

/** The onboarding state of each signed-in person: what they chose, where they are, and the name and handle claimed. */
export class Accounts {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  get(userId: string): AccountRow | null {
    const r = this.db.prepare('SELECT * FROM account WHERE user_id = ?').get(userId) as Raw | undefined;
    return r ? toRow(r) : null;
  }

  /** The guided account behind a Gateway-authenticated Studio key. Ambiguous mappings cannot authorize a hire. */
  byDeveloper(developerId: string): AccountRow | null {
    const rows = this.db.prepare("SELECT * FROM account WHERE developer_id = ? AND experience = 'guided' AND stage = 'done' LIMIT 2").all(developerId) as Raw[];
    const [row, duplicate] = rows;
    return row && !duplicate ? toRow(row) : null;
  }

  /** The row for this person, created at stage `choose` on first sight. */
  ensure(userId: string): AccountRow {
    const t = this.now();
    this.db.prepare('INSERT OR IGNORE INTO account (user_id, stage, created_at, updated_at) VALUES (?, ?, ?, ?)').run(userId, 'choose', t, t);
    return this.get(userId) as AccountRow;
  }

  private update(userId: string, set: Partial<Record<'experience' | 'stage' | 'display_name' | 'developer_id' | 'handle' | 'returning_user' | 'min_trust', string | number | null>>): AccountRow {
    const keys = Object.keys(set);
    const sql = `UPDATE account SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE user_id = ?`;
    this.db.prepare(sql).run(...keys.map((k) => set[k as keyof typeof set] as string | number | null), this.now(), userId);
    return this.get(userId) as AccountRow;
  }

  setMinTrust(userId: string, min: number | null): AccountRow {
    return this.update(userId, { min_trust: min });
  }

  /** The person chose Developer and has no identity yet: next they give their name, like a guided person. */
  chooseDeveloper(userId: string, displayName: string | null): AccountRow {
    return this.update(userId, { experience: 'developer', stage: 'name', display_name: displayName });
  }

  /** The person chose Guided and has no identity yet: next they give their name. */
  chooseGuided(userId: string, displayName: string | null): AccountRow {
    return this.update(userId, { experience: 'guided', stage: 'name', display_name: displayName });
  }

  /** The person chose and already had an identity with a handle: it is kept, and the name step is skipped. */
  adoptExisting(userId: string, who: { displayName: string; developerId: string; handle: string }, experience: Experience = 'guided'): AccountRow {
    return this.update(userId, { experience, stage: 'claimed', display_name: who.displayName, developer_id: who.developerId, handle: who.handle, returning_user: 1 });
  }

  /** A developer account from before developers got an identity (stage "done", no handle): back to the name step. */
  reopenName(userId: string): AccountRow {
    return this.update(userId, { stage: 'name' });
  }

  /** The name was submitted and the claim is under way. */
  startClaim(userId: string, name: string): AccountRow {
    return this.update(userId, { stage: 'claiming', display_name: name });
  }

  /** The registry could not be reached: back to the name step, with the name kept. */
  failClaim(userId: string): AccountRow {
    return this.update(userId, { stage: 'name' });
  }

  /** The handle exists. The workspace (key and credential) may still be missing. */
  claimed(userId: string, who: { developerId: string; handle: string }): AccountRow {
    return this.update(userId, { stage: 'claimed', developer_id: who.developerId, handle: who.handle });
  }

  done(userId: string): AccountRow {
    return this.update(userId, { stage: 'done' });
  }

  /** Counts for `npm run metrics`. */
  funnel(): { guided: number; claimed: number } {
    const one = (sql: string) => Number((this.db.prepare(sql).get() as { n: number }).n);
    return {
      guided: one("SELECT COUNT(*) AS n FROM account WHERE experience = 'guided'"),
      claimed: one("SELECT COUNT(*) AS n FROM account WHERE experience = 'guided' AND handle IS NOT NULL"),
    };
  }
}
