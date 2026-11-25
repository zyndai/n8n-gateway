// Sample data for the design-system stories only (built from the P0 contract fixtures). Never used by the app.
import type { MentionOption } from '@/lib/contracts';
import { mentionOptions } from '@/lib/mention';
import { FLIGHT_WATCH_ID } from '@/test/fixtures/contracts/balances';

export { agentDraft, agentFailed, agentVerified, ownerUnavailable, ownerVerified } from '@/test/fixtures/contracts/identity';
export { balancesOk, balancesUnavailable, balancesZero, FLIGHT_WATCH_ID } from '@/test/fixtures/contracts/balances';
export { heldItem, receiptCurrent, receiptStale, reviewItem } from '@/test/fixtures/contracts/receipts';

export const OWNER = { name: 'Maya Rao', handle: 'maya-rao-x7k2' };

export const ASSISTANTS = [
  { id: FLIGHT_WATCH_ID, name: 'Flight Watch', readiness: 'ready' as const, subtitle: 'Ready • $1.95' },
  { id: '3c4d5e6f-1111-4a2b-9c8d-7e6f5a4b3c2d', name: 'Supplier check', readiness: 'paused' as const, reason: 'Paused by you. Resume it in Settings.', subtitle: 'Paused — by you' },
  { id: '8e9f0a1b-2222-4c3d-8e7f-6a5b4c3d2e1f', name: 'Invoice reader', readiness: 'unfinished' as const, reason: 'Not finished. Continue building it.', subtitle: 'Not finished — Continue building' },
];

export const MENTIONS: MentionOption[] = mentionOptions(ASSISTANTS);

export const MENTIONS_DUPLICATE: MentionOption[] = mentionOptions([
  ...ASSISTANTS,
  { id: '9a8b7c6d-3333-4e5f-8a9b-0c1d2e3f4a5b', name: 'Flight Watch', readiness: 'ready' as const },
]);

export const NOW = new Date('2026-07-07T14:05:00Z').toISOString();
