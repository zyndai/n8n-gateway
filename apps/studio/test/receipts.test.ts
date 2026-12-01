// Source receipts (docs/studio/DESIGN.md §8): only allow-listed fields leave, payer is mapped to "whose balance",
// and freshness is decided from the signature and the provider's own update time.
import { describe, expect, it } from 'vitest';
import type { N8nNode } from '../lib/n8n/policy';
import { findDataUpdated, finalizeReceipts, freshnessOf, parseReceipts, parseUtc, type RawReceipt } from '../lib/n8n/receipts';
import { flightCallResult } from './fixtures/contracts/airnode-flight';

const TOOL = 'Flight status';
const nodes: N8nNode[] = [{ name: TOOL, type: 'CUSTOM.zyndAirnodeTool', parameters: {} } as unknown as N8nNode, { name: 'Web page reader', type: 'n8n-nodes-base.httpRequestTool', parameters: {} } as unknown as N8nNode];
const ASSISTANT_ADDR = '0xAgentWalletAddress000000000000000000000001';
const OWNER_ADDR = '0x90eba483ad984DeC6F0416e23fe68F138a015583';
const sources = [{ name: 'Flight status', listingUrl: 'https://airnodes.api3.org/aerodatabox/', operation: 'flightStatusOnDate' }];

/** One tool run as n8n records it. */
const toolRun = (json: unknown, over: Record<string, unknown> = {}) => ({
  startTime: Date.parse('2026-07-07T14:01:58Z'),
  executionStatus: 'success',
  inputOverride: { ai_tool: [[{ json: { query: 'x' } }]] },
  data: { ai_tool: [[{ json }]] },
  ...over,
});
const runData = (...runs: unknown[]) => ({ [TOOL]: runs });
const NOW = new Date('2026-07-07T14:05:00Z');
const ctx = { now: NOW, sources, ownerAddress: OWNER_ADDR, assistantAddress: ASSISTANT_ADDR, staleDataMinutes: 180 };

describe('parseUtc / findDataUpdated', () => {
  it('reads AeroDataBox times and ISO, as UTC when no zone is given', () => {
    expect(parseUtc('2026-07-07 13:55Z')).toBe('2026-07-07T13:55:00.000Z');
    expect(parseUtc('2026-07-07T13:55:12.500Z')).toBe('2026-07-07T13:55:12.000Z');
    expect(parseUtc('2026-07-07 13:55')).toBe('2026-07-07T13:55:00.000Z');
    expect(parseUtc('2026-07-07 14:55+01:00')).toBe('2026-07-07T13:55:00.000Z');
    for (const bad of ['yesterday', '', 42, null, undefined, '2026-13-45 99:99Z']) expect(parseUtc(bad)).toBeNull();
  });
  it('finds the first lastUpdatedUtc up to three levels in, and not deeper', () => {
    expect(findDataUpdated(flightCallResult.data)).toBe('2026-07-07T13:55:00.000Z');
    expect(findDataUpdated({ a: { b: { lastUpdatedUtc: '2026-07-07 10:00Z' } } })).toBe('2026-07-07T10:00:00.000Z');
    expect(findDataUpdated({ a: { b: { c: { d: { lastUpdatedUtc: '2026-07-07 10:00Z' } } } } })).toBeNull();
    expect(findDataUpdated('text')).toBeNull();
    expect(findDataUpdated(null)).toBeNull();
  });
});

