// C19: what a finished run writes to the ledger, and a person reporting a problem. Against the real store and a fake agent service.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AgentError } from '../lib/agents/service';
import type { SourceReceipt } from '../lib/contracts';
import type { RunView } from '../lib/n8n/runs';
import type { NetCall } from '../lib/network';
import { readRun, recordSeen, reportProblem, startRun, type RunsDeps } from '../lib/runs';
import { createStore, type Store } from '../lib/store';

const U = 'sam';
const L = 'l-sam';
const CP = 'zns:aaaa1111222233334444555566667777';
const WR = 'zns:bbbb1111222233334444555566667777';
const KEY = 'a1b2c3d4-e5f6-4711-8899-aabbccddeeff';

const hire = (agentId: string, state: NetCall['state'], over: Partial<NetCall> = {}): NetCall => ({ id: `h:${agentId}:${state}`, kind: 'hire', tool: 'Hire an agent', state, agentId, name: 'Counterparty Check', ...over });
const seal = (over: Partial<SourceReceipt> = {}): SourceReceipt => ({ source: 'Company register', provider: 'AirnodeHub', operation: 'getCompany', verified: true, signedAt: null, dataUpdatedAt: null, checkedAt: null, amountUsd: null, paidBy: 'unknown', paymentRecorded: false, freshness: 'current', ...over });

let store: Store;
beforeEach(() => {
  store = createStore(':memory:', { log: { info: () => {} } });
});
afterEach(() => store.close());

describe('recordSeen', () => {
  it('records each agent hired, and whether it answered', () => {
    recordSeen(store, U, L, '300', [hire(CP, 'done'), hire(WR, 'failed', { name: 'Wallet Risk Screener' })], []);
    expect(store.ledger.seen(CP)).toMatchObject({ hires: 1, answered: 1 });
    expect(store.ledger.seen(WR)).toMatchObject({ hires: 1, answered: 0 });
  });
  it('leaves out a hire the network refused: the agent was never given the job', () => {
    recordSeen(store, U, L, '300', [hire(CP, 'failed', { refused: 'passport' })], []);
    expect(store.ledger.seen(CP).hires).toBe(0);
  });
  it('leaves out a hire that has not finished, and searches, sources and the web', () => {
    recordSeen(store, U, L, '300', [hire(CP, 'calling'), { id: 's', kind: 'search', tool: 'Find agents', state: 'done' }, { id: 'a', kind: 'source', tool: 'Register', state: 'done' }, { id: 'w', kind: 'web', tool: 'Web', state: 'done' }], []);
    expect(store.ledger.seen(CP).hires).toBe(0);
  });
  it('counts a fixed helper the same way as one the assistant found', () => {
    recordSeen(store, U, L, '300', [{ id: 'f', kind: 'helper', tool: 'wallet_risk_screener', state: 'done', agentId: WR, name: 'Wallet Risk Screener' }], []);
    expect(store.ledger.seen(WR)).toMatchObject({ hires: 1, answered: 1 });
  });
  it('gives a helper\'s sealed and unsealed facts to the helper named on them', () => {
    recordSeen(store, U, L, '300', [hire(CP, 'done'), hire(WR, 'done', { name: 'Wallet Risk Screener' })], [seal({ via: 'Counterparty Check' }), seal({ via: 'Counterparty Check', verified: false }), seal({ via: 'wallet risk screener' })]);
    expect(store.ledger.seen(CP)).toMatchObject({ factsTotal: 2, factsSealed: 1 });
    expect(store.ledger.seen(WR)).toMatchObject({ factsTotal: 1, factsSealed: 1 });
  });
  it('gives facts with an unrecognised helper name to the only agent hired, and to nobody when it is unclear', () => {
    recordSeen(store, U, L, '300', [hire(CP, 'done')], [seal({ via: 'Hire an agent' })]);
    expect(store.ledger.seen(CP).factsTotal).toBe(1);
    const other = createStore(':memory:', { log: { info: () => {} } });
    recordSeen(other, U, L, '300', [hire(CP, 'done'), hire(WR, 'done')], [seal({ via: 'Hire an agent' })]);
    expect(other.ledger.seen(CP).factsTotal + other.ledger.seen(WR).factsTotal).toBe(0);
    other.close();
  });
  it('records the facts the answering assistant fetched itself, only when it is on the network', () => {
    recordSeen(store, U, L, '300', [], [seal(), seal({ verified: false })]);
    expect(store.ledger.seen('zns:none').factsTotal).toBe(0);
    store.assistants.setEntity(U, L, CP);
    recordSeen(store, U, L, '301', [], [seal(), seal({ verified: false }), seal({ via: 'someone else' })]);
    expect(store.ledger.seen(CP)).toMatchObject({ factsTotal: 2, factsSealed: 1, hires: 0 });
  });
  it('is idempotent: the same run recorded twice counts once', () => {
    for (let i = 0; i < 3; i++) recordSeen(store, U, L, '300', [hire(CP, 'done')], [seal({ via: 'Counterparty Check' })]);
    expect(store.ledger.seen(CP)).toMatchObject({ hires: 1, factsTotal: 1 });
  });
});

