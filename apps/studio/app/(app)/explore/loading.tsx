import { ExploreGridSkeleton } from '@/components/explore-content';
import { PageFrame } from '@/components/page-frame';

export default function Loading() {
  return (
    <PageFrame className="space-y-6">
      <ExploreGridSkeleton />
    </PageFrame>
  );
}
