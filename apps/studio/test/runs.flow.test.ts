// R4/R6 and DESIGN §8.3, §9: a message starts one run (never two), reading never pays, and a finished run adds one
// review or held item. Against the real store and a fake agent service.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AgentError } from '../lib/agents/service';
import type { SourceReceipt } from '../lib/contracts';
import { resolveInbox } from '../lib/inbox';
import { heldReason, readRun, startRun, titleFromQuestion, type RunsDeps } from '../lib/runs';
import type { RunView } from '../lib/n8n/runs';
import { createStore, type Store } from '../lib/store';
import { receiptCurrent, receiptStale, receiptUnverified } from './fixtures/contracts/receipts';

const U = 'user-1';
const L = 'listing-flight-watch';

class FakeAgents {
  starts: { id: string; message: string }[] = [];
  reads = 0;
  owned = new Set([L]);
  failStart: Error | null = null;
  gate: Promise<void> | null = null;
  run: RunView = { status: 'running', helpers: [], costUsd: '0.000000', reachedAnswer: false };
  private n = 200;

  async load(id: string) {
    if (!this.owned.has(id)) throw new AgentError('not-found', 'No such agent');
    return { id, name: 'Flight Watch' } as never;
  }
  async startChat(id: string, message: string) {
    await this.load(id);
    await this.gate;
    if (this.failStart) throw this.failStart;
    this.starts.push({ id, message });
    return { executionId: String(++this.n), mode: 'manual' as const };
  }
  async readChat(id: string, runId: string) {
    this.reads++;
    await this.load(id);
    void runId;
    return this.run;
  }
}

const finished = (receipts: SourceReceipt[], answer = 'BA 117 is delayed 45 minutes.\n\nDraft update: "Hi Sam…"', question = 'Is BA 117 on 7 July on time?'): RunView => ({
  status: 'success', answer, helpers: [], costUsd: '0.050000', reachedAnswer: true, calls: [], receipts, question,
});

let store: Store;
let agents: FakeAgents;
let deps: RunsDeps;
beforeEach(() => {
  store = createStore(':memory:', { log: { info: () => {} } });
  agents = new FakeAgents();
  deps = { store, agents: agents as unknown as RunsDeps['agents'] };
  store.assistants.save(U, L, { reads: 'Flight status from AirnodeHub', rule: 'Flag a delay over 30 minutes', asksBefore: 'Sending an update to a client' });
});
afterEach(() => store.close());

const KEY = 'a1b2c3d4-e5f6-4711-8899-aabbccddeeff';

