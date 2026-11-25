// Balances in dollars (docs/studio/DESIGN.md §6, PRD R5). Pure: the Gateway's wallet read in, a BalanceView out.
// An unread balance is never $0.00: "couldn't load" and "none yet" are their own states.
import type { BalanceAmount, BalanceView } from './contracts';
import type { WalletView } from './gateway/client';
import { formatUsd } from './format';

const amount = (usd: string | null | undefined, now: string): BalanceAmount => ({ usd: usd ?? null, state: usd === null || usd === undefined ? 'unavailable' : 'ok', readAt: now });

/**
 * The owner's own balance and each assistant's own, from the Gateway's wallet view. `assistantIds` are the
 * person's assistants: one with no wallet yet reads as `none`, one whose chain read failed as `unavailable`.
 */
export function toBalanceView(wallet: WalletView, assistantIds: string[], now: string = new Date().toISOString()): BalanceView {
  const byId = new Map(wallet.listings.map((l) => [l.listingId, l.balanceUsd]));
  return {
    you: amount(wallet.payerBalanceUsd, now),
    byAssistant: Object.fromEntries(assistantIds.map((id) => [id, byId.has(id) ? amount(byId.get(id), now) : { usd: null, state: 'none' as const, readAt: now }])),
  };
}

/** The wallet could not be read at all (the Gateway or the chain is down): everything is "couldn't load". */
export function unavailableBalanceView(assistantIds: string[], now: string = new Date().toISOString()): BalanceView {
  const gone: BalanceAmount = { usd: null, state: 'unavailable', readAt: now };
  return { you: gone, byAssistant: Object.fromEntries(assistantIds.map((id) => [id, gone])) };
}

/** What a balance reads as on screen. `usd` is only set for a balance that was actually read. */
export function describeBalance(b: BalanceAmount): { state: BalanceAmount['state']; text: string; usd: string | null } {
  if (b.state === 'ok' && b.usd !== null && Number.isFinite(Number(b.usd))) return { state: 'ok', text: formatUsd(b.usd), usd: b.usd };
  if (b.state === 'none') return { state: 'none', text: 'No balance yet', usd: null };
  return { state: 'unavailable', text: "Couldn't load right now", usd: null };
}
