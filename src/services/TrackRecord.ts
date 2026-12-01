// C19: what this Gateway has seen an agent do, for Studio's trust score. Counts only: no payloads, no caller ids, no
// amounts. Read-only (a SELECT over tasks and listings), so it never writes to the shared database.
//
// Only listings this Gateway hosts have a record; an agent hosted elsewhere is simply absent from the answer, and Studio
// scores it from what it has seen itself. `failed` is FAILED only and `timedOut` is TIMEOUT only (analytics.ts adds them
// together): the score treats a call that was never answered differently from one that was answered with an error.
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { n8nListing, n8nTask } from '../db/schema.js';

/** Most agents one request may ask about (Explore shows 12 cards). */
export const MAX_RECORD_ENTITIES = 24;

export interface TrackRecord {
  /** Inbound calls this Gateway received for the agent. */
  calls: number;
  completed: number;
  failed: number;
  timedOut: number;
  /** When the listing was created on this Gateway (ISO). */
  since: string;
}

export interface TrackRecordSource {
  /** The record of each given agent this Gateway hosts. An agent it does not host is not in the answer. */
  forEntities(entityIds: readonly string[]): Promise<Record<string, TrackRecord>>;
}

export class TrackRecordStore implements TrackRecordSource {
  constructor(private readonly db: Db) {}

  async forEntities(entityIds: readonly string[]): Promise<Record<string, TrackRecord>> {
    const ids = [...new Set(entityIds)].slice(0, MAX_RECORD_ENTITIES);
    if (ids.length === 0) return {};
    const rows = await this.db
      .select({
        entityId: n8nListing.entityId,
        since: n8nListing.createdAt,
        calls: sql<number>`count(${n8nTask.id})::int`,
        completed: sql<number>`(count(${n8nTask.id}) filter (where ${n8nTask.status} = 'COMPLETED'))::int`,
        failed: sql<number>`(count(${n8nTask.id}) filter (where ${n8nTask.status} = 'FAILED'))::int`,
        timedOut: sql<number>`(count(${n8nTask.id}) filter (where ${n8nTask.status} = 'TIMEOUT'))::int`,
      })
      .from(n8nListing)
      .leftJoin(n8nTask, and(eq(n8nTask.listingId, n8nListing.id), eq(n8nTask.direction, 'INBOUND')))
      .where(inArray(n8nListing.entityId, ids))
      .groupBy(n8nListing.id);
    const out: Record<string, TrackRecord> = {};
    for (const r of rows) {
      if (!r.entityId) continue;
      out[r.entityId] = { calls: r.calls, completed: r.completed, failed: r.failed, timedOut: r.timedOut, since: r.since.toISOString() };
    }
    return out;
  }
}
