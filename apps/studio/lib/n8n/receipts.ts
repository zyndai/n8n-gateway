// Source receipts (docs/studio/DESIGN.md §8): what one paid call to partner data (AirnodeHub) leaves the browser to
// show: who signed it, when, what it cost and whose balance paid. An ALLOW-LIST: only these fields are ever read out of
// the tool's output. The data itself, the parameters, signer and payer addresses, request hashes and transaction
// hashes stay on the server (the payer is used once, to say "your balance" or "the assistant's", and then dropped).
import type { DataSource } from '../env';
import type { Freshness, SourceReceipt } from '../contracts';
import type { N8nNode } from './policy';
import { itemsOf } from './progress';
import { fromMicro, toMicro } from './runs';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * One signed answer, with what is needed to check it again later (C21): which listing and operation it came from, what was
 * asked, and the signed envelope exactly as it was sent. Server only: it goes into a proof pack the person downloads.
 */
export interface ProofSource {
  /** Studio's name for the source, or the helper's own label. */
  source: string;
  /** The helper that returned it, when the assistant did not call the source itself. */
  via?: string;
  listingUrl: string;
  operation: string;
  parameters: Record<string, unknown>;
  attestation: { airnode: string; requestHash: string; timestamp: string; data: string; signature: string };
}

/** A receipt as read from n8n: `payer` is server-only and is removed by {@link finalizeReceipts}. */
export interface RawReceipt extends Omit<SourceReceipt, 'paidBy' | 'freshness' | 'source'> {
  /** The AirnodeHub listing and operation this call was for (to find Studio's name for the source). */
  listingUrl: string | null;
  payer: string | null;
}

const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const MAX_ATTESTED_DATA = 64 * 1024;

/** The signed envelope of one call, or null when it is not complete enough to be checked again. */
export function proofOf(item: Record<string, unknown>): Omit<ProofSource, 'source' | 'via'> | null {
  const att = isObj(item.attestation) ? item.attestation : null;
  const listingUrl = text(item.listingUrl, 300);
  const operation = text(item.operation, 64);
  if (!att || !listingUrl || !operation) return null;
  const { airnode, requestHash, timestamp, data, signature } = att;
  const ts = typeof timestamp === 'number' ? String(timestamp) : timestamp;
  if (typeof airnode !== 'string' || typeof requestHash !== 'string' || typeof ts !== 'string' || typeof data !== 'string' || typeof signature !== 'string') return null;
  if (data.length > MAX_ATTESTED_DATA) return null;
  return { listingUrl, operation, parameters: isObj(item.parameters) ? item.parameters : {}, attestation: { airnode, requestHash, timestamp: ts, data, signature } };
}

