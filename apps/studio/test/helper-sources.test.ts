// C13 and C14: what a hired helper's output may carry, how a seal is decided, and the 10-minute passport check.
import { describe, expect, it } from 'vitest';
import type { IdentityResult, SourceReceipt } from '../lib/contracts';
import { sealFor } from '../lib/answer';
import { EntityChecker, ENTITY_CHECK_TTL_MS } from '../lib/entity-check';
import { helperSourcesOf, toHelperSource } from '../lib/n8n/helper-sources';
import { parseExecution } from '../lib/n8n/runs';

const att = { airnode: 'airnode-gleif', requestHash: `0x${'a'.repeat(64)}`, timestamp: '1788000000', data: '{"x":1}', signature: `0x${'b'.repeat(130)}` };
const row = { label: 'GLEIF legal entity record', listingUrl: 'https://airnode-gleif.fly.dev/', operation: 'searchLegalEntities', parameters: { q: 'jm' }, attestation: att, paidUsd: 0.01 };

describe('helper sources (C13)', () => {
  it('keeps a source that carries everything a re-check needs', () => {
    expect(toHelperSource(row)).toMatchObject({ label: 'GLEIF legal entity record', operation: 'searchLegalEntities', paidUsd: '0.01', attestation: att });
  });
  it('leaves out what cannot be re-checked: the showcase helpers\' summary rows have no signature, address or parameters', () => {
    const summaryRow = { agent: 'Counterparty Check', label: 'GLEIF legal entity record', signer: '0x26d8', airnode: 'airnode-gleif', paidUsd: 0, signedAt: '2026-11-11T20:54:45.000Z', verified: true, operation: 'searchLegalEntities', requestHash: att.requestHash, requestHashMatches: true };
    expect(toHelperSource(summaryRow)).toBeNull();
    expect(helperSourcesOf('Counterparty Check', { sources: [summaryRow, summaryRow] })).toBeNull();
  });
  it('rejects odd attestations and keeps the good rows beside them', () => {
    expect(toHelperSource({ ...row, attestation: { ...att, signature: 5 } })).toBeNull();
    expect(toHelperSource({ ...row, attestation: { ...att, data: 'x'.repeat(70_000) } })).toBeNull();
    expect(toHelperSource(null)).toBeNull();
    expect(helperSourcesOf('H', { sources: [row, { nonsense: true }, row] })?.sources).toHaveLength(2);
    expect(helperSourcesOf('H', { sources: 'x' })).toBeNull();
    expect(helperSourcesOf('H', null)).toBeNull();
  });
  it('is read from a hire\'s output in a run, and only for a helper that answered', () => {
    const observation = (status: string) => JSON.stringify([{ taskId: 't1', status, paymentUsd: '0.050000', output: { sources: [row] } }]);
    const run = (status: string) => ({
      execution: { status: 'success' },
      data: {
        resultData: {
          runData: {
            'AI step': [{ data: { main: [[{ json: { output: 'x', intermediateSteps: [{ action: { tool: 'Counterparty_Check' }, observation: observation(status) }] } }]] } }],
            Answer: [{ data: { main: [[{ json: { output: 'The answer' } }]] } }],
          },
        },
      },
    });
    expect(parseExecution(run('COMPLETED')).helperSources).toEqual([{ helper: 'Counterparty Check', sources: [expect.objectContaining({ operation: 'searchLegalEntities' })] }]);
    expect(parseExecution(run('FAILED')).helperSources).toBeUndefined();
  });
});

describe('sealFor with helpers (C13)', () => {
  const receipt = (over: Partial<SourceReceipt> = {}): SourceReceipt => ({ source: 'GLEIF legal entity record', provider: 'AirnodeHub', operation: 'x', verified: true, signedAt: null, dataUpdatedAt: null, checkedAt: null, amountUsd: null, paidBy: 'unknown', paymentRecorded: false, freshness: 'current', via: 'Counterparty Check', ...over });
  it('seals a helper whose returned sources all passed', () => {
    expect(sealFor('Counterparty Check', [receipt(), receipt({ source: 'Officers' })])).not.toBeNull();
  });
  it('a tampered source takes the seal from the whole helper', () => {
    expect(sealFor('Counterparty Check', [receipt(), receipt({ verified: false, freshness: 'unverified' })])).toBeNull();
  });
  it('a helper with no checked sources has no seal, and one helper\'s sources never seal another', () => {
    expect(sealFor('Counterparty Check', [])).toBeNull();
    expect(sealFor('Wallet Risk Screener', [receipt()])).toBeNull();
  });
  it('a source named by its own name is sealed only by its own receipt, not by a helper\'s', () => {
    expect(sealFor('GLEIF legal entity record', [receipt()])).toBeNull();
    expect(sealFor('GLEIF legal entity record', [receipt({ via: undefined })])).not.toBeNull();
  });
});

describe('EntityChecker (C14)', () => {
  const verified: IdentityResult = { subject: { type: 'agent', id: 'zns:a', networkId: 'zns:a' }, status: 'verified', checks: [{ name: 'card_signature', ok: true }], checkedAt: '2026-12-01T10:00:00Z' };
  function make(over: { card?: Record<string, unknown> | null; result?: IdentityResult | Error } = {}) {
    let now = 1_000;
    const asked: string[] = [];
    const gateway = { verifyEntity: async (id: string) => (asked.push(id), over.result instanceof Error ? Promise.reject(over.result) : (over.result ?? verified)) };
    const registry = { cardJson: async () => (over.card === undefined ? { name: 'x' } : over.card) };
    return { checker: new EntityChecker({ registry, now: () => now }), gateway, asked, advance: (ms: number) => (now += ms) };
  }
  it('asks once and keeps the answer for 10 minutes', async () => {
    const { checker, gateway, asked, advance } = make();
    expect((await checker.check('zns:a', gateway))?.status).toBe('verified');
    await checker.check('zns:a', gateway);
    expect(asked).toHaveLength(1);
    expect(checker.cached('zns:a')).not.toBeNull();
    advance(ENTITY_CHECK_TTL_MS + 1);
    expect(checker.cached('zns:a')).toBeNull();
    await checker.check('zns:a', gateway);
    expect(asked).toHaveLength(2);
  });
  it('two checks at once make one request', async () => {
    const { checker, gateway, asked } = make();
    await Promise.all([checker.check('zns:a', gateway), checker.check('zns:a', gateway)]);
    expect(asked).toHaveLength(1);
  });
  it('a card it cannot read, a Gateway that is down and an outage are all "could not check", and none is kept', async () => {
    const noCard = make({ card: null });
    expect(await noCard.checker.check('zns:a', noCard.gateway)).toBeNull();
    const down = make({ result: new Error('gateway down') });
    expect(await down.checker.check('zns:a', down.gateway)).toBeNull();
    const outage = make({ result: { ...verified, status: 'unavailable', reason: 'registry_unavailable', checks: [] } });
    expect((await outage.checker.check('zns:a', outage.gateway))?.status).toBe('unavailable');
    expect(outage.checker.cached('zns:a')).toBeNull();
  });
  it('a failed passport is kept like any answer (it is an answer)', async () => {
    const { checker, gateway } = make({ result: { ...verified, status: 'failed', reason: 'card_signature_invalid' } });
    expect((await checker.check('zns:a', gateway))?.status).toBe('failed');
    expect(checker.cached('zns:a')?.status).toBe('failed');
  });
});
