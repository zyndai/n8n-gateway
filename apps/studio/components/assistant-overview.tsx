'use client';

import { BookOpenCheck, Gauge } from '@/components/icons';
import Link from 'next/link';
import { BalancePanel, PassportCard, SampleBadge, SectionCard } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import { SharePreview } from '@/components/share-preview';
import { Button } from '@/components/ui/button';
import type { AssistantPurpose, BalanceAmount } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { passportChecks, passportEvidence, passportExplanation } from '@/lib/passport';
import { SAMPLE_RELIABILITY } from '@/lib/sample';
import type { Agent, BuilderMode } from '@/lib/types';

/** The Overview tab: passport, what it does, its own balance, reliability (a labelled sample) and the preview to share it. */
export function AssistantOverview({ agent, purpose, balance, handle, mode }: { agent: Agent; purpose: AssistantPurpose | null; balance: BalanceAmount | undefined; handle: string; mode: BuilderMode }) {
  const { stateOf, resultOf, verifyAssistant } = usePassports();
  const p = copy.overview;
  const result = resultOf(agent.id);
  const rows: [string, string][] = [
    [p.purpose.reads, purpose?.reads ?? p.purpose.notSet],
    [p.purpose.rule, purpose?.rule ?? p.purpose.notSet],
    [p.purpose.asksBefore, purpose ? (purpose.asksBefore ?? p.purpose.never) : p.purpose.notSet],
  ];
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6">
        <PassportCard
          title={p.passportTitle}
          subtitle={agent.name}
          state={stateOf(agent.id)}
          explanation={stateOf(agent.id) === 'draft' && !result ? copy.passports.draftNote : passportExplanation('agent', result, handle)}
          checkedAt={result?.checkedAt ?? null}
          details={[{ label: copy.passports.ownerLabel, value: `@${handle}` }]}
          checks={passportChecks(result)}
          evidence={passportEvidence(result, { draftId: agent.id, ...(agent.entityId ? { networkId: agent.entityId } : {}) })}
          onVerify={() => void verifyAssistant(agent.id)}
        />
        <SectionCard icon={BookOpenCheck} title={p.purpose.title}>
          <dl className="grid gap-4 sm:grid-cols-3">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-small text-muted-foreground">{k}</dt>
                <dd className="text-body font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-body text-muted-foreground">{agent.summary}</p>
          {agent.hasWorkflow ? (
            <Button asChild variant="default" className="mt-4">
              <Link href={`/chat/${encodeURIComponent(agent.id)}`}>{p.ask}</Link>
            </Button>
          ) : null}
        </SectionCard>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <BalancePanel label={p.balance} amount={balance} />
        <SectionCard icon={Gauge} title={p.reliability.title}>
          <p className="text-body">{p.reliability.building}</p>
          <div className="mt-4 rounded-lg bg-muted p-4">
            <p className="flex items-center gap-2 text-small font-medium text-muted-foreground">
              {p.reliability.sampleHeading}
              <SampleBadge />
            </p>
            <p className="mt-1 text-body font-medium">{p.reliability.sampleLine(SAMPLE_RELIABILITY.percent, SAMPLE_RELIABILITY.onTime, SAMPLE_RELIABILITY.total)}</p>
            <p className="text-small text-muted-foreground">{p.reliability.held}</p>
            <p className="mt-2 text-small text-muted-foreground">{p.reliability.note}</p>
          </div>
        </SectionCard>
        <SharePreview agent={agent} purpose={purpose} handle={handle} mode={mode} />
      </div>
    </div>
  );
}
