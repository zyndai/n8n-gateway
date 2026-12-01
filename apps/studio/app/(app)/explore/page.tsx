import type { Metadata } from 'next';
import { ExploreContent } from '@/components/explore-content';
import { copy } from '@/lib/copy';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.explore.title };
export const dynamic = 'force-dynamic';

/** Explore only checks that you are signed in; the cards are read from the browser's data cache. */
export default async function ExplorePage() {
  await requireGuidedSession('/explore');
  return <ExploreContent />;
}