describe('parseReceipts', () => {
  it('reads one receipt from a successful data-source use, with only the allow-listed facts', () => {
    const [r] = parseReceipts(runData(toolRun(flightCallResult)), nodes);
    expect(r).toEqual({
      provider: 'AirnodeHub',
      operation: 'flightStatusOnDate',
      listingUrl: 'https://airnodes.api3.org/aerodatabox/',
      verified: true,
      signedAt: '2026-07-07T14:02:00.000Z',
      dataUpdatedAt: '2026-07-07T13:55:00.000Z',
      checkedAt: '2026-07-07T14:01:58.000Z',
      amountUsd: '0.050000',
      paymentRecorded: true,
      payer: ASSISTANT_ADDR,
    });
  });

  it('never carries the data, the parameters, the hashes or the signature', () => {
    const text = JSON.stringify(parseReceipts(runData(toolRun(flightCallResult)), nodes));
    for (const secret of ['BA 117', 'London', 'searchParam', flightCallResult.attestation.requestHash, flightCallResult.attestation.signature, flightCallResult.payment.transaction, flightCallResult.verification.signer]) {
      expect(text, secret).not.toContain(secret);
    }
  });

  it('a failed use leaves no receipt, a free use has no amount, and a still-running use none either', () => {
    expect(parseReceipts(runData(toolRun(flightCallResult, { executionStatus: 'error' })), nodes)).toEqual([]);
    expect(parseReceipts(runData({ startTime: 1 }), nodes)).toEqual([]);
    const free = parseReceipts(runData(toolRun({ ...flightCallResult, payment: null })), nodes)[0]!;
    expect(free).toMatchObject({ amountUsd: null, paymentRecorded: false, payer: null });
  });

  it('is not verified when the signature or the request hash does not check out, or when verification is missing', () => {
    const v = (verification: unknown) => parseReceipts(runData(toolRun({ ...flightCallResult, verification })), nodes)[0]?.verified;
    expect(v({ verified: false })).toBe(false);
    expect(v({ verified: true, requestHashMatches: false })).toBe(false);
    expect(v({ verified: true })).toBe(false);
    expect(parseReceipts(runData(toolRun({ ...flightCallResult, verification: undefined })), nodes)).toEqual([]);
  });

  it('only reads data-source steps (not helpers or the web reader), and each use separately, oldest first', () => {
    const later = toolRun(flightCallResult, { startTime: Date.parse('2026-07-07T14:03:00Z') });
    const earlier = toolRun(flightCallResult);
    const rd = { ...runData(later, earlier), 'Web page reader': [toolRun(flightCallResult)] };
    const out = parseReceipts(rd, nodes);
    expect(out).toHaveLength(2);
    expect(out.map((r) => r.checkedAt)).toEqual(['2026-07-07T14:01:58.000Z', '2026-07-07T14:03:00.000Z']);
  });

  it('falls back to the signed string for the data, and to the attestation time for the signing time', () => {
    const noSigned = { ...flightCallResult, signedAt: undefined, data: undefined, attestation: { ...flightCallResult.attestation, data: JSON.stringify(flightCallResult.data), timestamp: '1783432920' } };
    const r = parseReceipts(runData(toolRun(noSigned)), nodes)[0]!;
    expect(r.signedAt).toBe(new Date(1783432920 * 1000).toISOString());
    expect(r.dataUpdatedAt).toBe('2026-07-07T13:55:00.000Z');
  });

  it('is empty for junk', () => {
    for (const rd of [undefined, null, 'x', [], {}]) expect(parseReceipts(rd, nodes)).toEqual([]);
  });
});

describe('finalizeReceipts', () => {
  const raw = (over: Partial<RawReceipt> = {}): RawReceipt => ({ provider: 'AirnodeHub', operation: 'flightStatusOnDate', listingUrl: 'https://airnodes.api3.org/aerodatabox/', verified: true, signedAt: '2026-07-07T14:02:00.000Z', dataUpdatedAt: '2026-07-07T13:55:00.000Z', checkedAt: '2026-07-07T14:01:58.000Z', amountUsd: '0.050000', paymentRecorded: true, payer: ASSISTANT_ADDR, ...over });

  it('names the source Studio calls it and says the assistant\'s balance paid, without the payer address', () => {
    const [r] = finalizeReceipts([raw()], ctx);
    expect(r).toMatchObject({ source: 'Flight status', provider: 'AirnodeHub', paidBy: 'assistant', freshness: 'current', amountUsd: '0.050000', verified: true });
    expect(JSON.stringify(r)).not.toContain('0x');
    expect(r).not.toHaveProperty('payer');
    expect(r).not.toHaveProperty('listingUrl');
  });

  it('maps the payer to "you" or "the assistant" case-insensitively, else unknown', () => {
    expect(finalizeReceipts([raw({ payer: OWNER_ADDR.toLowerCase() })], ctx)[0]?.paidBy).toBe('you');
    expect(finalizeReceipts([raw({ payer: ASSISTANT_ADDR.toUpperCase().replace('0X', '0x') })], ctx)[0]?.paidBy).toBe('assistant');
    expect(finalizeReceipts([raw({ payer: '0xSomeoneElse' })], ctx)[0]?.paidBy).toBe('unknown');
    expect(finalizeReceipts([raw({ payer: null })], ctx)[0]?.paidBy).toBe('unknown');
    expect(finalizeReceipts([raw()], { ...ctx, assistantAddress: undefined, ownerAddress: undefined })[0]?.paidBy).toBe('unknown');
  });

  it('humanises an operation Studio has no name for', () => {
    expect(finalizeReceipts([raw({ operation: 'listArticles', listingUrl: 'https://x.example/' })], ctx)[0]?.source).toBe('List articles');
  });

  it('matches the contract fixture: a current, verified receipt', () => {
    const [r] = finalizeReceipts([raw()], ctx);
    expect(r).toMatchObject({ signedAt: '2026-07-07T14:02:00.000Z', dataUpdatedAt: '2026-07-07T13:55:00.000Z', paymentRecorded: true });
  });
});

