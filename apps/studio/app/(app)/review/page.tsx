import type { Metadata } from 'next';
import { PageFrame } from '@/components/page-frame';
import { ReviewCard } from '@/components/review-card';
import { copy } from '@/lib/copy';
import { isPreview } from '@/lib/env';
import { requireGuidedSession } from '@/lib/session';
import { getStore } from '@/lib/store/server';

export const metadata: Metadata = { title: copy.review.title };
export const dynamic = 'force-dynamic';

/** The whole inbox: Needs you, Held and Done. */
export default async function ReviewPage() {
  const session = await requireGuidedSession('/review');
  return (
    <PageFrame narrow className="space-y-6">
      <div>
        <h1 className="text-doc-title">{copy.review.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.review.subtitle}</p>
      </div>
      <ReviewCard initial={getStore().inbox.list(session.uid, 'all', 200)} preview={isPreview()} />
    </PageFrame>
  );
}
