// G4 (docs/DEVELOPER_PORTAL_PLAN.md): requests per API key per day. The counter, the middleware that feeds it (429s
// included) and the route that reports it, which only ever reports the developer's own keys.
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { ApiKeyUsage, type ApiKeyUsageStoreLike, type KeyUsageRow } from '../src/services/ApiKeyUsage.js';
import { RateLimiter } from '../src/services/RateLimiter.js';
import { TEST_SECRET, inMinutes, mintToken } from './helpers/jwt.js';
import { MemoryApiKeys } from './helpers/memoryStores.js';

/** What the database does: add counts to the row of the same key and day. */
class MemoryUsage implements ApiKeyUsageStoreLike {
  rows = new Map<string, KeyUsageRow>();
  fail = false;
  writes = 0;
  constructor(private readonly owners: () => Map<string, string>) {}
  async add(rows: KeyUsageRow[]) {
    if (this.fail) throw new Error('db down');
    this.writes++;
    for (const r of rows) {
      const k = `${r.keyId}|${r.day}`;
      const cur = this.rows.get(k);
      this.rows.set(k, cur ? { ...cur, requests: cur.requests + r.requests, errors: cur.errors + r.errors, rateLimited: cur.rateLimited + r.rateLimited } : { ...r });
    }
  }
  async forDeveloper(developerId: string, sinceDay: string) {
    const owners = this.owners();
    return [...this.rows.values()].filter((r) => owners.get(r.keyId) === developerId && r.day >= sinceDay).sort((a, b) => a.day.localeCompare(b.day));
  }
}

let clock: Date;
const now = () => clock;
beforeEach(() => void (clock = new Date('2026-12-02T10:00:00Z')));

describe('ApiKeyUsage', () => {
  const make = () => {
    const owners = new Map<string, string>();
    const store = new MemoryUsage(() => owners);
    const log: string[] = [];
    return { owners, store, log, usage: new ApiKeyUsage(store, { now, log: { error: (m: unknown) => void log.push(String(m)) } }) };
  };

  it('counts requests, errors and 429s apart, per key and day', async () => {
    const { usage, store } = make();
    for (const s of [200, 200, 404, 500, 429, 429, 201]) usage.record('k1', s);
    usage.record('k2', 200);
    await usage.flush();
    expect(store.rows.get('k1|2026-12-02')).toEqual({ keyId: 'k1', day: '2026-12-02', requests: 7, errors: 2, rateLimited: 2 });
    expect(store.rows.get('k2|2026-12-02')).toMatchObject({ requests: 1, errors: 0, rateLimited: 0 });
  });

  it('starts a new row at UTC midnight', async () => {
    const { usage, store } = make();
    usage.record('k1', 200);
    clock = new Date('2026-12-02T23:59:59Z');
    usage.record('k1', 200);
    clock = new Date('2026-12-03T00:00:01Z');
    usage.record('k1', 200);
    await usage.flush();
    expect([...store.rows.values()].map((r) => `${r.day}:${r.requests}`).sort()).toEqual(['2026-12-02:2', '2026-12-03:1']);
  });

  it('writes one batch for many requests, and nothing when nothing was counted', async () => {
    const { usage, store } = make();
    await usage.flush();
    expect(store.writes).toBe(0);
    for (let i = 0; i < 1000; i++) usage.record('k1', 200);
    await usage.flush();
    expect(store.writes).toBe(1);
    expect(store.rows.get('k1|2026-12-02')?.requests).toBe(1000);
    expect(usage.waiting).toBe(0);
  });

  it('keeps the counts when the database is down and writes them with the next batch', async () => {
    const { usage, store, log } = make();
    usage.record('k1', 200);
    usage.record('k1', 429);
    store.fail = true;
    await usage.flush();
    expect(usage.waiting).toBe(1);
    expect(log[0]).toContain('not written yet');
    usage.record('k1', 500); // counted while the write was failing
    store.fail = false;
    await usage.flush();
    expect(store.rows.get('k1|2026-12-02')).toMatchObject({ requests: 3, errors: 1, rateLimited: 1 });
  });

  it('adds to what another instance already wrote instead of replacing it', async () => {
    const { usage, store } = make();
    store.rows.set('k1|2026-12-02', { keyId: 'k1', day: '2026-12-02', requests: 10, errors: 1, rateLimited: 0 });
    usage.record('k1', 200);
    await usage.flush();
    expect(store.rows.get('k1|2026-12-02')?.requests).toBe(11);
  });

  it('overlapping flushes lose and double nothing', async () => {
    const { usage, store } = make();
    usage.record('k1', 200);
    const a = usage.flush();
    usage.record('k1', 200);
    const b = usage.flush();
    await Promise.all([a, b]);
    expect(store.rows.get('k1|2026-12-02')?.requests).toBe(2);
  });

  it('stop() writes what is left', async () => {
    const { usage, store } = make();
    usage.start(60_000);
    usage.record('k1', 200);
    await usage.stop();
    expect(store.rows.get('k1|2026-12-02')?.requests).toBe(1);
  });

  it('reports a developer\'s own keys only, per key and per day, busiest first, flushing first', async () => {
    const { usage, owners } = make();
    owners.set('mine-a', 'dev-1').set('mine-b', 'dev-1').set('theirs', 'dev-2');
    usage.record('mine-a', 200);
    usage.record('mine-b', 200);
    usage.record('mine-b', 429);
    usage.record('mine-b', 200);
    usage.record('theirs', 200);
    clock = new Date('2026-12-03T10:00:00Z');
    usage.record('mine-a', 500);
    const r = await usage.report('dev-1', 30);
    expect(r.since).toBe('2026-11-04');
    expect(r.keys.map((k) => k.keyId)).toEqual(['mine-b', 'mine-a']);
    const a = r.keys.find((k) => k.keyId === 'mine-a');
    expect(a).toMatchObject({ requests: 2, errors: 1, rateLimited: 0 });
    expect(a?.series.map((d) => d.day)).toEqual(['2026-12-02', '2026-12-03']);
    expect(r.keys.some((k) => k.keyId === 'theirs')).toBe(false);
    expect(r.keys.find((k) => k.keyId === 'mine-b')).toMatchObject({ requests: 3, rateLimited: 1 });
  });

  it('leaves out days before the range', async () => {
    const { usage, owners } = make();
    owners.set('k', 'dev-1');
    clock = new Date('2026-10-01T10:00:00Z');
    usage.record('k', 200);
    clock = new Date('2026-12-02T10:00:00Z');
    usage.record('k', 200);
    expect((await usage.report('dev-1', 7)).keys[0]?.requests).toBe(1);
    expect((await usage.report('dev-1', 90)).keys[0]?.requests).toBe(2);
  });
});