/** "2026-07-07 13:55Z" or ISO -> ISO. Times without a zone are read as UTC (the field says `Utc`). Null if unreadable. */
export function parseUtc(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?$/.exec(value.trim());
  if (!m) return null;
  const zone = m[4] === undefined || m[4] === 'Z' ? 'Z' : `${m[4].slice(0, 3)}:${m[4].slice(-2)}`;
  const t = Date.parse(`${m[1]}T${m[2]}:${m[3] ?? '00'}${zone}`);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** The first `lastUpdatedUtc` in the data, looking at most three levels in (a list of flights is one level). */
export function findDataUpdated(data: unknown, depth = 0): string | null {
  if (depth > 3) return null;
  if (Array.isArray(data)) {
    for (const x of data.slice(0, 5)) {
      const found = findDataUpdated(x, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (!isObj(data)) return null;
  if (typeof data.lastUpdatedUtc === 'string') return parseUtc(data.lastUpdatedUtc);
  for (const v of Object.values(data)) {
    const found = findDataUpdated(v, depth + 1);
    if (found) return found;
  }
  return null;
}

/** The data of a call: the parsed `data`, or the signed string parsed when it is JSON. */
function dataOf(item: Record<string, unknown>): unknown {
  if (item.data !== undefined && item.data !== null) return item.data;
  const att = isObj(item.attestation) ? item.attestation : null;
  if (att && typeof att.data === 'string') {
    try {
      return JSON.parse(att.data);
    } catch {
      return null;
    }
  }
  return null;
}

/** Every successful use of a data-source step in a run, as a raw receipt. Failed uses leave none (nothing was answered). */
export function parseReceipts(runData: unknown, nodes: readonly N8nNode[]): RawReceipt[] {
  if (!isObj(runData)) return [];
  const rows: { at: number; receipt: RawReceipt }[] = [];
  for (const n of nodes) {
    if (n.type !== 'CUSTOM.zyndAirnodeTool' || n.disabled) continue;
    const runs = runData[n.name];
    if (!Array.isArray(runs)) continue;
    for (const run of runs) {
      if (!isObj(run) || run.executionStatus !== 'success') continue;
      for (const item of itemsOf(run)) {
        const verification = isObj(item.verification) ? item.verification : null;
        if (!verification) continue;
        const att = isObj(item.attestation) ? item.attestation : null;
        const seconds = Number(att?.timestamp ?? NaN);
        const signedAt = typeof item.signedAt === 'string' && !Number.isNaN(Date.parse(item.signedAt)) ? new Date(item.signedAt).toISOString() : Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null;
        const pay = isObj(item.payment) ? item.payment : null;
        const startedMs = typeof run.startTime === 'number' && run.startTime > 0 ? run.startTime : null;
        rows.push({
          at: startedMs ?? Number.MAX_SAFE_INTEGER,
          receipt: {
            provider: 'AirnodeHub',
            operation: typeof item.operation === 'string' ? item.operation.slice(0, 64) : 'unknown',
            listingUrl: typeof item.listingUrl === 'string' ? item.listingUrl : null,
            verified: verification.verified === true && verification.requestHashMatches === true,
            signedAt,
            dataUpdatedAt: findDataUpdated(dataOf(item)),
            checkedAt: startedMs ? new Date(startedMs).toISOString() : null,
            amountUsd: pay && pay.amountUsd !== undefined ? fromMicro(toMicro(pay.amountUsd)) : null,
            paymentRecorded: Boolean(pay && pay.transaction),
            payer: pay && typeof pay.payer === 'string' ? pay.payer : null,
          },
        });
      }
    }
  }
  return rows.sort((a, b) => a.at - b.at).map((r) => r.receipt);
}

/** The signed answer of one successful data-source use, as the proof pack needs it. Server only: never part of a receipt. */
export interface RawProof extends Omit<ProofSource, 'source' | 'via'> {
  /** The signature checked out and the answer is for the request that was made (the same test a receipt uses). */
  verified: boolean;
}

/**
 * The signed answers behind a run's data-source uses, in the same order as {@link parseReceipts}. It is a separate reading on
 * purpose: a receipt may reach the browser and carries none of this, while a proof (parameters, signature, the signed data)
 * only ever goes into the proof pack of an approval the person downloads. A use whose answer is not complete enough to be
 * checked again leaves no proof.
 */
export function parseProofs(runData: unknown, nodes: readonly N8nNode[]): RawProof[] {
  if (!isObj(runData)) return [];
  const rows: { at: number; proof: RawProof }[] = [];
  for (const n of nodes) {
    if (n.type !== 'CUSTOM.zyndAirnodeTool' || n.disabled) continue;
    const runs = runData[n.name];
    if (!Array.isArray(runs)) continue;
    for (const run of runs) {
      if (!isObj(run) || run.executionStatus !== 'success') continue;
      for (const item of itemsOf(run)) {
        const verification = isObj(item.verification) ? item.verification : null;
        const proof = verification ? proofOf(item) : null;
        if (!verification || !proof) continue;
        rows.push({ at: typeof run.startTime === 'number' && run.startTime > 0 ? run.startTime : Number.MAX_SAFE_INTEGER, proof: { ...proof, verified: verification.verified === true && verification.requestHashMatches === true } });
      }
    }
  }
  return rows.sort((a, b) => a.at - b.at).map((r) => r.proof);
}

export interface ReceiptContext {
  now: Date;
  sources: readonly Pick<DataSource, 'name' | 'listingUrl' | 'operation'>[];
  /** The owner's own balance address, and this assistant's, to say whose balance paid. */
  ownerAddress?: string | undefined;
  assistantAddress?: string | undefined;
  /** The data is stale when the provider last updated it longer ago than this (FLIGHT_STALE_MINUTES, default 180). */
  staleDataMinutes: number;
  /** The answer is stale when it was signed longer ago than this (default 30). */
  staleSignedMinutes?: number;
}

export const DEFAULT_STALE_DATA_MINUTES = 180;
export const DEFAULT_STALE_SIGNED_MINUTES = 30;

const sameAddress = (a: string | null | undefined, b: string | null | undefined): boolean => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

/** `flightStatusOnDate` -> "Flight status on date": only for a source Studio has no name for. */
const humanise = (op: string): string => {
  const words = op.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function freshnessOf(r: Pick<RawReceipt, 'verified' | 'signedAt' | 'dataUpdatedAt'>, ctx: Pick<ReceiptContext, 'now' | 'staleDataMinutes' | 'staleSignedMinutes'>): Freshness {
  if (!r.verified) return 'unverified';
  const age = (iso: string | null) => (iso === null ? null : (ctx.now.getTime() - Date.parse(iso)) / 60_000);
  const signed = age(r.signedAt);
  const data = age(r.dataUpdatedAt);
  if (signed !== null && signed > (ctx.staleSignedMinutes ?? DEFAULT_STALE_SIGNED_MINUTES)) return 'stale';
  if (data !== null && data > ctx.staleDataMinutes) return 'stale';
  return 'current';
}

/** Studio's name for a source: the one the builder offered it under, else its operation in plain words. */
const sourceName = (r: { listingUrl: string | null; operation: string }, sources: ReceiptContext['sources']): string => sources.find((s) => s.listingUrl === r.listingUrl && s.operation === r.operation)?.name ?? humanise(r.operation);

/** The signed answers behind the receipts that checked out, named the way the receipts are, for a proof pack (C21). A source that did not verify is not sealed, so it is not here. */
export function proofSources(raw: readonly RawProof[], sources: ReceiptContext['sources']): ProofSource[] {
  return raw.flatMap((r) => (r.verified ? [{ source: sourceName(r, sources), listingUrl: r.listingUrl, operation: r.operation, parameters: r.parameters, attestation: r.attestation }] : []));
}

/** The receipts the browser may see: names the source, says whose balance paid, decides freshness, drops the payer. */
export function finalizeReceipts(raw: readonly RawReceipt[], ctx: ReceiptContext): SourceReceipt[] {
  return raw.map((r) => {
    const source = sourceName(r, ctx.sources);
    return {
      source,
      provider: 'AirnodeHub',
      operation: r.operation,
      verified: r.verified,
      signedAt: r.signedAt,
      dataUpdatedAt: r.dataUpdatedAt,
      checkedAt: r.checkedAt,
      amountUsd: r.amountUsd,
      paidBy: r.payer === null ? 'unknown' : sameAddress(r.payer, ctx.assistantAddress) ? 'assistant' : sameAddress(r.payer, ctx.ownerAddress) ? 'you' : 'unknown',
      paymentRecorded: r.paymentRecorded,
      freshness: freshnessOf(r, ctx),
    };
  });
}