describe('startRun: one run per message', () => {
  it('starts the run and remembers the key', async () => {
    expect(await startRun(deps, U, L, KEY, 'Is BA 117 on time?')).toEqual({ runId: '201', reused: false });
    expect(agents.starts).toHaveLength(1);
  });

  it('the same key again returns the same run and starts nothing (a retry, a reload, the Home hand-off)', async () => {
    const a = await startRun(deps, U, L, KEY, 'Is BA 117 on time?');
    const b = await startRun(deps, U, L, KEY, 'Is BA 117 on time?');
    expect(b).toEqual({ runId: a.runId, reused: true });
    expect(agents.starts).toHaveLength(1);
  });

  it('two requests with one key at the same moment start one run', async () => {
    let release!: () => void;
    agents.gate = new Promise((r) => (release = r));
    const first = startRun(deps, U, L, KEY, 'q');
    const second = startRun(deps, U, L, KEY, 'q');
    release();
    const [a, b] = await Promise.all([first, second]);
    expect(agents.starts).toHaveLength(1);
    expect(b.runId).toBe(a.runId);
    expect(b.reused).toBe(true);
  });

  it('a different key is a different message and a different run', async () => {
    await startRun(deps, U, L, KEY, 'q');
    const other = await startRun(deps, U, L, 'ffffffff-0000-4000-8000-000000000001', 'q');
    expect(other.reused).toBe(false);
    expect(agents.starts).toHaveLength(2);
  });

  it('refuses a missing or odd key before anything starts', async () => {
    for (const bad of [null, undefined, '', 'short', 'has spaces in it!!', 'x'.repeat(101)]) {
      await expect(startRun(deps, U, L, bad, 'q'), String(bad)).rejects.toMatchObject({ code: 'bad-input' });
    }
    expect(agents.starts).toHaveLength(0);
  });

  it('a failed start leaves the key free, so Try again works and charges once', async () => {
    agents.failStart = new AgentError('unavailable', 'n8n down');
    await expect(startRun(deps, U, L, KEY, 'q')).rejects.toMatchObject({ code: 'unavailable' });
    agents.failStart = null;
    expect(await startRun(deps, U, L, KEY, 'q')).toMatchObject({ reused: false });
    expect(agents.starts).toHaveLength(1);
  });

  it('never claims a key for an assistant the person does not own', async () => {
    await expect(startRun(deps, U, 'someone-elses', KEY, 'q')).rejects.toMatchObject({ code: 'not-found' });
    expect(store.runRequests.find(U, KEY)).toBeNull();
    // The key is still free for the person's own assistant.
    expect(await startRun(deps, U, L, KEY, 'q')).toMatchObject({ reused: false });
  });

  it('a key used for one assistant cannot be used to reach another', async () => {
    agents.owned.add('listing-2');
    await startRun(deps, U, L, KEY, 'q');
    await expect(startRun(deps, U, 'listing-2', KEY, 'q')).rejects.toMatchObject({ code: 'bad-input' });
    expect(agents.starts).toHaveLength(1);
  });

  it('a second person with the same key gets their own run', async () => {
    await startRun(deps, U, L, KEY, 'q');
    const other = await startRun(deps, 'user-2', L, KEY, 'q');
    expect(other.reused).toBe(false);
  });

  it('a start still pending in another process answers busy, not a second run', async () => {
    store.runRequests.begin(U, KEY, L);
    await expect(startRun(deps, U, L, KEY, 'q')).rejects.toMatchObject({ code: 'busy' });
    expect(agents.starts).toHaveLength(0);
  });
});

