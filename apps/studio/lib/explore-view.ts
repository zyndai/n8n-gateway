// What an Explore card says about itself, in plain words. Pure, so it is tested without a browser.
import type { ExploreCard } from './contracts';
import { copy } from './copy';
import { formatUsd } from './format';

/** "Made by @priya", "Yours", or "On the Zynd network" for something Studio did not make. */
export function whoLine(c: Pick<ExploreCard, 'studio' | 'maker' | 'mine'>): string {
  if (c.mine) return copy.explore.yours;
  if (c.studio && c.maker) return copy.explore.madeBy(c.maker);
  return copy.explore.onNetwork;
}

/** The use count, only when Studio knows one. Never "0 uses" for an agent Studio has no record of. */
export function hiresLine(c: Pick<ExploreCard, 'studio' | 'hires'>): string | null {
  return c.studio && c.hires !== null ? copy.explore.hires(c.hires) : null;
}

export const priceLine = (c: Pick<ExploreCard, 'priceUsd'>): string => copy.explore.perUse(formatUsd(c.priceUsd));
