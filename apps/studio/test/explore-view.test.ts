// C6: what a card says about itself, and the rule that staged things always carry the Demo data badge.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ExploreCardView } from '../components/explore-card';
import { DemoBadge } from '../components/ds/demo-badge';
import { IMPOSTOR, demoCards, demoEnabled, fakeListings, isDemo } from '../lib/demo';
import { hiresLine, priceLine, whoLine } from '../lib/explore-view';
import { SAMPLE_EXPLORE } from '../lib/sample';

vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: unknown }) => createElement('a', { href, ...rest }, children as never) }));

describe('whoLine / hiresLine', () => {
  it('says who made a Studio assistant, and that anything else is on the network', () => {
    expect(whoLine({ maker: 'priya', mine: false })).toBe('Made by @priya');
    expect(whoLine({ maker: 'priya', mine: true })).toBe('Yours');
    expect(whoLine({ maker: null, mine: false })).toBe('On the Zynd network');
  });
  it('shows a use count only when Studio knows one, and never "0" for what it has no record of', () => {
    expect(hiresLine({ studio: true, hires: 12 })).toBe('Hired 12 times');
    expect(hiresLine({ studio: true, hires: 1 })).toBe('Hired once');
    expect(hiresLine({ studio: false, hires: null })).toBeNull();
    expect(hiresLine({ studio: false, hires: 5 })).toBeNull();
  });
  it('writes the price as dollars, and says so when the price is only on its own page', () => {
    expect(priceLine({ priceUsd: '0.25' })).toBe('$0.25 per use');
    expect(priceLine({ priceUsd: '0.004' })).toBe('$0.0040 per use');
    expect(priceLine({ priceUsd: null })).toBe('Price on its page');
  });
});

describe('the Demo data rule', () => {
  it('nothing is staged unless the seed is on', () => {
    expect(demoEnabled({})).toBe(false);
    expect(demoCards({})).toEqual([]);
    expect(demoCards({ STUDIO_DEMO_SEED: '1' })).toEqual([IMPOSTOR]);
  });
  it('the example listings are all demo cards with distinct ids, in both kinds, and can be switched off', () => {
    const all = fakeListings({});
    expect(all.every((c) => c.demo === true && c.entityId.startsWith('demo:') && c.usable === false)).toBe(true);
    expect(new Set(all.map((c) => c.entityId)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.kind))).toEqual(new Set(['agent', 'service']));
    expect(fakeListings({ STUDIO_FAKE_LISTINGS: '0' })).toEqual([]);
  });
  it('a staged card is recognised, a real one is not', () => {
    expect(isDemo(IMPOSTOR)).toBe(true);
    expect(isDemo({ demo: 1 })).toBe(true);
    expect(isDemo(SAMPLE_EXPLORE[0])).toBe(false);
    expect(isDemo(null)).toBe(false);
  });
  it('every staged component renders the Demo data badge', () => {
    expect(renderToStaticMarkup(createElement(DemoBadge))).toContain('Demo data');
    const html = renderToStaticMarkup(createElement(ExploreCardView, { card: IMPOSTOR }));
    expect(html).toContain('Demo data');
    expect(renderToStaticMarkup(createElement(ExploreCardView, { card: SAMPLE_EXPLORE[0] as never }))).not.toContain('Demo data');
  });
});
