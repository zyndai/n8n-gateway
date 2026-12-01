// C4: the verdict shape parses, partial shapes degrade, plain text falls back, and a seal needs a verified receipt.
import { describe, expect, it } from 'vitest';
import type { SourceReceipt } from '../lib/contracts';
import { parseAnswer, sealFor } from '../lib/answer';
import { hasMarkdown, parseMarkdown, parseInline } from '../lib/markdown';

const FULL = `Verdict: Hold — the company is real, but the wallet isn't theirs.

- Johnson Matthey PLC is registered and active [Counterparty Check]
- The wallet has no link to that company [Wallet Risk Screener]
- A news story from March mentions a dispute

Why: Counterparty Check says the company is clean, but Wallet Risk Screener found the wallet belongs to someone else.

Draft update: Please confirm your wallet.`;

describe('parseAnswer', () => {
  it('reads the full shape', () => {
    const a = parseAnswer(FULL)!;
    expect(a.verdict).toBe('hold');
    expect(a.sentence).toBe("the company is real, but the wallet isn't theirs.");
    expect(a.findings).toEqual([
      { text: 'Johnson Matthey PLC is registered and active', source: 'Counterparty Check' },
      { text: 'The wallet has no link to that company', source: 'Wallet Risk Screener' },
      { text: 'A news story from March mentions a dispute', source: null },
    ]);
    expect(a.why).toMatch(/^Counterparty Check says/);
    expect(a.rest).toBe('Draft update: Please confirm your wallet.');
  });
  it('reads each verdict, with bold or heading marks around it', () => {
    expect(parseAnswer('Verdict: Clear. Nothing found.')?.verdict).toBe('clear');
    expect(parseAnswer('**Verdict: Stop** — sanctioned.')?.verdict).toBe('stop');
    expect(parseAnswer('## Verdict: HOLD')?.verdict).toBe('hold');
  });
  it('a verdict alone is still a card', () => {
    expect(parseAnswer('Verdict: Clear')).toEqual({ verdict: 'clear', sentence: '', findings: [], why: null, rest: '' });
  });
  it('a verdict with findings and no Why has no why box', () => {
    const a = parseAnswer('Verdict: Clear — fine.\n- All good [Counterparty Check]')!;
    expect(a.findings).toHaveLength(1);
    expect(a.why).toBeNull();
  });
  it('plain text and answers that only mention a verdict are not cards', () => {
    expect(parseAnswer('Johnson Matthey PLC is a registered UK company.')).toBeNull();
    expect(parseAnswer('The verdict: Clear is what I would say.')).toBeNull();
    expect(parseAnswer('')).toBeNull();
    expect(parseAnswer('Verdict: Maybe')).toBeNull();
  });
  it('joins a wrapped finding line and keeps its source', () => {
    const a = parseAnswer('Verdict: Hold\n- The company was founded in 1817 and is\n  still trading [Counterparty Check]')!;
    expect(a.findings[0]).toEqual({ text: 'The company was founded in 1817 and is still trading', source: 'Counterparty Check' });
  });
});

describe('sealFor', () => {
  const receipt = (over: Partial<SourceReceipt> = {}): SourceReceipt => ({ source: 'Counterparty Check', provider: 'AirnodeHub', operation: 'x', verified: true, signedAt: null, dataUpdatedAt: null, checkedAt: null, amountUsd: null, paidBy: 'assistant', paymentRecorded: true, freshness: 'current', ...over });
  it('gives a seal only for a verified receipt from that source', () => {
    expect(sealFor('Counterparty Check', [receipt()])).not.toBeNull();
    expect(sealFor('counterparty  check', [receipt()])).not.toBeNull();
    expect(sealFor('Counterparty Check', [receipt({ verified: false })])).toBeNull();
    expect(sealFor('Counterparty Check', [receipt({ freshness: 'unverified' })])).toBeNull();
    expect(sealFor('Wallet Risk Screener', [receipt()])).toBeNull();
    expect(sealFor('Counterparty Check', [])).toBeNull();
    expect(sealFor('Counterparty Check', undefined)).toBeNull();
    expect(sealFor(null, [receipt()])).toBeNull();
  });
});

describe('markdown', () => {
  it('reads headings, paragraphs, lists and code', () => {
    const blocks = parseMarkdown('# Title\n\nSome **bold** text.\n\n- one\n- two\n\n1. a\n2. b\n\n```\ncode\n```');
    expect(blocks.map((b) => b.t)).toEqual(['h', 'p', 'ul', 'ol', 'code']);
    expect(blocks[2]).toMatchObject({ t: 'ul', items: [[{ t: 'text', v: 'one' }], [{ t: 'text', v: 'two' }]] });
  });
  it('reads inline marks and only safe links', () => {
    expect(parseInline('a **b** `c` *d*')).toEqual([
      { t: 'text', v: 'a ' },
      { t: 'strong', c: [{ t: 'text', v: 'b' }] },
      { t: 'text', v: ' ' },
      { t: 'code', v: 'c' },
      { t: 'text', v: ' ' },
      { t: 'em', c: [{ t: 'text', v: 'd' }] },
    ]);
    expect(parseInline('[ok](https://example.com)')[0]).toMatchObject({ t: 'link', href: 'https://example.com' });
    expect(parseInline('[bad](javascript:alert(1))')).toEqual([{ t: 'text', v: '[bad](javascript:alert(1))' }]);
  });
  it('never makes HTML: tags stay text', () => {
    expect(parseMarkdown('<script>alert(1)</script>')).toEqual([{ t: 'p', c: [{ t: 'text', v: '<script>alert(1)</script>' }] }]);
  });
  it('plain sentences are not markdown; marked-up text is', () => {
    expect(hasMarkdown('Johnson Matthey PLC is a registered UK company. I would go ahead.')).toBe(false);
    expect(hasMarkdown('The wallet looks fine.\n\n- one\n- two')).toBe(true);
    expect(hasMarkdown('This is **important**')).toBe(true);
  });
});
