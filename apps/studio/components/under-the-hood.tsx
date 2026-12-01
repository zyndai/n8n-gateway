'use client';

// "How it's built" (C17): the assistant's steps as the same simple blocks the builder drew while making it. Read only, and
// only what a person can use: step names, helper names and prices. No credentials, no IDs, no raw JSON.
import Link from 'next/link';
import { AgentBlueprint } from '@/components/agent-blueprint';
import { SectionCard } from '@/components/ds';
import { Bone } from '@/components/ds/skeletons';
import { Network } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { Part } from '@/lib/builder/events';
import { copy } from '@/lib/copy';
import type { ToolView } from '@/lib/network';
import { SAMPLE_NET_TOOLS } from '@/lib/sample';
import { useNetworkStart } from '@/lib/queries';
import type { BuilderMode } from '@/lib/types';

/** The standing steps every assistant has, with its own tools in the middle. All ready: this is how it is, not how it is being made. */
export function partsFromTools(tools: readonly ToolView[]): Part[] {
  const base = (kind: Part['kind']): Part => ({ id: kind, kind, state: 'ready' });
  return [
    base('network'),
    base('chat'),
    base('request'),
    base('brain'),
    ...tools.map((t): Part => ({ id: `tool:${t.name}`, kind: t.kind, label: t.name, ...(t.what ? { detail: t.what } : {}), ...(t.priceUsd ? { priceUsd: t.priceUsd } : {}), state: 'ready' })),
    base('answer'),
  ];
}

export function UnderTheHood({ agentId, mode, built }: { agentId: string; mode: BuilderMode; built: boolean }) {
  const t = copy.hood;
  const preview = mode === 'preview';
  const { data, isError } = useNetworkStart(agentId, { enabled: mode === 'live' && built, running: false });
  const tools = preview ? SAMPLE_NET_TOOLS : data?.tools;
  return (
    <SectionCard icon={Network} title={t.title}>
      <div className="space-y-4">
        <p className="text-body text-muted-foreground">{t.intro}</p>
        {!built && !preview ? (
          <p className="text-small text-muted-foreground">{t.notBuilt}</p>
        ) : isError && tools === undefined ? (
          <p className="text-small text-muted-foreground">{t.error}</p>
        ) : tools === undefined ? (
          <Bone className="h-48 w-full max-w-sm" />
        ) : (
          <div className="max-w-sm">
            <AgentBlueprint parts={partsFromTools(tools)} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <p className="text-small text-muted-foreground">{t.builders}</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/developer">{t.open}</Link>
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}
