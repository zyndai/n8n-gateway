import type { Metadata } from 'next';
import { PageFrame } from '@/components/page-frame';
import { ReviewCard } from '@/components/review-card';
import { copy } from '@/lib/copy';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.review.title };
export const dynamic = 'force-dynamic';

/** The whole inbox: Needs you, Held and Done. It only checks that you are signed in; the card reads the browser's data cache. */
export default async function ReviewPage() {
  await requireGuidedSession('/review');
  return (
    <PageFrame narrow className="space-y-6">
      <div>
        <h1 className="text-heading">{copy.review.title}</h1>
        <p className="mt-1 text-body text-muted-foreground">{copy.review.subtitle}</p>
      </div>
      <ReviewCard />
    </PageFrame>
  );
}
