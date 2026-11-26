'use client';

// R7: what other businesses will see, the price, and a labelled illustration of a sale. It shows only what will be
// public (name, publisher, what they receive, an example answer, the price): never a client record, a chat or a receipt.
import { Share2 } from '@/components/icons';
import { PassportChip, SampleBadge, SectionCard } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import { PublishDialog } from '@/components/publish-dialog';
import { Button } from '@/components/ui/button';
import type { AssistantPurpose } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { SAMPLE_EARNINGS } from '@/lib/sample';
import type { Agent, BuilderMode } from '@/lib/types';

export function SharePreview({ agent, purpose, handle, mode }: { agent: Agent; purpose: AssistantPurpose | null; handle: string; mode: BuilderMode }) {
  const { ownerState, openAssistant } = usePassports();
  const c = copy.share;
  const e = SAMPLE_EARNINGS;
  const live = agent.status === 'live';
  return (
    <SectionCard id="listing" icon={Share2} title={c.title}>
      <div className="space-y-6">
        <p className="text-body text-muted-foreground">{c.intro}</p>

        <div className="rounded-lg border border-border p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-title">{agent.name}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-small text-muted-foreground">
                {c.publisher} @{handle}
                <PassportChip state={ownerState} />
              </p>
            </div>
            <div className="text-right">
              <p className="text-title tabular-nums">{formatUsd(agent.priceUsd ?? '0.10')}</p>
              <p className="text-small text-muted-foreground">
                {c.price} · {c.perUse}
              </p>
            </div>
          </div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-small text-muted-foreground">{c.receive}</dt>
              <dd className="text-body">{purpose?.reads ? `${purpose.reads}. ${agent.summary}` : agent.summary || c.receiveFallback}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-small text-muted-foreground">
                {c.sampleOutput}
                <SampleBadge />
              </dt>
              <dd className="text-body">{c.exampleAnswer}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg bg-muted p-5">
          <div className="flex items-center gap-2">
            <h3 className="text-body font-semibold">{c.earningsTitle}</h3>
            <SampleBadge />
          </div>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-body">
            <dt>{c.buyerPays}</dt>
            <dd className="text-right font-medium tabular-nums">{formatUsd(e.buyerUsd)}</dd>
            <dt className="text-muted-foreground">{c.specialist}</dt>
            <dd className="text-right tabular-nums text-muted-foreground">−{formatUsd(e.specialistUsd)}</dd>
            <dt className="text-muted-foreground">{c.platform}</dt>
            <dd className="text-right tabular-nums text-muted-foreground">−{formatUsd(e.platformUsd)}</dd>
            <dt className="border-t border-border pt-1.5 font-semibold">{c.youKeep}</dt>
            <dd className="border-t border-border pt-1.5 text-right font-semibold tabular-nums">{formatUsd(e.creatorUsd)}</dd>
          </dl>
          <p className="mt-3 text-small text-muted-foreground">{c.earningsNote}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {live ? (
            <>
              <p className="text-body font-medium text-mint-ink">{c.live}</p>
              <Button variant="outline" onClick={() => openAssistant(agent.id)}>
                {c.verifyAfter}
              </Button>
            </>
          ) : (
            <>
              <PublishDialog agent={agent} mode={mode} />
              <p className="text-small text-muted-foreground">{c.publishFirst}</p>
            </>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
