// A mandate as the browser sees it (C11).
import type { Mandate } from './store/mandates';
import { fromMicros } from './network';

export interface MandateView {
  listingId: string;
  targetEntity: string;
  /** The daily allowance, a decimal string. */
  dailyCapUsd: string;
  pages: ('about' | 'rules' | 'decisions' | 'suppliers')[];
  state: 'active' | 'paused' | 'revoked';
  signedAt: string;
  /** What has been spent today, a decimal string. */
  spentTodayUsd: string;
}

export const toMandateView = (m: Mandate, spentTodayMicros: number): MandateView => ({
  listingId: m.listingId,
  targetEntity: m.targetEntity,
  dailyCapUsd: fromMicros(m.dailyCapMicros),
  pages: m.pages,
  state: m.state,
  signedAt: m.signedAt,
  spentTodayUsd: fromMicros(spentTodayMicros),
});
