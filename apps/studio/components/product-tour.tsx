'use client';

// The first-run walkthrough for guided accounts (driver.js). It starts by itself the first time a person reaches Home,
// and again whenever Home is opened with `?tour=1` (the "Take the tour" item in the account menu).
//
// Each step points at something on screen when it is visible. On a phone the sidebar is folded into the menu, so its
// steps collapse into one step on the menu button. A step whose target is missing shows as a centred card instead.
// "Seen" is a per-browser convenience (localStorage): if it cannot be stored, the tour simply may show again.
import 'driver.js/dist/driver.css';
import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { DriveStep } from 'driver.js';
import { copy } from '@/lib/copy';

const seenKey = (handle: string) => `studio.tour.v1:${handle}`;

function readSeen(handle: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(handle)) === '1';
  } catch {
    return false;
  }
}

function markSeen(handle: string): void {
  try {
    window.localStorage.setItem(seenKey(handle), '1');
  } catch {
    // Private window or blocked storage: nothing to keep.
  }
}

/** The first of the selectors that is on screen right now. */
function visible(...selectors: string[]): Element | undefined {
  for (const s of selectors) {
    for (const el of Array.from(document.querySelectorAll(s))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return undefined;
}

function buildSteps(): DriveStep[] {
  const t = copy.tour.steps;
  const side = 'aside[aria-label="Main"]';
  const sidebarShown = visible(side) !== undefined;
  const step = (text: { title: string; body: string }, element?: Element): DriveStep => ({
    element,
    popover: { title: text.title, description: text.body },
  });

  const steps: DriveStep[] = [
    step(t.welcome),
    step(t.ask, visible('[data-tour="ask"]')),
    step(t.views, visible('header [role="tablist"]', 'main [role="tablist"]')),
    step(t.create, visible('header a[href="/agents/new"]', `${side} a[href="/agents/new"]`)),
    step(t.review, visible('header a[href="/review"]')),
  ];

  if (sidebarShown) {
    const assistants = visible(`${side} a[href="/agents/new"]`)?.closest('section') ?? undefined;
    steps.push(
      step(t.assistants, assistants),
      step(t.explore, visible(`${side} a[href="/explore"]`)),
      step(t.notebook, visible(`${side} a[href="/notebook"]`)),
      step(t.profile, visible(`${side} [data-tour="profile"]`)),
    );
  } else {
    steps.push(step(t.menu, visible(`header button[aria-label="${copy.ds.openMenu}"]`)));
  }
  // Drop steps that lost their target, except the opening card, so nothing points at empty space.
  return steps.filter((s, i) => i === 0 || s.element !== undefined);
}

export function ProductTour({ handle }: { handle: string }) {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get('tour') === '1';

  useEffect(() => {
    if (path !== '/home') return;
    if (!asked && readSeen(handle)) return;
    let cancelled = false;
    let finished = false;
    let destroy: (() => void) | undefined;
    // Let Home's entrance animation settle first, so the highlight lands on the final positions.
    const timer = window.setTimeout(async () => {
      const { driver } = await import('driver.js');
      if (cancelled) return;
      const c = copy.tour;
      const tour = driver({
        steps: buildSteps(),
        showProgress: true,
        progressText: c.progress,
        nextBtnText: c.next,
        prevBtnText: c.back,
        doneBtnText: c.done,
        popoverClass: 'studio-tour',
        overlayColor: 'rgb(10 10 10)',
        overlayOpacity: 0.45,
        stagePadding: 6,
        stageRadius: 10,
        smoothScroll: true,
        allowClose: true,
        onDestroyed: () => {
          finished = true;
          markSeen(handle);
          if (asked) {
            const url = new URL(window.location.href);
            url.searchParams.delete('tour');
            router.replace(`${url.pathname}${url.search}`, { scroll: false });
          }
        },
      });
      destroy = () => tour.destroy();
      tour.drive();
    }, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (!finished) destroy?.();
    };
    // When `asked` flips back to false (the tour cleared `?tour=1`) it has been marked seen, so it does not start again.
  }, [path, handle, asked, router]);

  return null;
}
