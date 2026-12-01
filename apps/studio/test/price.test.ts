// C16: about 2.5 times the helpers' cost, rounded up to $0.05; the numbers match the helpers' card prices.
import { describe, expect, it } from 'vitest';
import { earnAboutMicros, suggestPrice } from '../lib/builder/price';

describe('suggestPrice', () => {
  it('is 2.5 times the cost, rounded up to the next five cents', () => {
    expect(suggestPrice(80_000)).toBe('0.20'); // 0.08 x 2.5 = 0.20 exactly
    expect(suggestPrice(90_000)).toBe('0.25'); // 0.225 up to 0.25
    expect(suggestPrice(50_000)).toBe('0.15'); // 0.125 up to 0.15
    expect(suggestPrice(100_000)).toBe('0.25'); // 0.25 exactly
    expect(suggestPrice(1_000)).toBe('0.05'); // never below one step
    expect(suggestPrice(3_000_000)).toBe('7.50');
  });
  it('has nothing to suggest when the helpers cost nothing', () => {
    expect(suggestPrice(0)).toBeNull();
    expect(suggestPrice(-5)).toBeNull();
    expect(suggestPrice(Number.NaN)).toBeNull();
  });
  it('always earns the maker something on a cost it covered', () => {
    for (const cost of [10_000, 30_000, 50_000, 90_000, 250_000, 1_230_000]) {
      const price = Math.round(Number(suggestPrice(cost)) * 1_000_000);
      expect(price).toBeGreaterThan(cost);
      expect(earnAboutMicros(price, cost)).toBe(price - cost);
    }
  });
  it('never says the maker earns less than nothing', () => expect(earnAboutMicros(10_000, 50_000)).toBe(0));
});
