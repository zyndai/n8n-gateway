import type { Db } from './db';

export type MandateState = 'active' | 'paused' | 'revoked';
export const NOTEBOOK_PAGES = ['about', 'rules', 'decisions', 'suppliers'] as const;
export type NotebookPage = (typeof NOTEBOOK_PAGES)[number];

export interface Mandate {
  userId: string;
  /** The person's own assistant. */
  listingId: string;
  /** Whom it hires: the network ID of the assistant it passes requests on to. */
  targetEntity: string;
  dailyCapMicros: number;
  /** Notebook pages the assistant may read. */
  pages: NotebookPage[];
  state: MandateState;
  signedAt: string;
  updatedAt: string;
}

type Raw = Record<string, string | number>;
const toMandate = (r: Raw): Mandate => ({
  userId: r.user_id as string,
  listingId: r.listing_id as string,
  targetEntity: r.target_entity as string,
  dailyCapMicros: Number(r.daily_cap_micros),
  pages: (JSON.parse(r.pages as string) as string[]).filter((p): p is NotebookPage => (NOTEBOOK_PAGES as readonly string[]).includes(p)),
  state: r.state as MandateState,
  signedAt: r.signed_at as string,
  updatedAt: r.updated_at as string,
});

/** What each assistant may do for its person: how much a day it may spend, whom it hires, and which notes it may read. */
export class Mandates {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  get(userId: string, listingId: string): Mandate | null {
    const r = this.db.prepare('SELECT * FROM mandate WHERE user_id = ? AND listing_id = ?').get(userId, listingId) as Raw | undefined;
    return r ? toMandate(r) : null;
  }

  /** Signs (or signs again) the mandate: it becomes active, with the cap and pages given. */
  sign(userId: string, input: { listingId: string; targetEntity: string; dailyCapMicros: number; pages: readonly NotebookPage[] }): Mandate {
    const t = this.now();
    this.db
      .prepare(
        `INSERT INTO mandate (user_id, listing_id, target_entity, daily_cap_micros, pages, state, signed_at, updated_at) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)
         ON CONFLICT (user_id, listing_id) DO UPDATE SET target_entity = excluded.target_entity, daily_cap_micros = excluded.daily_cap_micros, pages = excluded.pages, state = 'active', signed_at = excluded.signed_at, updated_at = excluded.updated_at`,
      )
      .run(userId, input.listingId, input.targetEntity, Math.max(0, Math.round(input.dailyCapMicros)), JSON.stringify([...new Set(input.pages)]), t, t);
    return this.get(userId, input.listingId) as Mandate;
  }

  /** Pause or resume. A revoked mandate stays revoked: it has to be signed again. */
  setState(userId: string, listingId: string, state: 'active' | 'paused'): Mandate | null {
    this.db.prepare("UPDATE mandate SET state = ?, updated_at = ? WHERE user_id = ? AND listing_id = ? AND state <> 'revoked'").run(state, this.now(), userId, listingId);
    return this.get(userId, listingId);
  }

  /** Revoke: nothing it was allowed to read or spend is allowed any more. */
  revoke(userId: string, listingId: string): Mandate | null {
    this.db.prepare("UPDATE mandate SET state = 'revoked', updated_at = ? WHERE user_id = ? AND listing_id = ?").run(this.now(), userId, listingId);
    return this.get(userId, listingId);
  }

  /** The cap and pages can be changed while the mandate is not revoked. */
  update(userId: string, listingId: string, patch: { dailyCapMicros?: number; pages?: readonly NotebookPage[] }): Mandate | null {
    const m = this.get(userId, listingId);
    if (!m || m.state === 'revoked') return m;
    this.db
      .prepare('UPDATE mandate SET daily_cap_micros = ?, pages = ?, updated_at = ? WHERE user_id = ? AND listing_id = ?')
      .run(patch.dailyCapMicros !== undefined ? Math.max(0, Math.round(patch.dailyCapMicros)) : m.dailyCapMicros, JSON.stringify(patch.pages ? [...new Set(patch.pages)] : m.pages), this.now(), userId, listingId);
    return this.get(userId, listingId);
  }
}
