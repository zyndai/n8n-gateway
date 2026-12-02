// What an Explore card says about itself, in plain words. Pure, so it is tested without a browser.
import type { ExploreCard } from './contracts';
import { copy } from './copy';
import { formatUsd } from './format';

/** Cards per page of Explore, and the most one request may ask for. Shared by the page and the server. */
export const EXPLORE_PAGE = 48;
export const EXPLORE_MAX = 240;

/** "Made by @priya" whenever the Gateway or the registry names a maker, "Yours", or "On the Zynd network". */
export function whoLine(c: Pick<ExploreCard, 'maker' | 'mine'>): string {
  if (c.mine) return copy.explore.yours;
  if (c.maker) return copy.explore.madeBy(c.maker);
  return copy.explore.onNetwork;
}

/** The use count, only when Studio knows one. Never "0 uses" for an agent Studio has no record of. */
export function hiresLine(c: Pick<ExploreCard, 'studio' | 'hires'>): string | null {
  return c.studio && c.hires !== null ? copy.explore.hires(c.hires) : null;
}

/** "$0.05 per use", or a plain note when the price is only on the listing's own card. */
export const priceLine = (c: Pick<ExploreCard, 'priceUsd'>): string => (c.priceUsd === null ? copy.explore.priceOnPage : copy.explore.perUse(formatUsd(c.priceUsd)));
