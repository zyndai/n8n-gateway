'use client';

import * as React from 'react';
import { playReveal, REVEAL_STEP_MS } from '@/lib/reveal';

const prefersReducedMotion = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * How many of `total` parts have appeared. It starts at 0 and counts up one part every 350 ms once `active`; under
 * reduced motion it jumps to the end. It does nothing until `active`, so nothing appears for a thing that failed.
 */
export function useReveal(total: number, active = true, stepMs: number = REVEAL_STEP_MS): number {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (!active) return;
    return playReveal(total, stepMs, setN, { reduced: prefersReducedMotion() });
  }, [total, active, stepMs]);
  return active ? n : 0;
}
