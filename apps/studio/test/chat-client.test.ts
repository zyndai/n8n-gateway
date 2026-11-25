// R4: the browser's side of a run. One message is one key; a reload resumes the same run; polling never starts one.
import { describe, expect, it } from 'vitest';
import { newKey, runMessage, type RunReply } from '../lib/chat-client';
import { copy } from '../lib/copy';
import { clearActiveRun, clearPendingAsk, readActiveRun, readPendingAsk, saveActiveRun, savePendingAsk } from '../lib/pending-ask';
import { readinessOf } from '../lib/status';

type Call = { url: string; method: string; headers: Record<string, string>; body?: unknown };

/** A scripted server: the first request starts a run, the rest are polls answered in turn. */
function server(opts: { start?: { status: number; body: unknown }; polls?: { status: number; body: Partial<RunReply> & { error?: string } }[] } = {}) {
  const calls: Call[] = [];
  const polls = [...(opts.polls ?? [])];
  const impl = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ url, method, headers: (init.headers ?? {}) as Record<string, string>, ...(init.body ? { body: JSON.parse(String(init.body)) } : {}) });
    if (method === 'POST') {
      const s = opts.start ?? { status: 202, body: { runId: '301', reused: false } };
      return new Response(JSON.stringify(s.body), { status: s.status });
    }
    const p = polls.shift() ?? { status: 200, body: { status: 'running' } };
    return new Response(JSON.stringify(p.body), { status: p.status });
  }) as unknown as typeof fetch;
  return { calls, impl };
}

const base = { agentId: 'a1', key: 'a1b2c3d4-e5f6-4711-8899-aabbccddeeff', wait: async () => {}, pollMs: 0 };
const answer = (over: Partial<RunReply> = {}): { status: number; body: RunReply } => ({ status: 200, body: { status: 'success', answer: 'BA 117 is delayed.', helpers: [], costUsd: '0.05', calls: [], receipts: [], ...over } });

