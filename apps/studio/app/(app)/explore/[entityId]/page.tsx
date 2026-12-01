import type { Metadata } from 'next';
import { ExploreProfileContent } from '@/components/explore-profile';
import { copy } from '@/lib/copy';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.explore.title };
export const dynamic = 'force-dynamic';

export default async function ExploreProfilePage({ params }: { params: Promise<{ entityId: string }> }) {
  const { entityId } = await params;
  await requireGuidedSession(`/explore/${entityId}`);
  return <ExploreProfileContent entityId={decodeURIComponent(entityId)} />;
}
