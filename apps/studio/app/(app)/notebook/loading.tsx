import { RowsSkeleton } from '@/components/ds/skeletons';
import { PageFrame } from '@/components/page-frame';

export default function Loading() {
  return (
    <PageFrame narrow>
      <RowsSkeleton rows={5} />
    </PageFrame>
  );
}