describe('runMessage', () => {
  it('starts the run with the key, then polls until the answer', async () => {
    const s = server({ polls: [{ status: 200, body: { status: 'running' } }, answer({ inboxItemId: 'i1' })] });
    const out = await runMessage('Is BA 117 on time?', { ...base, fetchImpl: s.impl, history: [{ role: 'user', text: 'hi' }] });
    expect(out).toMatchObject({ kind: 'answer', runId: '301', reply: { answer: 'BA 117 is delayed.', inboxItemId: 'i1' } });
    expect(s.calls[0]).toMatchObject({ method: 'POST', url: '/api/agents/a1/runs', headers: { 'Idempotency-Key': base.key }, body: { message: 'Is BA 117 on time?', history: [{ role: 'user', text: 'hi' }] } });
    expect(s.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
    expect(s.calls.slice(1).every((c) => c.method === 'GET' && c.url === '/api/agents/a1/runs/301')).toBe(true);
  });

  it('a run that already started (after a reload) is only polled: nothing is started or charged again', async () => {
    const s = server({ polls: [answer()] });
    const out = await runMessage('q', { ...base, fetchImpl: s.impl, resume: '301' });
    expect(out.kind).toBe('answer');
    expect(s.calls.map((c) => c.method)).toEqual(['GET']);
  });

  it('reports the run id as soon as it exists, and whether the key had been used', async () => {
    const started: unknown[] = [];
    const s = server({ start: { status: 202, body: { runId: '301', reused: true } }, polls: [answer()] });
    await runMessage('q', { ...base, fetchImpl: s.impl, onStarted: (r) => started.push(r) });
    expect(started).toEqual([{ runId: '301', reused: true }]);
  });

  it('shows plain words for a refused start, never the server\'s text', async () => {
    for (const [status, error, expected] of [[403, 'mode', copy.errors.mode], [409, 'busy', copy.errors.busy], [404, 'not-found', copy.errors.notFound], [400, 'bad-input', copy.errors.badInput], [502, 'unavailable', copy.errors.unavailable]] as const) {
      const s = server({ start: { status, body: { error } } });
      expect(await runMessage('q', { ...base, fetchImpl: s.impl }), error).toEqual({ kind: 'error', message: expected });
      expect(s.calls).toHaveLength(1);
    }
  });

  it('a failed run says why: credit, helper, timeout, other', async () => {
    for (const [errorKind, expected] of [['credit', copy.errors.outOfCredit], ['helper', copy.errors.helperFailed], ['timeout', copy.errors.tookTooLong], ['other', copy.errors.generic]] as const) {
      const s = server({ polls: [{ status: 200, body: { status: 'error', errorKind } }] });
      expect(await runMessage('q', { ...base, fetchImpl: s.impl }), errorKind).toMatchObject({ kind: 'error', message: expected, runId: '301' });
    }
  });

  it('an unreadable network is a plain "could not reach Studio", with the run id kept for a retry', async () => {
    const calls: string[] = [];
    const impl = (async (_u: string, init: RequestInit = {}) => {
      calls.push(init.method ?? 'GET');
      if (init.method === 'POST') return new Response(JSON.stringify({ runId: '301' }), { status: 202 });
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await runMessage('q', { ...base, fetchImpl: impl })).toEqual({ kind: 'error', message: copy.errors.network, runId: '301' });
  });

  it('gives up after the limit with the "took too long" words', async () => {
    let t = 0;
    const s = server();
    const out = await runMessage('q', { ...base, fetchImpl: s.impl, giveUpMs: 3, now: () => t++ });
    expect(out).toMatchObject({ kind: 'error', message: copy.errors.tookTooLong });
  });

  it('stops quietly when the page goes away, without an error, and keeps the run id', async () => {
    let active = true;
    const s = server({ polls: [{ status: 200, body: { status: 'running' } }] });
    const out = await runMessage('q', { ...base, fetchImpl: s.impl, isActive: () => active, wait: async () => void (active = false) });
    expect(out).toEqual({ kind: 'stopped', runId: '301' });
  });

  it('passes the steps of the run to the picture as they come', async () => {
    const seen: number[] = [];
    const calls = [{ id: 'x#0', kind: 'helper', tool: 'x', state: 'calling' }] as never;
    const s = server({ polls: [{ status: 200, body: { status: 'running', calls } }, answer()] });
    await runMessage('q', { ...base, fetchImpl: s.impl, onCalls: (c) => seen.push(c.length) });
    expect(seen).toEqual([1]);
  });

  it('newKey makes a different key every time', () => {
    expect(newKey()).not.toBe(newKey());
    expect(newKey()).toMatch(/^[0-9a-f-]{36}$/);
  });
});

/** An in-memory sessionStorage. */
function memory(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('Home hands a message to the chat page exactly once', () => {
  const T0 = new Date('2026-11-26T10:00:00Z');
  it('the chat page reads it for its own assistant only, and the same key every time it is read (a reload)', () => {
    const m = memory();
    savePendingAsk({ assistantId: 'a1', message: 'Is BA 117 on time?', key: 'key-1' }, m, () => T0);
    expect(readPendingAsk('a1', m, () => T0)).toMatchObject({ assistantId: 'a1', message: 'Is BA 117 on time?', key: 'key-1' });
    expect(readPendingAsk('a1', m, () => T0)?.key).toBe('key-1');
    expect(readPendingAsk('other', m, () => T0)).toBeNull();
  });
  it('is gone once cleared, and an old one (over five minutes) is not sent', () => {
    const m = memory();
    savePendingAsk({ assistantId: 'a1', message: 'q', key: 'key-1' }, m, () => T0);
    expect(readPendingAsk('a1', m, () => new Date(T0.getTime() + 6 * 60_000))).toBeNull();
    clearPendingAsk(m);
    expect(readPendingAsk('a1', m, () => T0)).toBeNull();
  });
  it('an unreadable or blocked store reads as nothing, never throws', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(() => savePendingAsk({ assistantId: 'a1', message: 'q', key: 'k' }, broken)).not.toThrow();
    expect(readPendingAsk('a1', broken)).toBeNull();
    expect(() => clearPendingAsk(broken)).not.toThrow();
    const junk = memory();
    junk.setItem('studio.pending-ask', '{not json');
    expect(readPendingAsk('a1', junk)).toBeNull();
  });
  it('keeps the run in flight per assistant, so a reload resumes it instead of asking again', () => {
    const m = memory();
    saveActiveRun('a1', { key: 'key-1', runId: '301', text: 'q', startedAt: T0.toISOString() }, m);
    expect(readActiveRun('a1', m, () => T0)).toMatchObject({ key: 'key-1', runId: '301' });
    expect(readActiveRun('a2', m, () => T0)).toBeNull();
    expect(readActiveRun('a1', m, () => new Date(T0.getTime() + 11 * 60_000))).toBeNull();
    clearActiveRun('a1', m);
    expect(readActiveRun('a1', m, () => T0)).toBeNull();
  });
});

describe('readinessOf', () => {
  it('only a built, not paused assistant can be picked', () => {
    expect(readinessOf({ status: 'live', hasWorkflow: true })).toEqual({ readiness: 'ready' });
    expect(readinessOf({ status: 'draft', hasWorkflow: true })).toEqual({ readiness: 'ready' });
    expect(readinessOf({ status: 'paused', hasWorkflow: true })).toMatchObject({ readiness: 'paused', reason: expect.stringMatching(/paused/i) });
    expect(readinessOf({ status: 'draft', hasWorkflow: false })).toMatchObject({ readiness: 'unfinished', reason: expect.stringMatching(/finish/i) });
    expect(readinessOf({ status: 'paused', hasWorkflow: false }).readiness).toBe('unfinished');
  });
});
