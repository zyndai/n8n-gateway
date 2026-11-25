// Studio's own SQLite store (docs/studio/DESIGN.md §3): migrations, accounts, and the idempotent writes.
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { SourceReceipt } from '../lib/contracts';
import { openDb, SCHEMA_VERSION } from '../lib/store/db';
import { createStore, toProfile, type Store } from '../lib/store';
import { agentVerified, ownerVerified } from './fixtures/contracts/identity';
import { receiptCurrent } from './fixtures/contracts/receipts';

let store: Store;
let clock = Date.parse('2026-11-26T10:00:00Z');
const tick = () => new Date((clock += 1000)).toISOString();
const fresh = () => (store = createStore(':memory:', { now: tick, log: { info: () => {} } }));
afterEach(() => store?.close());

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

  it('Developer ends at "done" with no identity', () => {
    fresh();
    store.accounts.ensure('u2');
    expect(store.accounts.chooseDeveloper('u2')).toMatchObject({ experience: 'developer', stage: 'done', developerId: null, handle: null });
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
    store.accounts.chooseDeveloper('c');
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
