'use client';

import { Briefcase } from '@/components/icons';
import { AssistantTile, CreateTile, SampleBadge, SectionCard, markerFor } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import type { BalanceAmount, Readiness } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';

export interface AssistantRow {
  id: string;
  name: string;
  readiness: Readiness;
  reason?: string;
  balance: BalanceAmount | undefined;
  /** The balance has not been read yet (it comes from the chain, after the page shows). */
  balanceLoading?: boolean;
}

/** "Your assistants": a tile each (opens the chat), with its own balance and a shortcut to its passport. */
export function AssistantsCard({ assistants }: { assistants: AssistantRow[] }) {
  const { openAssistant } = usePassports();
  const t = copy.home.assistants;
  return (
    <SectionCard icon={Briefcase} title={t.title}>
      <div className="flex flex-col gap-1">
        <CreateTile href="/agents/new" label={t.create} />
        {assistants.map((a) => {
          const bal = a.balanceLoading && !a.balance ? copy.ds.balance.loading : a.balance?.state === 'ok' ? formatUsd(a.balance.usd) : a.balance?.state === 'unavailable' ? copy.ds.balance.unavailable : copy.ds.balance.none;
          const subtitle = a.readiness === 'ready' ? t.ready(bal) : a.readiness === 'paused' ? t.paused(a.reason ?? '') : t.unfinished;
          return (
            <AssistantTile
              key={a.id}
              name={a.name}
              subtitle={subtitle}
              tone={markerFor(a.id)}
              href={a.readiness === 'unfinished' ? `/agents/new?agent=${encodeURIComponent(a.id)}` : `/chat/${encodeURIComponent(a.id)}`}
              muted={a.readiness !== 'ready'}
              onPassport={() => openAssistant(a.id)}
              passportLabel={t.passport(a.name)}
            />
          );
        })}
        {assistants.length === 0 ? <StarterExample /> : null}
      </div>
    </SectionCard>
  );
}

/** An empty workspace offers one example, clearly labelled, and the way to create it. */
function StarterExample() {
  const s = copy.home.starter;
  return (
    <a
      href={`/agents/new?idea=${encodeURIComponent(s.title)}`}
      className="mt-1 flex flex-col gap-1 rounded-lg border border-dashed border-border p-4 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-2">
        <span className="text-body font-semibold">{s.title}</span>
        <SampleBadge label={s.badge} />
      </span>
      <span className="text-small text-muted-foreground">{s.body}</span>
    </a>
  );
}
