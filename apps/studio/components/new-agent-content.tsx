'use client';

import { BuilderSkeleton } from '@/components/ds/skeletons';
import { Builder } from '@/components/builder';
import { PageFrame } from '@/components/page-frame';
import { copy } from '@/lib/copy';
import { useAssistants } from '@/lib/queries';
import type { BuilderMode } from '@/lib/types';

/**
 * The builder page. An agent id in the address is only used when it is one of this person's own agents (the list the
 * browser keeps); every request it makes is checked against the person's own agents on the server again.
 */
export function NewAgentContent({ mode, agent, idea, recipe }: { mode: BuilderMode; agent: string | undefined; idea: string | undefined; recipe?: string | undefined }) {
  const assistants = useAssistants();
  const waiting = mode === 'live' && Boolean(agent) && assistants.data === undefined && !assistants.isError;
  if (waiting) return <BuilderSkeleton />;
  const agentId = mode === 'live' && agent ? assistants.data?.find((a) => a.id === agent)?.id : undefined;
  return (
    <PageFrame className="space-y-8">
      <header className="max-w-3xl space-y-2">
        <h1 className="text-heading">{copy.create.title}</h1>
        <p className="text-body text-muted-foreground">{copy.create.subtitle}</p>
      </header>
      <Builder mode={mode} {...(agentId ? { agentId } : {})} initialIdea={idea?.slice(0, 300)} {...(recipe ? { initialRecipe: recipe } : {})} />
    </PageFrame>
  );
}
