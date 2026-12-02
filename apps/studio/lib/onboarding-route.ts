import type { AccountProfile } from './contracts';

/**
 * Where a person belongs for their onboarding state (docs/studio/DESIGN.md §2.1). A finished guided account goes
 * through setup, which seals the cookie and carries on to Home: the pages never assume the cookie is there.
 */
export function routeFor(p: AccountProfile): string {
  if (!p.experience) return '/welcome';
  if (p.experience === 'developer') return p.stage === 'done' ? '/developer' : '/welcome/name';
  return p.stage === 'done' ? '/auth/setup?next=%2Fhome' : '/welcome/name';
}
