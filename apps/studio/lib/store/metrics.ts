// The guided funnel with its denominators (docs/studio/DESIGN.md §11, PRD §8). Counts people, from Studio's own store:
// samples never write there, so they are never in these numbers. No names, no prompts: ids only, and only counts leave.
import type { Db } from './db';

export interface Funnel {
  /** Everyone who chose Guided setup. */
  guided: number;
  claimed: number;
  /** Claimed a username, and have an assistant that finished building. */
  built: number;
  /** Ran an assistant at least once. */
  ranOnce: number;
  /** Their first run came within a day of claiming their username (the activation measure). */
  firstRunWithinDay: number;
  /** Ran assistants at least twice. */
  repeat: number;
  guardrails: {
    /** Claims that failed (the registry could not be reached, or the workspace was not ready). */
    claimFailures: number;
    /** People who somehow have more than one claim recorded: the target is zero. */
    duplicateClaims: number;
    reviewsCreated: number;
    reviewsResolved: number;
  };
}

const n = (db: Db, sql: string, ...args: (string | number)[]): number => Number((db.prepare(sql).get(...args) as { n: number }).n);

export function computeFunnel(db: Db): Funnel {
  const guided = n(db, "SELECT COUNT(*) AS n FROM account WHERE experience = 'guided'");
  const claimed = n(db, "SELECT COUNT(*) AS n FROM account WHERE experience = 'guided' AND handle IS NOT NULL");
  const people = (type: string, min = 1) =>
    n(db, `SELECT COUNT(*) AS n FROM (SELECT a.user_id FROM account a JOIN activity e ON e.user_id = a.user_id WHERE a.experience = 'guided' AND e.type = ? GROUP BY a.user_id HAVING COUNT(*) >= ?)`, type, min);

  // First run within a day of the claim: compare the earliest first_run with the earliest claim_succeeded (or, for an
  // account that already had a username, the account's own creation).
  const within = db
    .prepare(
      `SELECT COUNT(*) AS n FROM account a
       JOIN (SELECT user_id, MIN(at) AS at FROM activity WHERE type = 'first_run' GROUP BY user_id) r ON r.user_id = a.user_id
       LEFT JOIN (SELECT user_id, MIN(at) AS at FROM activity WHERE type = 'claim_succeeded' GROUP BY user_id) c ON c.user_id = a.user_id
       WHERE a.experience = 'guided' AND (julianday(r.at) - julianday(COALESCE(c.at, a.created_at))) <= 1.0`,
    )
    .get() as { n: number };

  return {
    guided,
    claimed,
    built: people('build_completed'),
    ranOnce: people('run_completed'),
    firstRunWithinDay: Number(within.n),
    repeat: people('run_completed', 2),
    guardrails: {
      claimFailures: n(db, "SELECT COUNT(*) AS n FROM activity WHERE type = 'claim_failed'"),
      duplicateClaims: n(db, "SELECT COUNT(*) AS n FROM (SELECT user_id FROM activity WHERE type = 'claim_succeeded' GROUP BY user_id HAVING COUNT(*) > 1)"),
      reviewsCreated: n(db, "SELECT COUNT(*) AS n FROM activity WHERE type = 'review_created'"),
      reviewsResolved: n(db, "SELECT COUNT(*) AS n FROM activity WHERE type IN ('review_approved', 'review_dismissed')"),
    },
  };
}

const pct = (part: number, whole: number): string => (whole === 0 ? 'n/a' : `${Math.round((part / whole) * 100)}%`);

/** The funnel as text, every step with its denominator. */
export function formatFunnel(f: Funnel): string {
  const row = (label: string, part: number, whole: number) => `${label.padEnd(34)} ${String(part).padStart(4)} of ${String(whole).padEnd(4)} ${pct(part, whole)}`;
  return [
    'Guided funnel (real runs only; samples are never counted)',
    row('chose Guided setup', f.guided, f.guided),
    row('claimed a username', f.claimed, f.guided),
    row('built an assistant', f.built, f.claimed),
    row('ran an assistant', f.ranOnce, f.claimed),
    row('first run within a day of claiming', f.firstRunWithinDay, f.claimed),
    row('ran an assistant twice or more', f.repeat, f.ranOnce),
    '',
    'Guardrails (target: duplicates zero)',
    `claim failures                     ${f.guardrails.claimFailures}`,
    `duplicate claims                   ${f.guardrails.duplicateClaims}`,
    `reviews created / handled          ${f.guardrails.reviewsCreated} / ${f.guardrails.reviewsResolved}`,
    '',
    'Duplicate charges, cross-account exposure and false "Verified" states are guarded by tests, not counted here.',
    'Baseline first: measure time to the first result and where people pause before setting an activation target.',
  ].join('\n');
}