describe('through the HTTP routes', () => {
  const KEY = 'zk_live_usage_key_0001';
  const OTHER = 'zk_live_usage_key_0002';
  let keys: MemoryApiKeys;
  let usage: ApiKeyUsage;
  let store: MemoryUsage;
  let app: ReturnType<typeof createApp>;
  let mine: string;
  let theirs: string;
  const owners = new Map<string, string>();
  const bearer = (dev: string) => ({ Authorization: `Bearer ${mintToken({ sub: dev, exp: inMinutes(5) })}` });

  beforeEach(() => {
    keys = new MemoryApiKeys();
    mine = keys.add(KEY, { developerId: 'zns:dev:alice', name: 'mine' }).id;
    theirs = keys.add(OTHER, { developerId: 'zns:dev:bob', name: 'theirs' }).id;
    owners.clear();
    owners.set(mine, 'zns:dev:alice').set(theirs, 'zns:dev:bob');
    store = new MemoryUsage(() => owners);
    usage = new ApiKeyUsage(store, { now });
    app = createApp({
      config: { sessionJwtSecret: TEST_SECRET },
      rateLimiter: new RateLimiter({ perMinute: 1, burst: 2 }),
      n8n: { apiKeys: () => keys, usage: () => usage },
      dashboard: { apiKeyUsage: () => usage },
    });
  });
  afterEach(() => void usage.stop());

  it('counts the answers a key gets, including the ones turned away by the rate limit', async () => {
    // burst 2: the third request is limited.
    await request(app).get('/n8n/v1/listings').set('X-Zynd-Api-Key', KEY);
    await request(app).get('/n8n/v1/nope').set('X-Zynd-Api-Key', KEY);
    const limited = await request(app).get('/n8n/v1/listings').set('X-Zynd-Api-Key', KEY);
    expect(limited.status).toBe(429);
    const out = await request(app).get('/internal/v1/api-keys/usage').set(bearer('zns:dev:alice'));
    expect(out.status).toBe(200);
    expect(out.body.keys).toHaveLength(1);
    expect(out.body.keys[0]).toMatchObject({ keyId: mine, requests: 3, rateLimited: 1 });
    expect(out.body.keys[0].errors).toBeGreaterThanOrEqual(1);
  });

  it('does not count a request with an unknown or revoked key (it is nobody\'s)', async () => {
    await request(app).get('/n8n/v1/listings').set('X-Zynd-Api-Key', 'zk_live_not_a_key_0000');
    expect(usage.waiting).toBe(0);
  });

  it('one developer never sees another\'s keys', async () => {
    await request(app).get('/n8n/v1/listings').set('X-Zynd-Api-Key', OTHER);
    const alice = await request(app).get('/internal/v1/api-keys/usage').set(bearer('zns:dev:alice'));
    expect(alice.body.keys).toEqual([]);
    const bob = await request(app).get('/internal/v1/api-keys/usage').set(bearer('zns:dev:bob'));
    expect(bob.body.keys.map((k: { keyId: string }) => k.keyId)).toEqual([theirs]);
  });

  it('needs a session, and checks ?days', async () => {
    expect((await request(app).get('/internal/v1/api-keys/usage')).status).toBe(401);
    for (const days of ['0', '91', 'x']) expect((await request(app).get(`/internal/v1/api-keys/usage?days=${days}`).set(bearer('zns:dev:alice'))).status).toBe(400);
    expect((await request(app).get('/internal/v1/api-keys/usage?days=90').set(bearer('zns:dev:alice'))).body.days).toBe(90);
  });

  it('a Gateway that cannot count still serves requests and says so on the usage route', async () => {
    const noCount = createApp({ config: { sessionJwtSecret: TEST_SECRET }, n8n: { apiKeys: () => keys } });
    expect((await request(noCount).get('/n8n/v1/nope').set('X-Zynd-Api-Key', KEY)).status).toBe(404);
    expect((await request(noCount).get('/internal/v1/api-keys/usage').set(bearer('zns:dev:alice'))).status).toBeGreaterThanOrEqual(500);
  });
});
