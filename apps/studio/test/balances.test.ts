// R5: balances in dollars. An unread balance is never $0.00, and nothing technical reaches the screen.
import { describe, expect, it } from 'vitest';
import { describeBalance, toBalanceView, unavailableBalanceView } from '../lib/balances';
import type { WalletView } from '../lib/gateway/client';
import { formatUsd } from '../lib/format';
import { balancesOk, balancesUnavailable, balancesZero, FLIGHT_WATCH_ID } from './fixtures/contracts/balances';

const NOW = '2026-11-26T14:02:00.000Z';
const wallet = (over: Partial<WalletView> = {}): WalletView => ({
  payer: '0x90eba483ad984DeC6F0416e23fe68F138a015583',
  payerBalanceUsd: '12.500000',
  listings: [{ listingId: 'a1', name: 'Flight Watch', address: '0xabc', balanceUsd: '1.950000' }],
  ...over,
});

describe('toBalanceView', () => {
  it('reads the owner and each assistant', () => {
    expect(toBalanceView(wallet(), ['a1'], NOW)).toEqual({
      you: { usd: '12.500000', state: 'ok', readAt: NOW },
      byAssistant: { a1: { usd: '1.950000', state: 'ok', readAt: NOW } },
    });
  });

  it('a successful read of zero is ok and $0.00, not unavailable', () => {
    const v = toBalanceView(wallet({ payerBalanceUsd: '0', listings: [{ listingId: 'a1', name: 'x', address: '0x', balanceUsd: '0.000000' }] }), ['a1'], NOW);
    expect(v.you).toMatchObject({ state: 'ok', usd: '0' });
    expect(describeBalance(v.you).text).toBe('$0.00');
    expect(describeBalance(v.byAssistant.a1!).text).toBe('$0.00');
  });

  it('a failed chain read is unavailable, for the owner and for an assistant, and never zero', () => {
    const v = toBalanceView(wallet({ payerBalanceUsd: null, listings: [{ listingId: 'a1', name: 'x', address: '0x', balanceUsd: null }] }), ['a1'], NOW);
    expect(v.you).toEqual({ usd: null, state: 'unavailable', readAt: NOW });
    expect(v.byAssistant.a1).toEqual({ usd: null, state: 'unavailable', readAt: NOW });
    expect(describeBalance(v.you).text).toBe("Couldn't load right now");
    expect(describeBalance(v.you).usd).toBeNull();
  });

  it('an assistant with no wallet yet is "none", not zero and not unavailable', () => {
    const v = toBalanceView(wallet(), ['a1', 'brand-new'], NOW);
    expect(v.byAssistant['brand-new']).toEqual({ usd: null, state: 'none', readAt: NOW });
    expect(describeBalance(v.byAssistant['brand-new']!)).toEqual({ state: 'none', text: 'No balance yet', usd: null });
  });

  it('only the person\'s own assistants appear (another developer\'s wallet entries are ignored)', () => {
    const v = toBalanceView(wallet({ listings: [{ listingId: 'a1', name: 'x', address: '0x', balanceUsd: '1' }, { listingId: 'stranger', name: 'y', address: '0x', balanceUsd: '99' }] }), ['a1'], NOW);
    expect(Object.keys(v.byAssistant)).toEqual(['a1']);
  });

  it('carries no address, chain or token: only dollars and states', () => {
    const text = JSON.stringify(toBalanceView(wallet(), ['a1'], NOW));
    expect(text).not.toMatch(/0x|aUSD|USDC|eip155|base/i);
  });
});

describe('unavailableBalanceView', () => {
  it('marks the owner and every assistant "couldn\'t load"', () => {
    expect(unavailableBalanceView(['a1', 'a2'], NOW)).toEqual({
      you: { usd: null, state: 'unavailable', readAt: NOW },
      byAssistant: { a1: { usd: null, state: 'unavailable', readAt: NOW }, a2: { usd: null, state: 'unavailable', readAt: NOW } },
    });
  });
});

describe('describeBalance and the contract fixtures', () => {
  it('formats dollars, with four decimals below one cent', () => {
    expect(describeBalance(balancesOk.you).text).toBe(formatUsd(balancesOk.you.usd));
    expect(formatUsd('0')).toBe('$0.00');
    expect(formatUsd('2')).toBe('$2.00');
    expect(formatUsd('12.5')).toBe('$12.50');
    expect(formatUsd('0.004')).toBe('$0.0040');
  });

  it('the fixtures behave as documented', () => {
    expect(describeBalance(balancesZero.you).text).toBe('$0.00');
    expect(describeBalance(balancesUnavailable.you).state).toBe('unavailable');
    expect(describeBalance(balancesOk.byAssistant[FLIGHT_WATCH_ID]!).state).toBe('ok');
  });

  it('a balance claiming ok with no number is treated as unavailable, never as zero', () => {
    expect(describeBalance({ state: 'ok', usd: null, readAt: NOW })).toMatchObject({ state: 'unavailable', usd: null });
    expect(describeBalance({ state: 'ok', usd: 'abc', readAt: NOW })).toMatchObject({ state: 'unavailable', usd: null });
  });
});