describe('readRun writes the ledger', () => {
  class Agents {
    run: RunView = { status: 'running', helpers: [], costUsd: '0.000000', reachedAnswer: false };
    async load() {
      return { id: L, name: 'Shield' } as never;
    }
    async startChat() {
      return { executionId: '300', mode: 'manual' as const };
    }
    async readChatServer() {
      return { view: this.run, proofSources: [] };
    }
  }
  it('records a finished run once however often it is read, even when it ended in an error, and not while it still runs', async () => {
    const agents = new Agents();
    const deps = { store, agents } as unknown as RunsDeps;
    await startRun(deps, U, L, KEY, 'q');
    await readRun(deps, U, L, '300');
    expect(store.ledger.seen(CP).hires).toBe(0);
    agents.run = { status: 'error', helpers: [], costUsd: '0.000000', reachedAnswer: false, calls: [hire(CP, 'done'), hire(WR, 'failed')], receipts: [] };
    await readRun(deps, U, L, '300');
    await readRun(deps, U, L, '300');
    expect(store.ledger.seen(CP)).toMatchObject({ hires: 1, answered: 1 });
    expect(store.ledger.seen(WR)).toMatchObject({ hires: 1, answered: 0 });
  });
});

describe('reportProblem', () => {
  const agents = { load: async (id: string) => (id === L ? ({ id } as never) : Promise.reject(new AgentError('not-found', 'No such agent'))) };
  const deps = () => ({ store, agents }) as unknown as Pick<RunsDeps, 'store' | 'agents'>;
  const started = () => store.runRequests.put(U, KEY, L, '300');

  it('counts against the published assistant that answered, once per person', async () => {
    started();
    store.assistants.setEntity('priya', L, CP);
    expect(await reportProblem(deps(), U, L, '300')).toEqual({ counted: true });
    expect(await reportProblem(deps(), U, L, '300')).toEqual({ counted: true });
    expect(store.ledger.disputes(CP)).toBe(1);
    expect(store.activity.count(U, 'problem_reported')).toBe(1);
  });
  it('counts against the assistant a "use it" assistant passes requests to', async () => {
    started();
    store.mandates.sign(U, { listingId: L, targetEntity: WR, dailyCapMicros: 1_000_000, pages: [] });
    expect(await reportProblem(deps(), U, L, '300')).toEqual({ counted: true });
    expect(store.ledger.disputes(WR)).toBe(1);
  });
  it('is thanked but counts against nobody when the assistant is not on the network', async () => {
    started();
    expect(await reportProblem(deps(), U, L, '300')).toEqual({ counted: false });
    expect(store.activity.count(U, 'problem_reported')).toBe(0);
  });
  it('refuses an answer the person did not start, an assistant that is not theirs, and an id that is not a run id', async () => {
    store.assistants.setEntity('priya', L, CP);
    await expect(reportProblem(deps(), U, L, '300')).rejects.toMatchObject({ code: 'not-found' });
    started();
    await expect(reportProblem(deps(), 'someone-else', L, '300')).rejects.toMatchObject({ code: 'not-found' });
    await expect(reportProblem(deps(), U, 'l-other', '300')).rejects.toMatchObject({ code: 'not-found' });
    await expect(reportProblem(deps(), U, L, '../etc')).rejects.toMatchObject({ code: 'bad-input' });
    expect(store.ledger.disputes(CP)).toBe(0);
  });
});