describe('readRun: reading never pays', () => {
  it('reading a running run changes nothing and starts nothing', async () => {
    const out = await readRun(deps, U, L, '201');
    expect(out).toMatchObject({ status: 'running', receipts: [], calls: [] });
    expect(agents.starts).toHaveLength(0);
    expect(store.inbox.list(U)).toEqual([]);
  });

  it('a finished run with a current receipt and an approval step adds ONE review item, however often it is read', async () => {
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptCurrent]);
    const a = await readRun(deps, U, L, '201');
    const b = await readRun(deps, U, L, '201');
    const c = await readRun(deps, U, L, '201');
    expect(store.inbox.list(U)).toHaveLength(1);
    expect(a.inboxItemId).toBeDefined();
    expect(b.inboxItemId).toBe(a.inboxItemId);
    expect(c.inboxItemId).toBe(a.inboxItemId);
    expect(store.inbox.list(U)[0]).toMatchObject({ kind: 'review', reason: 'asks_before', state: 'open', assistantName: 'Flight Watch', title: 'Is BA 117 on 7 July on time?', runId: '201' });
    expect(store.activity.count(U, 'review_created')).toBe(1);
  });

  it('a stale receipt is HELD, not offered for approval', async () => {
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptStale]);
    const out = await readRun(deps, U, L, '201');
    expect(out.inboxItemId).toBeDefined();
    expect(store.inbox.list(U)[0]).toMatchObject({ kind: 'held', reason: 'stale_source' });
  });

  it('an unverified receipt is held with its own reason, and held wins over "asks before"', async () => {
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptCurrent, receiptUnverified]);
    await readRun(deps, U, L, '201');
    expect(store.inbox.list(U)[0]).toMatchObject({ kind: 'held', reason: 'unverified_source' });
  });

  it('an assistant with no approval step adds nothing when its source is fine', async () => {
    store.assistants.save(U, L, { asksBefore: null });
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptCurrent]);
    const out = await readRun(deps, U, L, '201');
    expect(out.inboxItemId).toBeUndefined();
    expect(store.inbox.list(U)).toEqual([]);
  });

  it('but a stale source is held even for an assistant with no approval step', async () => {
    store.assistants.save(U, L, { asksBefore: null });
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptStale]);
    await readRun(deps, U, L, '201');
    expect(store.inbox.list(U)[0]?.kind).toBe('held');
  });

  it('a failed or answerless run adds nothing', async () => {
    agents.run = { status: 'error', helpers: [], costUsd: '0.000000', reachedAnswer: false, errorKind: 'credit' };
    expect(await readRun(deps, U, L, '201')).toMatchObject({ status: 'error', errorKind: 'credit' });
    agents.run = { status: 'success', helpers: [], costUsd: '0.000000', reachedAnswer: false };
    await readRun(deps, U, L, '201');
    expect(store.inbox.list(U)).toEqual([]);
  });

  it('counts a run once, and "first run" once', async () => {
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptCurrent]);
    await readRun(deps, U, L, '201');
    await readRun(deps, U, L, '201');
    expect(store.activity.count(U, 'run_completed')).toBe(1);
    expect(store.activity.count(U, 'first_run')).toBe(1);
    await startRun(deps, U, L, 'ffffffff-0000-4000-8000-000000000002', 'again');
    await readRun(deps, U, L, '202');
    expect(store.activity.count(U, 'run_completed')).toBe(2);
    expect(store.activity.count(U, 'first_run')).toBe(1);
    // Activity carries amounts and flags only: nothing the person typed or was told.
    const props = JSON.stringify(store.activity.recent(U).map((e) => e.props));
    expect(props).not.toMatch(/BA 117|Sam|Hi /);
  });

  it('is scoped to the owner: another assistant is a not-found', async () => {
    await expect(readRun(deps, U, 'someone-elses', '201')).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('approve and dismiss', () => {
  const seed = async () => {
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptCurrent]);
    return (await readRun(deps, U, L, '201')).inboxItemId as string;
  };

  it('approves once, in the app only; a second click does not count twice', async () => {
    const id = await seed();
    expect(resolveInbox(store, U, id, 'approved')).toMatchObject({ state: 'approved' });
    expect(resolveInbox(store, U, id, 'approved')?.state).toBe('approved');
    expect(store.activity.count(U, 'review_approved')).toBe(1);
  });

  it('dismisses; and an approved item cannot then be dismissed', async () => {
    const id = await seed();
    resolveInbox(store, U, id, 'approved');
    expect(resolveInbox(store, U, id, 'dismissed')?.state).toBe('approved');
    expect(store.activity.count(U, 'review_dismissed')).toBe(0);
  });

  it('survives a reload: the state is in the store, not the page', async () => {
    const id = await seed();
    resolveInbox(store, U, id, 'dismissed');
    expect(store.inbox.get(U, id)?.state).toBe('dismissed');
    expect(store.inbox.list(U, 'open')).toEqual([]);
  });

  it('another person cannot touch it, and an unknown id is null', async () => {
    const id = await seed();
    expect(resolveInbox(store, 'user-2', id, 'approved')).toBeNull();
    expect(resolveInbox(store, U, 'no-such-item', 'approved')).toBeNull();
    expect(store.inbox.get(U, id)?.state).toBe('open');
  });
});

describe('small helpers', () => {
  it('titleFromQuestion keeps the question on one line, cut at 60 characters', () => {
    expect(titleFromQuestion('Is BA 117 on 7 July on time?')).toBe('Is BA 117 on 7 July on time?');
    expect(titleFromQuestion(undefined)).toBe('Update to review');
    expect(titleFromQuestion('x'.repeat(200))).toHaveLength(58);
    expect(titleFromQuestion('  line one\n\nline two  ')).toBe('line one line two');
  });
  it('heldReason: none when everything is current, else the first problem', () => {
    expect(heldReason([receiptCurrent])).toBeNull();
    expect(heldReason([])).toBeNull();
    expect(heldReason([receiptCurrent, receiptStale])).toBe('stale_source');
    expect(heldReason([receiptUnverified, receiptStale])).toBe('unverified_source');
  });
});
