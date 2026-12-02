// Studio's own SQLite store (docs/studio/DESIGN.md §3): migrations, accounts, and the idempotent writes.
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import type { SourceReceipt } from '../lib/contracts';
import { openDb, SCHEMA_VERSION } from '../lib/store/db';
import { MIGRATIONS } from '../lib/store/migrations';
import { createStore, toProfile, type Store } from '../lib/store';
import { agentVerified, ownerVerified } from './fixtures/contracts/identity';
import { receiptCurrent } from './fixtures/contracts/receipts';

let store: Store;
let clock = Date.parse('2026-11-26T10:00:00Z');
const tick = () => new Date((clock += 1000)).toISOString();
const fresh = () => (store = createStore(':memory:', { now: tick, log: { info: () => {} } }));
afterEach(() => store?.close());

function atVersion(file: string, version: number): DatabaseSync {
  const db = new DatabaseSync(file);
  for (const migration of MIGRATIONS.slice(0, version)) db.exec(migration);
  db.exec(`PRAGMA user_version = ${version}`);
  return db;
}

describe('database', () => {
  it('applies the schema, versions it and is safe to open again', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'studio-db-'));
    try {
      const file = path.join(dir, 'nested', 'studio.db');
      const a = openDb(file);
      expect((a.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(SCHEMA_VERSION);
      expect((a.prepare('PRAGMA journal_mode').get() as { journal_mode: string }).journal_mode).toBe('wal');
      a.prepare('INSERT INTO account (user_id, stage, created_at, updated_at) VALUES (?, ?, ?, ?)').run('u', 'choose', 'x', 'x');
      a.close();
      // Opened again: nothing is re-created and the data is still there.
      const b = openDb(file);
      expect((b.prepare('SELECT COUNT(*) AS n FROM account').get() as { n: number }).n).toBe(1);
      b.close();
      // Readable by this user only (no group or other bits).
      expect(statSync(file).mode & 0o077).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a database written by a newer build instead of guessing', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'studio-db-'));
    try {
      const file = path.join(dir, 'studio.db');
      const a = openDb(file);
      a.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
      a.close();
      expect(() => openDb(file)).toThrow(/newer version/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('enforces the allowed stages, experiences and states', () => {
    fresh();
    expect(() => store.db.prepare("INSERT INTO account (user_id, stage, created_at, updated_at) VALUES ('u', 'nonsense', 'x', 'x')").run()).toThrow();
    expect(() => store.db.prepare("INSERT INTO account (user_id, experience, created_at, updated_at) VALUES ('u', 'wizard', 'x', 'x')").run()).toThrow();
  });
});

describe('accounts', () => {
  it('starts a person at "choose" once, however often it is asked', () => {
    fresh();
    expect(store.accounts.get('u1')).toBeNull();
    const a = store.accounts.ensure('u1');
    expect(a).toMatchObject({ stage: 'choose', experience: null, handle: null, returning: false });
    expect(store.accounts.ensure('u1').createdAt).toBe(a.createdAt);
    expect(toProfile(null)).toEqual({ experience: null, stage: 'choose', displayName: null, handle: null, returning: false });
  });

  it('walks guided: name -> claiming -> claimed -> done, keeping the name and the handle', () => {
    fresh();
    store.accounts.ensure('u1');
    expect(store.accounts.chooseGuided('u1', 'Maya (from Google)')).toMatchObject({ experience: 'guided', stage: 'name', displayName: 'Maya (from Google)' });
    expect(store.accounts.startClaim('u1', 'Maya Rao')).toMatchObject({ stage: 'claiming', displayName: 'Maya Rao' });
    // A registry outage: back to the name step, the typed name kept.
    expect(store.accounts.failClaim('u1')).toMatchObject({ stage: 'name', displayName: 'Maya Rao', handle: null });
    store.accounts.startClaim('u1', 'Maya Rao');
    expect(store.accounts.claimed('u1', { developerId: 'zns:dev:a', handle: 'maya-rao-x7k2' })).toMatchObject({ stage: 'claimed', handle: 'maya-rao-x7k2', developerId: 'zns:dev:a' });
    expect(store.accounts.done('u1')).toMatchObject({ stage: 'done', handle: 'maya-rao-x7k2' });
    expect(toProfile(store.accounts.get('u1'))).toEqual({ experience: 'guided', stage: 'done', displayName: 'Maya Rao', handle: 'maya-rao-x7k2', returning: false });
  });

  it('Developer goes to the name step like Guided, and a legacy developer account can be reopened there', () => {
    fresh();
    store.accounts.ensure('u2');
    expect(store.accounts.chooseDeveloper('u2', 'Dev Two')).toMatchObject({ experience: 'developer', stage: 'name', displayName: 'Dev Two', developerId: null, handle: null });
    store.accounts.claimed('u2', { developerId: 'zns:dev:u2', handle: 'dev-two' });
    store.accounts.done('u2');
    expect(store.accounts.reopenName('u2')).toMatchObject({ experience: 'developer', stage: 'name' });
  });

  it('adopts an existing identity for a developer too', () => {
    fresh();
    store.accounts.ensure('u4');
    expect(store.accounts.adoptExisting('u4', { displayName: 'Dash', developerId: 'zns:dev:d', handle: 'dash' }, 'developer')).toMatchObject({ experience: 'developer', stage: 'claimed', handle: 'dash' });
  });

  it('adopts an existing identity as "returning" and keeps its handle', () => {
    fresh();
    store.accounts.ensure('u3');
    expect(store.accounts.adoptExisting('u3', { displayName: 'Dash Dev', developerId: 'zns:dev:d', handle: 'dash-dev' })).toMatchObject({ experience: 'guided', stage: 'claimed', handle: 'dash-dev', returning: true });
  });

  it('counts the funnel', () => {
    fresh();
    for (const u of ['a', 'b', 'c']) store.accounts.ensure(u);
    store.accounts.chooseGuided('a', null);
    store.accounts.chooseGuided('b', null);
    store.accounts.claimed('b', { developerId: 'd', handle: 'h' });
    store.accounts.chooseDeveloper('c', null);
    expect(store.accounts.funnel()).toEqual({ guided: 2, claimed: 1 });
  });
});

describe('identity checks', () => {
  it('keeps the last result of each subject, apart per person', () => {
    fresh();
    store.identity.save('u1', ownerVerified);
    store.identity.save('u1', { ...agentVerified, status: 'failed', reason: 'not_published' });
    store.identity.save('u2', { ...ownerVerified, status: 'unavailable', reason: 'registry_unavailable' });
    const o = store.identity.overview('u1');
    expect(o.owner?.status).toBe('verified');
    expect(Object.values(o.agents)[0]).toMatchObject({ status: 'failed', reason: 'not_published' });
    expect(store.identity.overview('u2').owner?.status).toBe('unavailable');
    // A new result replaces the old one.
    store.identity.save('u1', { ...ownerVerified, status: 'failed', reason: 'handle_mismatch' });
    expect(store.identity.last('u1', 'owner', ownerVerified.subject.id)).toMatchObject({ status: 'failed' });
    expect(store.identity.overview('nobody')).toEqual({ owner: null, agents: {} });
  });
});

describe('assistants', () => {
  it('saves parts separately and does not let another person overwrite them', () => {
    fresh();
    store.assistants.save('u1', 'l1', { reads: 'Flight status from AirnodeHub', rule: 'Flag a delay over 30 minutes' });
    store.assistants.save('u1', 'l1', { asksBefore: 'Sending an update to a client' });
    expect(store.assistants.get('l1')).toEqual({ reads: 'Flight status from AirnodeHub', rule: 'Flag a delay over 30 minutes', asksBefore: 'Sending an update to a client' });
    // `null` clears the approval step; leaving a part out keeps it.
    store.assistants.save('u1', 'l1', { asksBefore: null });
    expect(store.assistants.get('l1')).toMatchObject({ rule: 'Flag a delay over 30 minutes', asksBefore: null });
    store.assistants.save('intruder', 'l1', { rule: 'mine now' });
    expect(store.assistants.get('l1')?.rule).toBe('Flag a delay over 30 minutes');
    expect(store.assistants.getFor('intruder', 'l1')).toBeNull();
    expect(Object.keys(store.assistants.listFor('u1'))).toEqual(['l1']);
  });
});

describe('inbox', () => {
  const item = (runId: string, over: Partial<Parameters<Store['inbox']['insertOnce']>[1]> = {}) => ({
    assistantId: 'l1', assistantName: 'Flight Watch', runId, kind: 'review' as const, title: 'BA 117 on 7 Jul', reason: 'asks_before' as const,
    draft: 'Hello, your flight is delayed.', receipts: [receiptCurrent] as SourceReceipt[], ...over,
  });

  it('adds one item per run however often the same run is read', () => {
    fresh();
    const a = store.inbox.insertOnce('u1', item('run-1'));
    const b = store.inbox.insertOnce('u1', item('run-1'));
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(b.item.id).toBe(a.item.id);
    expect(store.inbox.list('u1')).toHaveLength(1);
    expect(a.item).toMatchObject({ kind: 'review', state: 'open', assistantName: 'Flight Watch', receipts: [receiptCurrent], resolvedAt: null });
  });

  it('scopes everything to the person', () => {
    fresh();
    const mine = store.inbox.insertOnce('u1', item('run-1')).item;
    expect(store.inbox.get('u2', mine.id)).toBeNull();
    expect(store.inbox.resolve('u2', mine.id, 'approved')).toBeNull();
    expect(store.inbox.get('u1', mine.id)?.state).toBe('open');
    expect(store.inbox.list('u2')).toEqual([]);
    // The same run id for another person is their own item.
    expect(store.inbox.insertOnce('u2', item('run-1')).created).toBe(true);
  });

  it('approves or dismisses once; a second action changes nothing', () => {
    fresh();
    const a = store.inbox.insertOnce('u1', item('r1')).item;
    const approved = store.inbox.resolve('u1', a.id, 'approved');
    expect(approved).toMatchObject({ state: 'approved' });
    expect(approved?.resolvedAt).not.toBeNull();
    expect(store.inbox.resolve('u1', a.id, 'dismissed')?.state).toBe('approved');
    expect(store.inbox.countOpen('u1')).toBe(0);
  });

  it('lists open or all, newest first, and counts open items', () => {
    fresh();
    const a = store.inbox.insertOnce('u1', item('r1')).item;
    store.inbox.insertOnce('u1', item('r2', { kind: 'held', reason: 'stale_source' }));
    store.inbox.insertOnce('u1', item('r3'));
    store.inbox.resolve('u1', a.id, 'dismissed');
    expect(store.inbox.list('u1', 'all').map((i) => i.runId)).toEqual(['r3', 'r2', 'r1']);
    expect(store.inbox.list('u1', 'open').map((i) => i.runId)).toEqual(['r3', 'r2']);
    expect(store.inbox.countOpen('u1')).toBe(2);
  });
});

describe('activity', () => {
  it('records events for a person, newest first, and logs a line without names or ids of people', () => {
    const lines: string[] = [];
    store = createStore(':memory:', { now: tick, log: { info: (m: unknown) => void lines.push(String(m)) } });
    store.activity.add('u1', 'experience_selected', null, { experience: 'guided' });
    store.activity.add('u1', 'run_completed', 'l1', { costUsd: '0.05' });
    store.activity.add('u2', 'run_completed', 'l9');
    expect(store.activity.recent('u1').map((e) => e.type)).toEqual(['run_completed', 'experience_selected']);
    expect(store.activity.recent('u1')[0]).toMatchObject({ assistantId: 'l1', props: { costUsd: '0.05' } });
    expect(store.activity.has('u1', 'first_run')).toBe(false);
    expect(store.activity.count('u1', 'run_completed')).toBe(1);
    expect(lines).toHaveLength(3);
    for (const l of lines) {
      expect(JSON.parse(l)).toEqual({ event: 'studio.activity', type: expect.any(String), at: expect.any(String) });
      expect(l).not.toContain('u1');
    }
  });
});

describe('run requests (charge safety)', () => {
  it('returns the first run for a key and ignores a later one', () => {
    fresh();
    expect(store.runRequests.find('u1', 'k1')).toBeNull();
    expect(store.runRequests.put('u1', 'k1', 'l1', 'run-A')).toEqual({ listingId: 'l1', runId: 'run-A' });
    expect(store.runRequests.put('u1', 'k1', 'l1', 'run-B')).toEqual({ listingId: 'l1', runId: 'run-A' });
    expect(store.runRequests.find('u2', 'k1')).toBeNull();
  });

  it('forgets keys older than 30 days only', () => {
    fresh();
    store.runRequests.put('u1', 'old', 'l1', 'r1');
    clock += 31 * 86_400_000;
    store.runRequests.put('u1', 'new', 'l1', 'r2');
    expect(store.runRequests.prune(30)).toBe(1);
    expect(store.runRequests.find('u1', 'old')).toBeNull();
    expect(store.runRequests.find('u1', 'new')).not.toBeNull();
  });
});

describe('run requests: begin / complete / abandon (a retried send never starts a second run)', () => {
  it('the first begin owns the key; a second sees it pending, then the run once it completes', () => {
    fresh();
    expect(store.runRequests.begin('u1', 'k', 'l1')).toEqual({ state: 'new' });
    expect(store.runRequests.begin('u1', 'k', 'l1')).toEqual({ state: 'pending' });
    store.runRequests.complete('u1', 'k', 'run-1');
    expect(store.runRequests.begin('u1', 'k', 'l1')).toEqual({ state: 'existing', runId: 'run-1', listingId: 'l1' });
  });

  it('abandoning a failed start lets the same key try again', () => {
    fresh();
    store.runRequests.begin('u1', 'k', 'l1');
    store.runRequests.abandon('u1', 'k');
    expect(store.runRequests.begin('u1', 'k', 'l1')).toEqual({ state: 'new' });
  });

  it('a start that died (pending for over two minutes) can be taken over', () => {
    fresh();
    store.runRequests.begin('u1', 'k', 'l1');
    clock += 3 * 60_000;
    expect(store.runRequests.begin('u1', 'k', 'l1')).toEqual({ state: 'new' });
  });

  it('keys are per person and a key used for another assistant is reported as such', () => {
    fresh();
    store.runRequests.begin('u1', 'k', 'l1');
    store.runRequests.complete('u1', 'k', 'run-1');
    expect(store.runRequests.begin('u2', 'k', 'l1')).toEqual({ state: 'new' });
    expect(store.runRequests.begin('u1', 'k', 'l2')).toEqual({ state: 'existing', runId: 'run-1', listingId: 'l1' });
  });

  it('marks a finished run once: the first reader gets true, the rest false', () => {
    fresh();
    store.runRequests.begin('u1', 'k', 'l1');
    store.runRequests.complete('u1', 'k', 'run-1');
    expect(store.runRequests.markFinished('u1', 'run-1')).toBe(true);
    expect(store.runRequests.markFinished('u1', 'run-1')).toBe(false);
    expect(store.runRequests.markFinished('u1', 'unknown-run')).toBe(false);
    expect(store.runRequests.markFinished('u2', 'run-1')).toBe(false);
  });
});

describe('approval record (C5, migration v2)', () => {
  const item = { assistantId: 'l1', assistantName: 'Supplier Shield', runId: 'r1', kind: 'review' as const, title: 'Check', reason: 'asks_before' as const, draft: 'd', receipts: [] as SourceReceipt[] };

  it('keeps who approved and when, and nothing for a dismissal', () => {
    fresh();
    const a = store.inbox.insertOnce('u1', item).item;
    expect(a.approvedBy).toBeNull();
    const done = store.inbox.resolve('u1', a.id, 'approved', 'sam-lee');
    expect(done).toMatchObject({ state: 'approved', approvedBy: 'sam-lee' });
    expect(done?.resolvedAt).not.toBeNull();
    // It is still there when read again, as after a reload.
    expect(store.inbox.get('u1', a.id)?.approvedBy).toBe('sam-lee');
    const b = store.inbox.insertOnce('u1', { ...item, runId: 'r2' }).item;
    expect(store.inbox.resolve('u1', b.id, 'dismissed', 'sam-lee')?.approvedBy).toBeNull();
  });
  it('a second approval by someone else does not rewrite the first', () => {
    fresh();
    const a = store.inbox.insertOnce('u1', item).item;
    store.inbox.resolve('u1', a.id, 'approved', 'first');
    expect(store.inbox.resolve('u1', a.id, 'approved', 'second')?.approvedBy).toBe('first');
  });
  it('adds the cost column to run requests', () => {
    fresh();
    const cols = (store.db.prepare('PRAGMA table_info(run_request)').all() as { name: string }[]).map((c) => c.name);
    expect(cols).toContain('cost_micros');
  });
  it('upgrades a database that is still at version 1 without losing rows', () => {
    fresh(); // the shared store the cleanup closes
    const dir = mkdtempSync(path.join(tmpdir(), 'studio-db-'));
    try {
      const file = path.join(dir, 'studio.db');
      const a = atVersion(file, 1);
      a.prepare("INSERT INTO inbox_item (id, user_id, listing_id, run_id, kind, title, reason, draft, receipts, created_at) VALUES ('i','u','l','r','review','t','asks_before','d','[]','x')").run();
      a.close();
      const b = openDb(file);
      expect((b.prepare('SELECT approved_by FROM inbox_item WHERE id = ?').get('i') as { approved_by: string | null }).approved_by).toBeNull();
      expect((b.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(SCHEMA_VERSION);
      b.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('migration v4 (C19, C21)', () => {
  it('upgrades a version 3 database, keeping its rows and leaving the retired trust_seed table in place', () => {
    fresh();
    const dir = mkdtempSync(path.join(tmpdir(), 'studio-db-'));
    try {
      const file = path.join(dir, 'studio.db');
      const a = atVersion(file, 3);
      a.prepare("INSERT INTO inbox_item (id, user_id, listing_id, run_id, kind, title, reason, draft, receipts, created_at, state, approved_by) VALUES ('i','u','l','r','review','t','asks_before','d','[]','x','approved','priya')").run();
      a.prepare("INSERT INTO trust_seed (entity_id, factors, demo) VALUES ('zns:a', '{}', 1)").run();
      a.close();
      const b = openDb(file);
      const row = b.prepare('SELECT approved_by, signed, proof_body, proof_sources FROM inbox_item WHERE id = ?').get('i') as Record<string, string | null>;
      expect(row).toEqual({ approved_by: 'priya', signed: null, proof_body: null, proof_sources: null });
      expect((b.prepare('SELECT COUNT(*) AS n FROM trust_seed').get() as { n: number }).n).toBe(1);
      expect((b.prepare('SELECT COUNT(*) AS n FROM trust_record').get() as { n: number }).n).toBe(0);
      expect((b.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(SCHEMA_VERSION);
      b.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('what Explore needs from the store (C6)', () => {
  it('remembers who made a published assistant, and only the owner can change it', () => {
    fresh();
    store.assistants.setEntity('u1', 'l1', 'zns:aaa');
    expect(store.assistants.byEntity('zns:aaa')).toEqual({ userId: 'u1', listingId: 'l1' });
    store.assistants.setEntity('intruder', 'l1', 'zns:evil');
    expect(store.assistants.byEntity('zns:evil')).toBeNull();
    expect(store.assistants.byEntity('zns:aaa')?.userId).toBe('u1');
    // The purpose saved earlier is kept when the network ID is added.
    store.assistants.save('u1', 'l1', { rule: 'Hold when sources disagree' });
    store.assistants.setEntity('u1', 'l1', 'zns:aaa');
    expect(store.assistants.get('l1')?.rule).toBe('Hold when sources disagree');
  });
  it('counts hires by network ID and lists whom an assistant hires', () => {
    fresh();
    store.activity.add('u1', 'assistant_hired', 'l1', { hiredId: 'zns:cp', paidUsd: '0.05' });
    store.activity.add('u2', 'assistant_hired', 'l9', { hiredId: 'zns:cp', paidUsd: '0.05' });
    store.activity.add('u1', 'assistant_hired', 'l1', { hiredId: 'zns:wr', paidUsd: '0.03' });
    store.activity.add('u1', 'assistant_hired', 'l1', { hiredId: 'zns:cp', paidUsd: '0.05' });
    expect(store.activity.hiresOf('zns:cp')).toBe(3);
    expect(store.activity.hiresOf('zns:nobody')).toBe(0);
    expect(store.activity.helpersOf('l1')).toEqual([{ entityId: 'zns:cp', hires: 2 }, { entityId: 'zns:wr', hires: 1 }]);
  });
  it('keeps what a run cost and adds up a day', () => {
    fresh();
    store.runRequests.put('u1', 'k-aaaaaaaa', 'l1', 'run-1');
    store.runRequests.put('u1', 'k-bbbbbbbb', 'l1', 'run-2');
    store.runRequests.setCost('u1', 'run-1', 250_000);
    store.runRequests.setCost('u1', 'run-2', 30_000);
    expect(store.runRequests.spentSince('u1', 'l1', '2026-11-26T00:00:00Z')).toBe(280_000);
    expect(store.runRequests.spentSince('u2', 'l1', '2026-11-26T00:00:00Z')).toBe(0);
    expect(store.runRequests.spentSince('u1', 'l1', '2030-01-01T00:00:00Z')).toBe(0);
  });
});

describe('mandates, notebook and trust seeds (migration v3)', () => {
  it('signs a mandate, pauses and resumes it, and a revoked one stays revoked until it is signed again', () => {
    fresh();
    const m = store.mandates.sign('u1', { listingId: 'l1', targetEntity: 'zns:aaa', dailyCapMicros: 2_000_000, pages: ['about', 'rules', 'about'] });
    expect(m).toMatchObject({ state: 'active', dailyCapMicros: 2_000_000, pages: ['about', 'rules'], targetEntity: 'zns:aaa' });
    expect(store.mandates.setState('u1', 'l1', 'paused')?.state).toBe('paused');
    expect(store.mandates.setState('u1', 'l1', 'active')?.state).toBe('active');
    expect(store.mandates.revoke('u1', 'l1')?.state).toBe('revoked');
    expect(store.mandates.setState('u1', 'l1', 'active')?.state).toBe('revoked');
    expect(store.mandates.update('u1', 'l1', { dailyCapMicros: 5 })?.dailyCapMicros).toBe(2_000_000);
    expect(store.mandates.sign('u1', { listingId: 'l1', targetEntity: 'zns:aaa', dailyCapMicros: 1_000_000, pages: [] }).state).toBe('active');
  });
  it('a mandate belongs to its person', () => {
    fresh();
    store.mandates.sign('u1', { listingId: 'l1', targetEntity: 'zns:aaa', dailyCapMicros: 1, pages: [] });
    expect(store.mandates.get('u2', 'l1')).toBeNull();
    expect(store.mandates.revoke('u2', 'l1')).toBeNull();
    expect(store.mandates.get('u1', 'l1')?.state).toBe('active');
  });
  it('keeps notes, saves a proposal only on request, and forgotten notes drop out of the list', () => {
    fresh();
    const a = store.memory.add('u1', { page: 'rules', text: '  Never pay a new supplier on   the first day  ', source: 'you', state: 'saved' });
    expect(a.text).toBe('Never pay a new supplier on the first day');
    const p = store.memory.add('u1', { page: 'suppliers', text: 'Acme changed bank', source: 'assistant:l1', state: 'proposed' });
    expect(store.memory.list('u1', ['saved']).map((f) => f.id)).toEqual([a.id]);
    expect(store.memory.save('u2', p.id)).toBeNull();
    expect(store.memory.get('u1', p.id)?.state).toBe('proposed');
    expect(store.memory.save('u1', p.id)?.state).toBe('saved');
    expect(store.memory.forget('u1', a.id)?.state).toBe('forgotten');
    expect(store.memory.list('u1', ['saved']).map((f) => f.id)).toEqual([p.id]);
    expect(() => store.memory.add('u1', { page: 'about', text: '   ', source: 'you', state: 'saved' })).toThrow();
  });
  it('removes only staged notes', () => {
    fresh();
    store.memory.add('u1', { page: 'about', text: 'staged', source: 'you', state: 'saved', demo: true });
    const real = store.memory.add('u1', { page: 'about', text: 'real', source: 'you', state: 'saved' });
    expect(store.memory.removeDemo(['u1'])).toBe(1);
    expect(store.memory.list('u1').map((f) => f.id)).toEqual([real.id]);
  });
  it('keeps the lowest trust a person will use', () => {
    fresh();
    store.accounts.ensure('u1');
    expect(store.accounts.get('u1')?.minTrust).toBeNull();
    expect(store.accounts.setMinTrust('u1', 70).minTrust).toBe(70);
    expect(store.accounts.setMinTrust('u1', null).minTrust).toBeNull();
  });
});
