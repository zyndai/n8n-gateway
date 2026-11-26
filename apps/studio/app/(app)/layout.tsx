import { AppShell } from '@/components/ds';
import { AppSidebar } from '@/components/app-sidebar';
import { ToolbarEnd, ToolbarStart } from '@/components/app-toolbar';
import { PassportProvider } from '@/components/passport-provider';
import { copy } from '@/lib/copy';
import { listAgents } from '@/lib/data';
import { isPreview } from '@/lib/env';
import { requireGuidedSession } from '@/lib/session';
import { readinessOf } from '@/lib/status';
import { getStore } from '@/lib/store/server';

/** The guided app: only an account that chose Guided and finished setup gets in (the others are routed by their stage). */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireGuidedSession();
  const store = getStore();
  const preview = isPreview();
  // The list is cached for a few seconds per person: moving between pages does not read it again.
  const agents = await listAgents(session).catch(() => []);
  const purposes = store.assistants.listFor(session.uid);
  const promo = agents.find((a) => a.hasWorkflow && a.status === 'draft') ?? null;

  return (
    <PassportProvider
      owner={{ name: session.name || session.handle, handle: session.handle, zyndId: session.did }}
      initial={store.identity.overview(session.uid)}
      assistants={agents.map((a) => ({ id: a.id, name: a.name, published: a.entityId !== null, purpose: purposes[a.id] ?? null }))}
      preview={preview}
    >
      <AppShell
        toolbarStart={<ToolbarStart />}
        toolbarEnd={<ToolbarEnd needsReview={store.inbox.countOpen(session.uid)} handle={session.handle} preview={preview} />}
        banner={preview ? <div className="bg-track py-1 text-center text-xs text-foreground">{copy.preview.banner}</div> : null}
        sidebar={
          <AppSidebar
            viewer={{ name: session.name || session.handle, handle: session.handle }}
            assistants={agents.map((a) => ({ id: a.id, name: a.name, readiness: readinessOf(a).readiness }))}
            needsReview={store.inbox.countOpen(session.uid)}
            promo={promo ? { id: promo.id, name: promo.name } : null}
            preview={preview}
          />
        }
      >
        {children}
      </AppShell>
    </PassportProvider>
  );
}
