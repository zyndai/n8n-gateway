// The inbox groups: a held answer is never "Needs you", and handled items are Done.
import { describe, expect, it } from 'vitest';
import { groupInbox } from '../components/review-card';
import { receiptSubtitle, receiptText } from '../components/receipt-details';
import { heldItem, receiptCurrent, receiptStale, reviewItem } from './fixtures/contracts/receipts';

describe('groupInbox', () => {
  it('splits open review items, held items and handled items', () => {
    const g = groupInbox([reviewItem, heldItem, { ...reviewItem, id: 'x', state: 'approved' }, { ...reviewItem, id: 'y', state: 'dismissed' }, { ...heldItem, id: 'z', state: 'dismissed' }]);
    expect(g.needsYou.map((i) => i.id)).toEqual([reviewItem.id]);
    expect(g.held.map((i) => i.id)).toEqual([heldItem.id]);
    expect(g.done.map((i) => i.id)).toEqual(['x', 'y', 'z']);
  });
  it('an empty inbox is three empty groups', () => {
    expect(groupInbox([])).toEqual({ needsYou: [], held: [], done: [] });
  });
});

describe('receipts in words', () => {
  const now = Date.parse(receiptCurrent.signedAt as string) + 2 * 60_000;
  it('says when it was signed and whose balance paid, in dollars', () => {
    expect(receiptSubtitle(receiptCurrent, 'Flight Watch', now)).toBe("Signed 2 minutes ago · $0.05 from Flight Watch's balance");
    expect(receiptSubtitle({ ...receiptCurrent, paidBy: 'you' }, 'Flight Watch', now)).toMatch(/\$0\.05 from your balance/);
    expect(receiptSubtitle({ ...receiptCurrent, amountUsd: null }, 'Flight Watch', now)).toMatch(/Free/);
  });
  it('the downloadable receipt holds the same facts and nothing technical', () => {
    const text = receiptText(receiptStale, 'Flight Watch');
    expect(text).toMatch(/Flight status · AirnodeHub/);
    expect(text).toMatch(/Stale/);
    expect(text).not.toMatch(/0x|zns:|signature|hash/i);
  });
});
