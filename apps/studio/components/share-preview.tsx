'use client';

// R7: what other businesses will see, the price, and a labelled illustration of a sale. It shows only what will be
// public (name, publisher, what they receive, an example answer, the price): never a client record, a chat or a receipt.
import { Share2 } from '@/components/icons';
import { AssistantAvatar, PassportChip, SampleBadge, SectionCard } from '@/components/ds';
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
  const total = Number(e.buyerUsd) || 1;
  const split = [
    { label: c.youKeep, usd: e.creatorUsd, color: 'bg-chart-4', strong: true },
    { label: c.specialist, usd: e.specialistUsd, color: 'bg-chart-1', strong: false },
    { label: c.platform, usd: e.platformUsd, color: 'bg-chart-2', strong: false },
  ];
  const pct = (usd: string) => Math.round((Number(usd) / total) * 100);
  const receive = purpose?.reads ? `${purpose.reads}. ${agent.summary}` : agent.summary || c.receiveFallback;

  return (
    <SectionCard id="listing" icon={Share2} title={c.title} bodyClassName="px-5 pb-5">
      <p className="max-w-2xl text-body text-muted-foreground">{c.intro}</p>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        {/* The listing, as a buyer sees it on the network. */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface lg:col-span-3">
          <header className="flex flex-wrap items-center gap-4 border-b border-border p-5">
            <AssistantAvatar />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-title">{agent.name}</h3>
              <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted-foreground">
                <span className="truncate">
                  {c.publisher} <span className="font-medium text-foreground">@{handle}</span>
                </span>
                <PassportChip state={ownerState} />
              </p>
            </div>
            <div className="shrink-0 rounded-lg border border-border bg-card px-3.5 py-2 text-right">
              <p className="text-title leading-none tabular-nums">{formatUsd(agent.priceUsd ?? '0.10')}</p>
              <p className="mt-1 text-small text-muted-foreground">{c.perUse}</p>
            </div>
          </header>

          <div className="grid flex-1 gap-5 p-5 md:grid-cols-2">
            <div className="min-w-0">
              <p className="text-small font-medium uppercase tracking-wide text-muted-foreground">{c.receive}</p>
              <p className="mt-2 text-body break-words">{receive}</p>
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-small font-medium uppercase tracking-wide text-muted-foreground">
                {c.sampleOutput}
                <SampleBadge />
              </p>
              <blockquote className="mt-2 rounded-md border-l-2 border-violet bg-muted px-3.5 py-2.5 font-mono text-small leading-relaxed break-words">
                {c.exampleAnswer}
              </blockquote>
            </div>
          </div>
        </article>

        {/* An illustration of one sale, split by who gets paid. */}
        <div className="flex min-w-0 flex-col rounded-lg border border-border bg-muted/50 p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-body font-semibold">{c.earningsTitle}</h3>
            <SampleBadge />
          </div>

          <div className="mt-4 flex items-baseline justify-between gap-3">
            <span className="text-small text-muted-foreground">{c.buyerPays}</span>
            <span className="text-display leading-none tabular-nums">{formatUsd(e.buyerUsd)}</span>
          </div>

          <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-track" role="img" aria-label={split.map((s) => `${s.label} ${pct(s.usd)}%`).join(', ')}>
            {split.map((s) => (
              <span key={s.label} className={`${s.color} h-full border-r-2 border-card last:border-r-0`} style={{ width: `${pct(s.usd)}%` }} />
            ))}
          </div>

          <ul className="mt-4 space-y-2.5">
            {split.map((s) => (
              <li key={s.label} className="flex items-center gap-3 text-body">
                <span className={`size-2.5 shrink-0 rounded-full ${s.color}`} aria-hidden />
                <span className={`min-w-0 flex-1 truncate ${s.strong ? 'font-semibold' : 'text-muted-foreground'}`}>{s.label}</span>
                <span className="w-10 text-right text-small tabular-nums text-muted-foreground">{pct(s.usd)}%</span>
                <span className={`w-14 text-right tabular-nums ${s.strong ? 'font-semibold' : 'text-muted-foreground'}`}>
                  {s.strong ? '' : '−'}
                  {formatUsd(s.usd)}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-auto pt-4 text-small text-muted-foreground">{c.earningsNote}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {live ? (
          <>
            <span className="inline-flex items-center gap-2 text-body font-medium text-mint-ink">
              <span className="size-2 rounded-full bg-mint" aria-hidden />
              {c.live}
            </span>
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
    </SectionCard>
  );
}