describe('freshness', () => {
  const f = (over: Partial<RawReceipt>, now = NOW, staleDataMinutes = 180) =>
    freshnessOf({ verified: true, signedAt: '2026-07-07T14:02:00.000Z', dataUpdatedAt: '2026-07-07T13:55:00.000Z', ...over }, { now, staleDataMinutes });

  it('current when signed recently and the data was updated within the window', () => {
    expect(f({})).toBe('current');
  });
  it('unverified wins over everything', () => {
    expect(f({ verified: false })).toBe('unverified');
    expect(f({ verified: false, signedAt: '2020-01-01T00:00:00Z' })).toBe('unverified');
  });
  it('stale when signed more than 30 minutes ago', () => {
    expect(f({}, new Date('2026-07-07T14:31:00Z'))).toBe('current');
    expect(f({}, new Date('2026-07-07T14:33:00Z'))).toBe('stale');
  });
  it('stale when the provider\'s data is older than the window (default 180 minutes)', () => {
    expect(f({ dataUpdatedAt: '2026-07-07T08:10:00.000Z' })).toBe('stale');
    expect(f({ dataUpdatedAt: '2026-07-07T11:10:00.000Z' })).toBe('current');
    expect(f({ dataUpdatedAt: '2026-07-07T13:00:00.000Z' }, NOW, 30)).toBe('stale');
  });
  it('current when neither time is known (nothing to call stale)', () => {
    expect(f({ signedAt: null, dataUpdatedAt: null })).toBe('current');
  });
});

describe('parseProofs and proofSources (C21)', () => {
  const nodes = [{ name: 'Flight status', type: 'CUSTOM.zyndAirnodeTool', parameters: {} }] as never;
  const att = { airnode: 'a', requestHash: `0x${'1'.repeat(64)}`, timestamp: 1783432920, data: '{"x":1}', signature: `0x${'2'.repeat(130)}` };
  const use = (item: Record<string, unknown>, at = 1000) => ({ executionStatus: 'success', startTime: at, data: { ai_tool: [[{ json: item }]] } });
  const call = (over: Record<string, unknown> = {}) => ({ listingUrl: 'https://airnodes.api3.org/aerodatabox/', operation: 'flightStatusOnDate', parameters: { searchParam: 'BA117' }, verification: { verified: true, requestHashMatches: true }, attestation: att, ...over });

  it('reads the signed envelope with what was asked, in the order the receipts come, and says whether it checked out', async () => {
    const { parseProofs, proofSources } = await import('../lib/n8n/receipts');
    const proofs = parseProofs({ 'Flight status': [use(call({ parameters: { searchParam: 'LATE' } }), 3000), use(call(), 1000), use(call({ verification: { verified: false, requestHashMatches: true } }), 2000)] }, nodes);
    // oldest first, as the receipts are: 1000 (BA117, checked), 2000 (BA117, did not check out), 3000 (LATE, checked)
    expect(proofs.map((p) => [p.parameters.searchParam, p.verified])).toEqual([['BA117', true], ['BA117', false], ['LATE', true]]);
    expect(proofs[0]?.attestation).toEqual({ airnode: 'a', requestHash: att.requestHash, timestamp: '1783432920', data: '{"x":1}', signature: att.signature });
    // only what checked out is sealed, and it is named the way the receipt is
    const named = proofSources(proofs, [{ name: 'Flight status', listingUrl: 'https://airnodes.api3.org/aerodatabox/', operation: 'flightStatusOnDate' }]);
    expect(named).toHaveLength(2);
    expect(named.every((p) => p.source === 'Flight status')).toBe(true);
  });
  it('leaves out a use whose answer is too incomplete to check again, a failed use and a huge answer', async () => {
    const { parseProofs } = await import('../lib/n8n/receipts');
    const proofs = parseProofs(
      {
        'Flight status': [
          use(call({ attestation: { ...att, signature: undefined } })),
          { ...use(call()), executionStatus: 'error' },
          use(call({ attestation: { ...att, data: 'x'.repeat(70_000) } })),
          use(call({ listingUrl: undefined })),
        ],
      },
      nodes,
    );
    expect(proofs).toEqual([]);
  });
  it('is never part of a receipt: parseReceipts stays an allow-list', async () => {
    const { parseReceipts } = await import('../lib/n8n/receipts');
    const text = JSON.stringify(parseReceipts({ 'Flight status': [use(call())] }, nodes));
    expect(text).not.toMatch(/signature|parameters|attestation|requestHash/);
  });
});
