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
  proofSources: import('../lib/n8n/receipts').ProofSource[] = [];
  async readChatServer(id: string, runId: string) {
    return { view: await this.readChat(id, runId), proofSources: this.proofSources };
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

  it('keeps the signed answers with the review item for its proof pack, and sends none of them to the browser (C21)', async () => {
    await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([receiptCurrent]);
    agents.proofSources = [{ source: 'Flight status', listingUrl: 'https://airnodes.api3.org/aerodatabox/', operation: 'flightStatusOnDate', parameters: { searchParam: 'BA117' }, attestation: { airnode: 'a', requestHash: `0x${'1'.repeat(64)}`, timestamp: '1783432920', data: '{"x":1}', signature: `0x${'2'.repeat(130)}` } }];
    const out = await readRun(deps, U, L, '201');
    expect(JSON.stringify(out)).not.toMatch(/signature|requestHash|"attestation"|searchParam/);
    expect(store.inbox.proofSourcesOf(U, out.inboxItemId as string)).toEqual(agents.proofSources);
    expect(JSON.stringify(store.inbox.get(U, out.inboxItemId as string))).not.toMatch(/signature|requestHash|"attestation"|searchParam/);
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

describe('the mandate and the daily allowance (C11)', () => {
  const NOW = Date.parse('2026-12-01T15:00:00Z');
  const clocked = (): RunsDeps => ({ ...deps, now: () => NOW });
  const sign = (cap = 2_000_000, pages: ('about' | 'rules' | 'decisions' | 'suppliers')[] = []) => store.mandates.sign(U, { listingId: L, targetEntity: 'zns:aaa', dailyCapMicros: cap, pages });
  const spend = (n: number, micros: number, at = '2026-12-01T09:00:00Z') => {
    const key = `spent-${n}-${micros}-${at}`;
    store.db.prepare('INSERT INTO run_request (user_id, idem_key, listing_id, run_id, created_at, cost_micros) VALUES (?, ?, ?, ?, ?, ?)').run(U, key, L, `r${n}`, at, micros);
  };

  it('with no mandate there is no allowance to check, so older assistants run as before', async () => {
    spend(1, 99_000_000);
    await startRun(clocked(), U, L, KEY, 'Is BA 117 on time?');
    expect(agents.starts).toHaveLength(1);
  });
  it('refuses at the exact boundary: one micro-dollar under is allowed, the cap itself is not', async () => {
    sign(2_000_000);
    spend(1, 1_999_999);
    await startRun(clocked(), U, L, KEY, 'first');
    expect(agents.starts).toHaveLength(1);
    spend(2, 1);
    await expect(startRun(clocked(), U, L, 'b2c3d4e5-f6a7-4811-8899-aabbccddeeff', 'second')).rejects.toMatchObject({ code: 'over-cap' });
    expect(agents.starts).toHaveLength(1);
  });
  it('counts only today: yesterday\'s spend is forgotten, and other assistants\' spend is theirs', async () => {
    sign(1_000_000);
    spend(1, 5_000_000, '2026-11-30T23:59:59Z');
    store.db.prepare("INSERT INTO run_request (user_id, idem_key, listing_id, run_id, created_at, cost_micros) VALUES (?, 'other-1234', 'another-listing', 'rx', '2026-12-01T09:00:00Z', 9000000)").run(U);
    await startRun(clocked(), U, L, KEY, 'still fine');
    expect(agents.starts).toHaveLength(1);
  });
  it('a paused or revoked mandate is refused before anything is started, and the key can be used again', async () => {
    sign();
    store.mandates.setState(U, L, 'paused');
    await expect(startRun(clocked(), U, L, KEY, 'x')).rejects.toMatchObject({ code: 'mandate-off' });
    store.mandates.setState(U, L, 'active');
    await startRun(clocked(), U, L, KEY, 'x');
    expect(agents.starts).toHaveLength(1);
    store.mandates.revoke(U, L);
    await expect(startRun(clocked(), U, L, 'c3d4e5f6-a7b8-4911-8899-aabbccddeeff', 'y')).rejects.toMatchObject({ code: 'mandate-off' });
  });
  it('saves what a run cost when it is first seen finished', async () => {
    const { runId } = await startRun(clocked(), U, L, KEY, 'q');
    agents.run = { ...finished([]), costUsd: '0.250000' };
    await readRun(clocked(), U, L, runId);
    await readRun(clocked(), U, L, runId);
    expect(store.runRequests.spentSince(U, L, '2000-01-01T00:00:00Z')).toBe(250_000);
  });
  it('records each helper that was hired, once per run', async () => {
    const { runId } = await startRun(clocked(), U, L, KEY, 'q');
    agents.run = { ...finished([]), calls: [{ id: 'h1', kind: 'hire', tool: 'Hire', state: 'done', agentId: 'zns:cp', paidUsd: '0.050000' }, { id: 'h2', kind: 'hire', tool: 'Hire', state: 'failed', agentId: 'zns:no' }] };
    await readRun(clocked(), U, L, runId);
    await readRun(clocked(), U, L, runId);
    expect(store.activity.hiresOf('zns:cp')).toBe(1);
    expect(store.activity.hiresOf('zns:no')).toBe(0);
  });
});

describe('the notebook in a run (C12)', () => {
  const sign = (pages: ('about' | 'rules' | 'decisions' | 'suppliers')[]) => store.mandates.sign(U, { listingId: L, targetEntity: 'zns:aaa', dailyCapMicros: 5_000_000, pages });
  const note = (page: 'about' | 'rules' | 'decisions' | 'suppliers', text: string, state: 'saved' | 'proposed' = 'saved') => store.memory.add(U, { page, text, source: 'you', state });
  const seen = () => (agents as unknown as { notes: string[][] }).notes;
  beforeEach(() => {
    (agents as unknown as { notes: string[][] }).notes = [];
    const real = agents.startChat.bind(agents);
    agents.startChat = (async (id: string, message: string, _history?: unknown, notes: string[] = []) => {
      (agents as unknown as { notes: string[][] }).notes.push(notes);
      return real(id, message);
    }) as never;
  });

  it('sends only saved notes on pages the mandate allows', async () => {
    sign(['rules']);
    note('rules', 'Never pay a new supplier on day one');
    note('about', 'I run a small import business');
    note('rules', 'A proposed rule nobody agreed to', 'proposed');
    const forgotten = note('rules', 'A rule I changed my mind about');
    store.memory.forget(U, forgotten.id);
    const out = await startRun(deps, U, L, KEY, 'Check Acme');
    expect(seen()[0]).toEqual(['- Never pay a new supplier on day one']);
    expect(out.recalled?.map((n) => n.text)).toEqual(['Never pay a new supplier on day one']);
  });
  it('sends nothing without a mandate, and a revoked one stops the run before notes could go anywhere', async () => {
    note('rules', 'A saved rule');
    const a = await startRun(deps, U, L, KEY, 'one');
    expect(seen()[0]).toEqual([]);
    expect(a.recalled).toBeUndefined();
    sign(['rules']);
    store.mandates.revoke(U, L);
    await expect(startRun(deps, U, L, 'd4e5f6a7-b8c9-4a11-8899-aabbccddeeff', 'two')).rejects.toMatchObject({ code: 'mandate-off' });
    expect(seen()).toHaveLength(1);
  });
  it('takes the "Remember:" line out of the answer and proposes it, once, without saving it', async () => {
    sign(['decisions']);
    const { runId } = await startRun(deps, U, L, KEY, 'q');
    agents.run = finished([], 'Verdict: Hold — wallet changed.\n\nRemember: Acme changed its bank wallet in December.');
    const a = await readRun(deps, U, L, runId);
    const b = await readRun(deps, U, L, runId);
    expect(a.answer).toBe('Verdict: Hold — wallet changed.');
    expect(a.answer).not.toMatch(/remember/i);
    expect(a.proposal).toMatchObject({ page: 'decisions', text: 'Acme changed its bank wallet in December.' });
    expect(b.proposal?.id).toBe(a.proposal?.id);
    expect(store.memory.list(U, ['saved'])).toHaveLength(0);
    expect(store.memory.list(U, ['proposed'])).toHaveLength(1);
  });
  it('strips the line even when it will not be proposed (a paused mandate)', async () => {
    const { runId } = await startRun(deps, U, L, KEY, 'q');
    sign(['decisions']);
    store.mandates.setState(U, L, 'paused');
    agents.run = finished([], 'Fine.\nRemember: something');
    const out = await readRun(deps, U, L, runId);
    expect(out.answer).toBe('Fine.');
    expect(out.proposal).toBeUndefined();
    expect(store.memory.list(U, ['proposed'])).toHaveLength(0);
  });
});
