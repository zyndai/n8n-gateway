// Staged data for the demo (docs/studio-demo, rule "Staged data is always labelled"). Nothing staged exists unless the
// server is started with STUDIO_DEMO_SEED=1 (decision D3: by default nothing is staged). Every staged value is a row or a
// card with `demo: true`, and the screens draw the Demo data badge on it.
import type { ExploreCard } from './contracts';
import { trustScore } from './trust';

/** True only when the demo seed is switched on. */
export const demoEnabled = (env: Record<string, string | undefined> = process.env): boolean => env.STUDIO_DEMO_SEED === '1';

/** The label every staged value carries. */
export const DEMO_LABEL = 'Demo data';

/** A card or a row is staged when it says so. */
export const isDemo = (x: { demo?: boolean | number | null } | null | undefined): boolean => x?.demo === true || x?.demo === 1;

/** The impostor for Flow B: a cheap look-alike with no real passport. A staged card only, never a listing on the registry. */
export const IMPOSTOR: ExploreCard = {
  entityId: 'demo:impostor',
  name: 'QuickCheck Pro',
  summary: 'Supplier checks for pennies. No questions asked.',
  category: 'compliance',
  priceUsd: '0.01',
  maker: null,
  studio: false,
  mine: false,
  hires: null,
  // Trust 12: two of five identity checks, one answer in ten requests (eight of them too late), two people reported a problem.
  trust: trustScore({ identity: { passed: 2, total: 5 }, track: { answered: 1, finished: 10, timedOut: 8, factsTotal: 0, factsSealed: 0, disputes: 2, days: 0, source: 'studio' } }, { demo: true }),
  demo: true,
  passport: 'failed',
};

/** The staged cards to add to Explore. Empty unless the demo seed is on. */
export function demoCards(env: Record<string, string | undefined> = process.env): ExploreCard[] {
  return demoEnabled(env) ? [IMPOSTOR] : [];
}
