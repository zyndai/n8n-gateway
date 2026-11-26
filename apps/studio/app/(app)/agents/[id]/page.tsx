import type { Metadata } from 'next';
import { AgentContent } from '@/components/agent-content';
import { getAgent } from '@/lib/data';
import { appMode } from '@/lib/mode';
import { requireGuidedSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const session = await requireGuidedSession(`/agents/${id}`);
  return { title: (await getAgent(session, id).catch(() => null))?.name ?? 'Assistant' };
}

/** It only checks that you are signed in; the assistant, its balance and its activity are read from the browser's data cache. */
export default async function AgentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const session = await requireGuidedSession(`/agents/${id}`);
  return <AgentContent id={id} tab={tab} handle={session.handle} mode={appMode()} />;
}
