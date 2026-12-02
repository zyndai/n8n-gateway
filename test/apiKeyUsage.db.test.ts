// G4 against real Postgres: the upsert adds instead of replacing, a developer sees only their own keys, and deleting a key
// deletes its counts. Runs only with TEST_DATABASE_URL (migrations applied, developer_keys present).
import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { disconnectDb, getDb } from '../src/db/client.js';
import { developerKey } from '../src/db/dashboard.js';
import { n8nApiKey, n8nApiKeyUsage } from '../src/db/schema.js';
import { ApiKeyStore } from '../src/services/ApiKeyStore.js';
import { ApiKeyUsage, ApiKeyUsageStore } from '../src/services/ApiKeyUsage.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('API key usage on Postgres', () => {
  const A = `zns:dev:usage-a-${randomUUID()}`;
  const B = `zns:dev:usage-b-${randomUUID()}`;
  let keys: ApiKeyStore;
  let store: ApiKeyUsageStore;
  let a1: string;
  let a2: string;
  let b1: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    const db = getDb();
    keys = new ApiKeyStore(db);
    store = new ApiKeyUsageStore(db);
    for (const d of [A, B]) await db.insert(developerKey).values({ id: randomUUID(), userId: `u_${d}`, developerId: d, publicKey: '', privateKeyEnc: '', name: 'usage' });
    const mk = (developerId: string, name: string) => keys.create({ developerId, name, keyHash: randomUUID(), keyPrefix: 'zk_test_', permissions: ['search'], spendCapUsd: null, expiresAt: null });
    a1 = (await mk(A, 'a1')).id;
    a2 = (await mk(A, 'a2')).id;
    b1 = (await mk(B, 'b1')).id;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(n8nApiKey).where(inArray(n8nApiKey.developerId, [A, B]));
    await db.delete(developerKey).where(inArray(developerKey.developerId, [A, B]));
    await disconnectDb();
  });

  it('adds counts to the row of the same key and day, in one statement, for many keys', async () => {
    await store.add([
      { keyId: a1, day: '2026-12-01', requests: 5, errors: 1, rateLimited: 0 },
      { keyId: a2, day: '2026-12-01', requests: 2, errors: 0, rateLimited: 2 },
    ]);
    await store.add([{ keyId: a1, day: '2026-12-01', requests: 3, errors: 0, rateLimited: 1 }]);
    const rows = await store.forDeveloper(A, '2026-12-01');
    expect(rows.find((r) => r.keyId === a1)).toEqual({ keyId: a1, day: '2026-12-01', requests: 8, errors: 1, rateLimited: 1 });
    expect(rows.find((r) => r.keyId === a2)).toMatchObject({ requests: 2, rateLimited: 2 });
  });

  it('an empty batch writes nothing and does not fail', async () => {
    await expect(store.add([])).resolves.toBeUndefined();
  });

  it('never returns another developer\'s keys, and honours the first day', async () => {
    await store.add([
      { keyId: b1, day: '2026-12-01', requests: 99, errors: 0, rateLimited: 0 },
      { keyId: a1, day: '2026-11-01', requests: 7, errors: 0, rateLimited: 0 },
    ]);
    expect((await store.forDeveloper(A, '2026-12-01')).some((r) => r.keyId === b1)).toBe(false);
    expect((await store.forDeveloper(B, '2026-12-01')).map((r) => r.keyId)).toEqual([b1]);
    expect((await store.forDeveloper(A, '2026-12-01')).some((r) => r.day === '2026-11-01')).toBe(false);
    expect((await store.forDeveloper(A, '2026-10-01')).some((r) => r.day === '2026-11-01')).toBe(true);
  });

  it('the counter writes through to the database and reports from it', async () => {
    const usage = new ApiKeyUsage(store, { now: () => new Date('2026-12-02T10:00:00Z') });
    usage.record(a1, 200);
    usage.record(a1, 429);
    const report = await usage.report(A, 7);
    const mine = report.keys.find((k) => k.keyId === a1);
    expect(mine?.series.find((d) => d.day === '2026-12-02')).toEqual({ day: '2026-12-02', requests: 2, errors: 0, rateLimited: 1 });
  });

  it('deleting a key deletes its counts', async () => {
    const db = getDb();
    await db.delete(n8nApiKey).where(eq(n8nApiKey.id, a2));
    const left = await db.select().from(n8nApiKeyUsage).where(eq(n8nApiKeyUsage.keyId, a2));
    expect(left).toEqual([]);
  });
});
