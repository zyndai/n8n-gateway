// C8: flows add up to what was paid, to the micro-dollar; a free source draws nothing; nothing is estimated.
import { describe, expect, it } from 'vitest';
import type { SourceReceipt } from '../lib/contracts';
import { bandWidths, daySplit, earningsDelta, runMoney } from '../lib/money';
import { toMicros } from '../lib/network';
import { fullRun, hireFailed, savedRun, searchDone, sourceFree } from './fixtures/net-calls';

const receipt = (source: string, amountUsd: string | null): SourceReceipt => ({ source, provider: 'AirnodeHub', operation: 'x', verified: true, signedAt: null, dataUpdatedAt: null, checkedAt: null, amountUsd, paidBy: 'assistant', paymentRecorded: true, freshness: 'current' });

describe('runMoney', () => {
  it('adds the flows up to the amount paid, exactly', () => {
    const m = runMoney({ from: 'Sam', calls: fullRun });
    expect(m.flows.map((f) => [f.to, f.micros])).toEqual([['Counterparty Check', 50_000], ['Wallet Risk Screener', 30_000]]);
    expect(m.totalMicros).toBe(80_000);
    expect(m.flows.reduce((n, f) => n + f.micros, 0)).toBe(m.totalMicros);
  });
  it('never loses a micro-dollar to rounding', () => {
    const calls = ['0.000001', '0.333333', '0.666667'].map((p, i) => ({ id: `h${i}`, kind: 'hire' as const, tool: 't', state: 'done' as const, paidUsd: p, name: `H${i}` }));
    const m = runMoney({ from: 'x', calls });
    expect(m.totalMicros).toBe(toMicros('0.000001') + toMicros('0.333333') + toMicros('0.666667'));
  });
  it('a free source, a search, a web read and a failed hire draw nothing', () => {
    const m = runMoney({ from: 'x', calls: [searchDone, sourceFree, hireFailed, { id: 'w', kind: 'web', tool: 'web', state: 'done', paidUsd: '0.01' }] });
    expect(m.flows).toEqual([]);
    expect(m.totalMicros).toBe(0);
    expect(bandWidths(m)).toEqual([]);
  });
  it('a hire that is still running has not been paid', () => {
    expect(runMoney({ from: 'x', calls: [{ id: 'a', kind: 'hire', tool: 't', state: 'calling', paidUsd: '0.05' }] }).totalMicros).toBe(0);
  });
  it('reads saved calls the same way, after a reload', () => {
    const m = runMoney({ from: 'Sam', calls: savedRun });
    expect(m.totalMicros).toBe(80_000);
    expect(m.flows[1]?.to).toBe('Wallet Risk Screener');
  });
  it('takes a source\'s cost from its receipt only when the run did not say, and never twice', () => {
    const fromReceipt = runMoney({ from: 'x', calls: [{ id: 's', kind: 'source', tool: 'Flight status', state: 'done' }], receipts: [receipt('Flight status', '0.02'), receipt('Free one', null)] });
    expect(fromReceipt.flows.map((f) => [f.to, f.micros, f.kind])).toEqual([['Flight status', 20_000, 'source']]);
    const both = runMoney({ from: 'x', calls: [{ id: 's', kind: 'source', tool: 'Flight status', state: 'done', paidUsd: '0.02' }], receipts: [receipt('Flight status', '0.02')] });
    expect(both.totalMicros).toBe(20_000);
  });
  it('a very small payment still draws a visible band', () => {
    const m = runMoney({ from: 'x', calls: [{ id: 'a', kind: 'hire', tool: 'a', state: 'done', paidUsd: '0.99' }, { id: 'b', kind: 'hire', tool: 'b', state: 'done', paidUsd: '0.0001' }] });
    expect(bandWidths(m)).toEqual([100, 4]);
  });
});

describe('daySplit and earningsDelta', () => {
  it('income, what was paid on and what was kept', () => {
    expect(daySplit('0.50', '0.16')).toEqual({ incomeMicros: 500_000, spentMicros: 160_000, keptMicros: 340_000 });
    expect(daySplit('0.10', '0.30').keptMicros).toBe(0);
    expect(daySplit(null, undefined)).toEqual({ incomeMicros: 0, spentMicros: 0, keptMicros: 0 });
  });
  it('a rise is the difference; a lower reading is not a loss', () => {
    expect(earningsDelta('0.25', '0.50')).toBe(250_000);
    expect(earningsDelta('0.50', '0.25')).toBe(0);
    expect(earningsDelta(undefined, '0.25')).toBe(250_000);
  });
});
