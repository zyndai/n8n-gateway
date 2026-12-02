'use client';

// The signed-in app's frame: the sidebar, the toolbar and the passports. They read the assistants and the review count
// from the browser's data cache, so they change the moment an action changes the cache (a new assistant, an approved
// draft) and stay current through the background refreshes, without the page being rebuilt on the server.
import { Suspense, useMemo } from 'react';
import { ProductTour } from '@/components/product-tour';
import { AppShell } from '@/components/ds';
import { AppSidebar } from '@/components/app-sidebar';
import { ToolbarEnd, ToolbarStart } from '@/components/app-toolbar';
import { PassportProvider } from '@/components/passport-provider';
import { useAssistants, useReviewCount } from '@/lib/queries';
import { readinessOf } from '@/lib/status';

export function AppFrame({ owner, preview, banner, children }: { owner: { name: string; handle: string; zyndId: string; picture?: string | null; issuedAt?: string | null }; preview: boolean; banner: React.ReactNode; children: React.ReactNode }) {
  const { data: assistants } = useAssistants();
  const reviewCount = useReviewCount();
  const passportAssistants = useMemo(() => (assistants ?? []).map((a) => ({ id: a.id, name: a.name, published: a.entityId !== null, networkId: a.entityId, createdAt: a.createdAt, purpose: a.purpose })), [assistants]);
  const promo = assistants?.find((a) => a.hasWorkflow && a.status === 'draft') ?? null;

  return (
    <PassportProvider owner={owner} assistants={passportAssistants} preview={preview}>
      <AppShell
        toolbarStart={<ToolbarStart />}
        toolbarEnd={<ToolbarEnd needsReview={reviewCount} handle={owner.handle} preview={preview} />}
        banner={banner}
        sidebar={
          <AppSidebar
            viewer={{ name: owner.name, handle: owner.handle, zyndId: owner.zyndId }}
            assistants={assistants?.map((a) => ({ id: a.id, name: a.name, readiness: readinessOf(a).readiness }))}
            needsReview={reviewCount}
            promo={promo ? { id: promo.id, name: promo.name } : null}
            preview={preview}
          />
        }
      >
        {children}
      </AppShell>
      <Suspense fallback={null}>
        <ProductTour handle={owner.handle} />
      </Suspense>
    </PassportProvider>
  );
}
