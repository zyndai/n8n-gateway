// C19's track record against real Postgres: the counts per hosted agent, inbound calls only, and an unhosted agent absent.
// Runs only with TEST_DATABASE_URL (migrations applied), like the other .db tests.
import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { disconnectDb, getDb } from '../src/db/client.js';
import { developerKey } from '../src/db/dashboard.js';
import { n8nAgentWallet, n8nDerivationCounter, n8nListing, n8nTask } from '../src/db/schema.js';
import { ListingStore } from '../src/services/ListingStore.js';
import { TaskStore } from '../src/services/TaskStore.js';
import { TrackRecordStore } from '../src/services/TrackRecord.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('track record on Postgres', () => {
  const DEV = `zns:dev:tr-${randomUUID()}`;
  const entityId = `zns:tr${randomUUID().replace(/-/g, '')}`;
  let store: TrackRecordStore;
  let listings: ListingStore;
  let tasks: TaskStore;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    const db = getDb();
    store = new TrackRecordStore(db);
    listings = new ListingStore(db);
    tasks = new TaskStore(db);
    await db.insert(developerKey).values({ id: randomUUID(), userId: `u_${DEV}`, developerId: DEV, publicKey: '', privateKeyEnc: '', name: 'tr' });
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(n8nTask).where(inArray(n8nTask.developerId, [DEV]));
    await db.delete(n8nAgentWallet).where(inArray(n8nAgentWallet.developerId, [DEV]));
    await db.delete(n8nListing).where(inArray(n8nListing.developerId, [DEV]));
    await db.delete(n8nDerivationCounter).where(inArray(n8nDerivationCounter.developerId, [DEV]));
    await db.delete(developerKey).where(inArray(developerKey.developerId, [DEV]));
    await disconnectDb();
  });

  it('counts inbound calls by how they ended, ignores outbound ones, and leaves out agents it does not host', async () => {
    const l = await listings.createListing(DEV, { name: 'Shield', summary: 's', category: 'general', tags: ['x'] });
    await listings.transition(l.id, 'REGISTERING');
    expect(await listings.transition(l.id, 'ACTIVE', { entityId })).toMatchObject({ entityId });
    const inbound = async (to: 'COMPLETED' | 'FAILED' | 'TIMEOUT' | 'CANCELED' | null) => {
      const t = await tasks.create({ developerId: DEV, listingId: l.id, direction: 'INBOUND', input: {} });
      if (to) await tasks.transition(t.id, ['PENDING'], to);
    };
    for (let i = 0; i < 3; i++) await inbound('COMPLETED');
    await inbound('FAILED');
    await inbound('TIMEOUT');
    await inbound('CANCELED');
    await inbound(null);
    await tasks.create({ developerId: DEV, listingId: l.id, direction: 'OUTBOUND', input: {} });

    const out = await store.forEntities([entityId, 'zns:00000000000000000000000000000000']);
    expect(Object.keys(out)).toEqual([entityId]);
    expect(out[entityId]).toMatchObject({ calls: 7, completed: 3, failed: 1, timedOut: 1 });
    expect(Date.parse(out[entityId]?.since ?? '')).toBeGreaterThan(0);
  });

  it('answers a listing that has had no calls with zeros, not nothing', async () => {
    const id2 = `zns:tr${randomUUID().replace(/-/g, '')}`;
    const l = await listings.createListing(DEV, { name: 'Quiet', summary: 's', category: 'general', tags: ['x'] });
    await listings.transition(l.id, 'REGISTERING');
    expect(await listings.transition(l.id, 'ACTIVE', { entityId: id2 })).toMatchObject({ entityId: id2 });
    expect((await store.forEntities([id2]))[id2]).toMatchObject({ calls: 0, completed: 0, failed: 0, timedOut: 0 });
  });
});
