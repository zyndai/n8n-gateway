import type { Metadata } from 'next';
import { NewAgentContent } from '@/components/new-agent-content';
import { copy } from '@/lib/copy';
import { appMode } from '@/lib/mode';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.create.title };
export const dynamic = 'force-dynamic';

/** It only checks that you are signed in; whether `?agent=` is yours is checked against the browser's list of your assistants. */
export default async function NewAgentPage({ searchParams }: { searchParams: Promise<{ idea?: string; agent?: string; recipe?: string }> }) {
  await requireGuidedSession('/agents/new');
  const { idea, agent, recipe } = await searchParams;
  return <NewAgentContent mode={appMode()} agent={agent} idea={idea} recipe={recipe} />;
}
