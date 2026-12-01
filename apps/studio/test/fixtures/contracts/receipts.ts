// P0 fixtures: the browser-safe receipts and inbox items derived from a flight check (DESIGN §8).
import type { InboxItem, SourceReceipt } from '@/lib/contracts';
import { FLIGHT_WATCH_ID } from './balances';

export const receiptCurrent: SourceReceipt = {
  source: 'Flight status',
  provider: 'AirnodeHub',
  operation: 'flightStatusOnDate',
  verified: true,
  signedAt: '2026-07-07T14:02:00.000Z',
  dataUpdatedAt: '2026-07-07T13:55:00.000Z',
  checkedAt: '2026-07-07T14:01:58.000Z',
  amountUsd: '0.050000',
  paidBy: 'assistant',
  paymentRecorded: true,
  freshness: 'current',
};

export const receiptStale: SourceReceipt = { ...receiptCurrent, dataUpdatedAt: '2026-07-07T08:10:00.000Z', freshness: 'stale' };
export const receiptUnverified: SourceReceipt = { ...receiptCurrent, verified: false, freshness: 'unverified' };

const draft =
  'BA 117 (London Heathrow → New York JFK) on 7 July is delayed: now leaving 15:25 instead of 14:40 local time.\n\n' +
  'Draft update: "Hi Sam, a quick heads-up — your BA 117 flight today is running about 45 minutes late and now departs at 15:25. ' +
  'No action needed; I\'ll keep an eye on it and let you know if anything changes."';

export const reviewItem: InboxItem = {
  id: 'c0d1e2f3-0000-4000-8000-000000000001',
  assistantId: FLIGHT_WATCH_ID,
  assistantName: 'Flight Watch',
  runId: '214',
  kind: 'review',
  state: 'open',
  title: 'BA 117 on 7 Jul',
  reason: 'asks_before',
  draft,
  receipts: [receiptCurrent],
  createdAt: '2026-07-07T14:02:05.000Z',
  resolvedAt: null,
  approvedBy: null,
  signed: null,
};

export const heldItem: InboxItem = {
  ...reviewItem,
  id: 'c0d1e2f3-0000-4000-8000-000000000002',
  runId: '215',
  kind: 'held',
  reason: 'stale_source',
  receipts: [receiptStale],
};
