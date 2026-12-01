import type { AssistantPurpose } from '../contracts';
import type { Db } from './db';

type Raw = { reads: string | null; rule: string | null; asks_before: string | null; listing_id?: string };

const toPurpose = (r: Raw): AssistantPurpose => ({ reads: r.reads, rule: r.rule, asksBefore: r.asks_before });

/** What the builder told the owner about each assistant: what it reads, its rule, and what it asks before doing. */
export class Assistants {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  /** Saves the parts that are given; the others keep what they had. `asksBefore: null` means "no approval step". */
  save(userId: string, listingId: string, part: Partial<AssistantPurpose>): AssistantPurpose {
    const had = this.get(listingId);
    const next: AssistantPurpose = {
      reads: part.reads !== undefined ? part.reads : (had?.reads ?? null),
      rule: part.rule !== undefined ? part.rule : (had?.rule ?? null),
      asksBefore: part.asksBefore !== undefined ? part.asksBefore : (had?.asksBefore ?? null),
    };
    this.db
      .prepare(
        `INSERT INTO assistant (listing_id, user_id, reads, rule, asks_before, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (listing_id) DO UPDATE SET reads = excluded.reads, rule = excluded.rule, asks_before = excluded.asks_before, updated_at = excluded.updated_at
         WHERE assistant.user_id = excluded.user_id`,
      )
      .run(listingId, userId, next.reads, next.rule, next.asksBefore, this.now());
    return next;
  }

  get(listingId: string): AssistantPurpose | null {
    const r = this.db.prepare('SELECT reads, rule, asks_before FROM assistant WHERE listing_id = ?').get(listingId) as Raw | undefined;
    return r ? toPurpose(r) : null;
  }

  /** The purpose of an assistant, only if it belongs to this person. */
  getFor(userId: string, listingId: string): AssistantPurpose | null {
    const r = this.db.prepare('SELECT reads, rule, asks_before FROM assistant WHERE listing_id = ? AND user_id = ?').get(listingId, userId) as Raw | undefined;
    return r ? toPurpose(r) : null;
  }

  listFor(userId: string): Record<string, AssistantPurpose> {
    const rows = this.db.prepare('SELECT listing_id, reads, rule, asks_before FROM assistant WHERE user_id = ?').all(userId) as Raw[];
    return Object.fromEntries(rows.map((r) => [r.listing_id as string, toPurpose(r)]));
  }

  /** Remembers the network ID an assistant was published under. Only the owner's own row is changed. */
  setEntity(userId: string, listingId: string, entityId: string): void {
    this.db
      .prepare(
        `INSERT INTO assistant (listing_id, user_id, entity_id, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (listing_id) DO UPDATE SET entity_id = excluded.entity_id WHERE assistant.user_id = excluded.user_id AND IFNULL(assistant.entity_id, '') <> excluded.entity_id`,
      )
      .run(listingId, userId, entityId, this.now());
  }

  /** The network ID this assistant was published under, if it has been. */
  entityOf(listingId: string): string | null {
    const r = this.db.prepare('SELECT entity_id FROM assistant WHERE listing_id = ?').get(listingId) as { entity_id: string | null } | undefined;
    return r?.entity_id ?? null;
  }

  /** Who made the Studio assistant with this network ID, if Studio knows. */
  byEntity(entityId: string): { userId: string; listingId: string } | null {
    const r = this.db.prepare('SELECT user_id, listing_id FROM assistant WHERE entity_id = ?').get(entityId) as { user_id: string; listing_id: string } | undefined;
    return r ? { userId: r.user_id, listingId: r.listing_id } : null;
  }

  /** The makers of many network IDs at once. */
  byEntities(entityIds: readonly string[]): Map<string, { userId: string; listingId: string }> {
    const out = new Map<string, { userId: string; listingId: string }>();
    for (const id of entityIds) {
      const hit = this.byEntity(id);
      if (hit) out.set(id, hit);
    }
    return out;
  }

  remove(userId: string, listingId: string): void {
    this.db.prepare('DELETE FROM assistant WHERE listing_id = ? AND user_id = ?').run(listingId, userId);
  }
}
