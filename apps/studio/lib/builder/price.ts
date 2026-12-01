// What to charge (C16): about 2.5 times what the helpers cost, rounded UP to the next $0.05, so the maker earns something on
// every use. Studio works it out from the helpers' own card prices; the model's guess is no longer used. The person can
// change it in the Publish dialog.
export const PRICE_MARKUP_NUM = 5;
export const PRICE_MARKUP_DEN = 2;
export const PRICE_STEP_MICROS = 50_000;

/** The suggested price in dollars ("0.15"), or null when the helpers cost nothing and there is nothing to base one on. */
export function suggestPrice(costMicros: number): string | null {
  if (!Number.isFinite(costMicros) || costMicros <= 0) return null;
  const raw = (costMicros * PRICE_MARKUP_NUM) / PRICE_MARKUP_DEN;
  const micros = Math.ceil(raw / PRICE_STEP_MICROS - 1e-9) * PRICE_STEP_MICROS;
  return (micros / 1_000_000).toFixed(2);
}

/** What the maker keeps on one use, in micro-dollars, never below zero. */
export const earnAboutMicros = (priceMicros: number, costMicros: number): number => Math.max(0, Math.round(priceMicros) - Math.round(costMicros));
