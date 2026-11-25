import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AgentTabs, type AssistantTab } from '@/components/agent-tabs';
import { PageFrame } from '@/components/page-frame';
import { StatusBadge } from '@/components/status-badge';
import { getAgent, readBalances, sampleActivity } from '@/lib/data';
import { appMode } from '@/lib/mode';
import { agentsFor } from '@/lib/services';
import { requireGuidedSession } from '@/lib/session';
import { getStore } from '@/lib/store/server';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const session = await requireGuidedSession(`/agents/${id}`);
  return { title: (await getAgent(session, id).catch(() => null))?.name ?? 'Assistant' };
}

const TABS: AssistantTab[] = ['overview', 'edit', 'activity', 'settings'];

export default async function AgentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const session = await requireGuidedSession(`/agents/${id}`);
  const mode = appMode();
  // The reads do not depend on each other, so they go out together: the page takes as long as the slowest one.
  // `null` means it could not be read.
  const [agent, activity, balances] = await Promise.all([
    getAgent(session, id),
    mode === 'preview' ? sampleActivity() : mode === 'live' ? agentsFor(session).activity(id).catch(() => null) : [],
    readBalances(session).catch(() => null),
  ]);
  // Only an assistant that is not in the person's list is "nothing here": when the list cannot be read, the error page says so.
  if (!agent) notFound();

  return (
    <PageFrame className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-doc-title">{agent.name}</h1>
            <StatusBadge status={agent.status} />
          </div>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{agent.summary}</p>
        </div>
      </div>
      <AgentTabs
        agent={agent}
        activity={activity}
        mode={mode}
        purpose={getStore().assistants.getFor(session.uid, id)}
        balance={balances?.byAssistant[id]}
        handle={session.handle}
        tab={TABS.includes(tab as AssistantTab) ? (tab as AssistantTab) : 'overview'}
      />
    </PageFrame>
  );
}
