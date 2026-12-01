// Where the money went (C8). Pure: a run's calls and receipts become a list of flows that add up, to the micro-dollar, to
// what was paid. A free source draws no flow. Nothing is estimated: an amount is shown only if the run said it was paid.
import type { SourceReceipt } from './contracts';
import { fromMicros, toMicros, type NetCall, type SavedCall } from './network';

export interface MoneyFlow {
  id: string;
  /** Who was paid. */
  to: string;
  kind: 'helper' | 'source';
  micros: number;
}

export interface MoneyMap {
  /** Who paid. */
  from: string;
  flows: MoneyFlow[];
  totalMicros: number;
}

type CallLike = Pick<NetCall, 'kind' | 'tool' | 'name' | 'paidUsd'> & { state?: NetCall['state']; ok?: boolean };

const finished = (c: CallLike): boolean => (c.state !== undefined ? c.state === 'done' : c.ok === true);
const label = (c: CallLike): string => (c.name ?? c.tool).replace(/[_-]+/g, ' ').trim() || 'a helper';

/**
 * The flows of one answer. Hires and helpers come from the run's calls. Sources come from the calls too, and only when the
 * run did not say what they cost, from the receipts (so a source is never counted twice).
 */
export function runMoney(input: { from: string; calls: readonly (NetCall | SavedCall)[]; receipts?: readonly SourceReceipt[] }): MoneyMap {
  const flows: MoneyFlow[] = [];
  const calls = input.calls as readonly CallLike[];
  calls.forEach((c, i) => {
    if (c.kind === 'search' || c.kind === 'web' || !finished(c)) return;
    const micros = toMicros(c.paidUsd);
    if (micros > 0) flows.push({ id: `call:${i}`, to: label(c), kind: c.kind === 'source' ? 'source' : 'helper', micros });
  });
  const sourceCalls = calls.some((c) => c.kind === 'source' && finished(c) && toMicros(c.paidUsd) > 0);
  if (!sourceCalls) {
    (input.receipts ?? []).forEach((r, i) => {
      const micros = toMicros(r.amountUsd);
      if (micros > 0) flows.push({ id: `receipt:${i}`, to: r.source, kind: 'source', micros });
    });
  }
  return { from: input.from, flows, totalMicros: flows.reduce((n, f) => n + f.micros, 0) };
}

/** The share of the total each flow is, for drawing bands. A flow never draws thinner than 4% so it can still be seen. */
export function bandWidths(map: MoneyMap): number[] {
  if (map.totalMicros <= 0) return map.flows.map(() => 0);
  return map.flows.map((f) => Math.max(4, Math.round((f.micros / map.totalMicros) * 100)));
}

/** An assistant's day: what came in, what it paid on, what it kept. */
export interface DaySplit {
  incomeMicros: number;
  spentMicros: number;
  keptMicros: number;
}

export function daySplit(incomeUsd: string | null | undefined, spentUsd: string | null | undefined): DaySplit {
  const incomeMicros = toMicros(incomeUsd);
  const spentMicros = toMicros(spentUsd);
  return { incomeMicros, spentMicros, keptMicros: Math.max(0, incomeMicros - spentMicros) };
}

export const usdOf = (micros: number): string => fromMicros(micros);

/** The change between two readings of today's earnings, in micro-dollars. Never negative: a lower reading is a refresh, not a loss. */
export const earningsDelta = (beforeUsd: string | null | undefined, afterUsd: string | null | undefined): number => Math.max(0, toMicros(afterUsd) - toMicros(beforeUsd));
