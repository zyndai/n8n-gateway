'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

const DURATION = 900;
const QUERY = '(prefers-reduced-motion: reduce)';

const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia(QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

/** True when the person asked for less motion. The server assumes not, and the number there is the final one anyway. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/**
 * A number that counts up from zero when `active` becomes true (the Overview is shown). The server renders the final value,
 * so without scripts, or with reduced motion, the number is simply there. `delay` lines it up with the card's own reveal.
 */
export function useCountUp(value: number, active: boolean, delay = 0): number {
  const reduced = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active || reduced) return;
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / DURATION);
      setProgress(1 - Math.pow(1 - t, 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    const timer = window.setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      setProgress(0); // the next time it is shown, it counts up again
    };
  }, [active, reduced, delay]);

  return active && !reduced ? value * progress : value;
}
