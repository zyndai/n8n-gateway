'use client';

// An assistant's page, read from the browser's data cache (docs/STUDIO_UX_PLAN.md, step 3a): the name, status and tabs show
// at once from the saved list; the balance (from the chain) and the activity fill in when they arrive.
import { notFound } from 'next/navigation';
import { AgentTabs, type AssistantTab } from '@/components/agent-tabs';
import { AssistantSkeleton } from '@/components/ds/skeletons';
import { PageFrame } from '@/components/page-frame';
import { StatusBadge } from '@/components/status-badge';
import { useAssistant, useBalances } from '@/lib/queries';
import type { BuilderMode } from '@/lib/types';

const TABS: AssistantTab[] = ['overview', 'edit', 'activity', 'built', 'settings'];

export function AgentContent({ id, tab, handle, mode }: { id: string; tab: string | undefined; handle: string; mode: BuilderMode }) {
  const { status, assistant } = useAssistant(id);
  const balances = useBalances();
  if (status === 'loading') return <AssistantSkeleton />;
  // The list could not be read: the error page says so (it is not "nothing here").
  if (status === 'error') throw new Error('The assistants could not be read');
  // Only an assistant that is not in the person's own, freshly read list is "nothing here".
  if (status === 'missing' || !assistant) notFound();

  return (
    <PageFrame className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-heading">{assistant.name}</h1>
            <StatusBadge status={assistant.status} />
          </div>
          <p className="max-w-2xl text-body text-muted-foreground">{assistant.summary}</p>
        </div>
      </div>
      <AgentTabs agent={assistant} mode={mode} balance={balances.data?.byAssistant[id]} handle={handle} tab={TABS.includes(tab as AssistantTab) ? (tab as AssistantTab) : 'overview'} />
    </PageFrame>
  );
}
