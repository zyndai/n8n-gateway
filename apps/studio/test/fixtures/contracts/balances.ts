// P0 fixtures: balance views (DESIGN §6).
import type { BalanceView } from '@/lib/contracts';

const at = '2026-11-26T14:03:00.000Z';
export const FLIGHT_WATCH_ID = '6b1f2c7e-9d3a-4e51-8a2b-0c4d5e6f7a8b';

export const balancesOk: BalanceView = {
  you: { usd: '12.500000', state: 'ok', readAt: at },
  byAssistant: { [FLIGHT_WATCH_ID]: { usd: '1.950000', state: 'ok', readAt: at } },
};

/** A real zero is shown as $0.00. */
export const balancesZero: BalanceView = {
  you: { usd: '0.000000', state: 'ok', readAt: at },
  byAssistant: { [FLIGHT_WATCH_ID]: { usd: '0.000000', state: 'ok', readAt: at } },
};

/** The chain could not be read: never shown as $0.00. */
export const balancesUnavailable: BalanceView = {
  you: { usd: null, state: 'unavailable', readAt: at },
  byAssistant: { [FLIGHT_WATCH_ID]: { usd: null, state: 'unavailable', readAt: at } },
};
