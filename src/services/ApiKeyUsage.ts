// Requests per API key per UTC day, for the developer portal's Usage page. Counting is in memory (a request only bumps a
// number) and a timer writes the totals every 30 s and once more at shutdown, so a busy key costs one row write a
// half minute, not one per request. A write that fails is kept and tried again with the next batch. With several Gateway
// instances each one writes its own counts and the database adds them up (the upsert increments).
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { n8nApiKey, n8nApiKeyUsage } from '../db/schema.js';

export interface KeyUsageRow {
  keyId: string;
  /** UTC date, YYYY-MM-DD. */
  day: string;
  requests: number;
  errors: number;
  rateLimited: number;
}

export interface ApiKeyUsageStoreLike {
  /** Adds these counts to what is stored (one row per key and day). */
  add(rows: KeyUsageRow[]): Promise<void>;
  /** The days since `sinceDay` for every key of this developer. */
  forDeveloper(developerId: string, sinceDay: string): Promise<KeyUsageRow[]>;
}

export class ApiKeyUsageStore implements ApiKeyUsageStoreLike {
  constructor(private readonly db: Db) {}

  async add(rows: KeyUsageRow[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db
      .insert(n8nApiKeyUsage)
      .values(rows)
      .onConflictDoUpdate({
        target: [n8nApiKeyUsage.keyId, n8nApiKeyUsage.day],
        set: {
          requests: sql`${n8nApiKeyUsage.requests} + excluded."requests"`,
          errors: sql`${n8nApiKeyUsage.errors} + excluded."errors"`,
          rateLimited: sql`${n8nApiKeyUsage.rateLimited} + excluded."rateLimited"`,
        },
      });
  }

  async forDeveloper(developerId: string, sinceDay: string): Promise<KeyUsageRow[]> {
    return this.db
      .select({ keyId: n8nApiKeyUsage.keyId, day: n8nApiKeyUsage.day, requests: n8nApiKeyUsage.requests, errors: n8nApiKeyUsage.errors, rateLimited: n8nApiKeyUsage.rateLimited })
      .from(n8nApiKeyUsage)
      .innerJoin(n8nApiKey, eq(n8nApiKey.id, n8nApiKeyUsage.keyId))
      .where(and(eq(n8nApiKey.developerId, developerId), gte(n8nApiKeyUsage.day, sinceDay)))
      .orderBy(n8nApiKeyUsage.day);
  }
}

export interface KeyUsageSummary {
  keyId: string;
  requests: number;
  errors: number;
  rateLimited: number;
  /** One entry per day with any request, oldest first. */
  series: { day: string; requests: number; errors: number; rateLimited: number }[];
}

export interface UsageReport {
  days: number;
  /** The first UTC day counted. */
  since: string;
  keys: KeyUsageSummary[];
}

const utcDay = (d: Date): string => d.toISOString().slice(0, 10);

export class ApiKeyUsage {
  private pending = new Map<string, KeyUsageRow>();
  private timer: NodeJS.Timeout | undefined;
  private flushing: Promise<void> | undefined;

  constructor(
    private readonly store: ApiKeyUsageStoreLike,
    private readonly opts: { now?: () => Date; log?: Pick<Console, 'error'> } = {},
  ) {}

  private now = (): Date => (this.opts.now ?? (() => new Date()))();

  /** Counts one answered request. `status` is the HTTP status the key got. Never throws. */
  record(keyId: string, status: number): void {
    const day = utcDay(this.now());
    const k = `${keyId}|${day}`;
    const row = this.pending.get(k) ?? { keyId, day, requests: 0, errors: 0, rateLimited: 0 };
    row.requests += 1;
    if (status === 429) row.rateLimited += 1;
    else if (status >= 400) row.errors += 1;
    this.pending.set(k, row);
  }

  /** How many key-days wait to be written (for tests and /metrics). */
  get waiting(): number {
    return this.pending.size;
  }

  /** Writes what has been counted. A failure keeps the counts for the next try. Calls overlap safely. */
  flush(): Promise<void> {
    this.flushing = (this.flushing ?? Promise.resolve()).then(async () => {
      if (this.pending.size === 0) return;
      const batch = this.pending;
      this.pending = new Map();
      try {
        await this.store.add([...batch.values()]);
      } catch (err) {
        // Put the counts back (adding to anything counted meanwhile) so nothing is lost.
        for (const [k, row] of batch) {
          const now = this.pending.get(k);
          if (now) {
            now.requests += row.requests;
            now.errors += row.errors;
            now.rateLimited += row.rateLimited;
          } else this.pending.set(k, row);
        }
        this.opts.log?.error(`api key usage not written yet: ${(err as Error).message}`);
      }
    });
    return this.flushing;
  }

  /** Writes every 30 s from now on. */
  start(intervalMs = 30_000): void {
    this.timer ??= setInterval(() => void this.flush(), intervalMs);
    this.timer.unref();
  }

  /** Stops the timer and writes what is left. */
  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    await this.flush();
  }

  /** Per key totals and per day counts for the developer's own keys, for the last `days` UTC days (today included). */
  async report(developerId: string, days: number): Promise<UsageReport> {
    await this.flush();
    const t = this.now();
    const since = utcDay(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - (days - 1))));
    const rows = await this.store.forDeveloper(developerId, since);
    const byKey = new Map<string, KeyUsageSummary>();
    for (const r of rows) {
      const k = byKey.get(r.keyId) ?? { keyId: r.keyId, requests: 0, errors: 0, rateLimited: 0, series: [] };
      k.requests += r.requests;
      k.errors += r.errors;
      k.rateLimited += r.rateLimited;
      k.series.push({ day: r.day, requests: r.requests, errors: r.errors, rateLimited: r.rateLimited });
      byKey.set(r.keyId, k);
    }
    return { days, since, keys: [...byKey.values()].sort((a, b) => b.requests - a.requests) };
  }
}
