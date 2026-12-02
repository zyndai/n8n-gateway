'use client';

// Overview (docs/DEVELOPER_PORTAL_PLAN.md, P2.2): the n8n account, the steps to a first call (each ticked from real data),
// and the last seven days at a glance.
import Link from 'next/link';
import { DevHeader, Stat } from '@/components/developer/dev-ui';
import { N8nAccess } from '@/components/developer/n8n-access';
import { Check } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { dev } from '@/lib/copy-dev';
import { useAgents, useKeys, useN8nAccess, useUsage } from '@/lib/developer-client';
import { formatUsd } from '@/lib/format';
import { cn } from '@/lib/utils';

const o = dev.overview;

export function OverviewPanel() {
  const { data: access } = useN8nAccess();
  const { data: keys } = useKeys();
  const { data: agents } = useAgents();
  const { data: usage } = useUsage(7);
  const { data: allTime } = useUsage(90);

  const calls = (usage?.series ?? []).reduce((a, d) => a + d.calls, 0);
  const completed = (usage?.series ?? []).reduce((a, d) => a + d.completed, 0);
  const failed = (usage?.series ?? []).reduce((a, d) => a + d.failed, 0);
  const earned = (usage?.series ?? []).reduce((a, d) => a + Number(d.revenueUsd), 0);
  const live = (agents ?? []).filter((x) => x.status === 'ACTIVE').length;

  // Each step is ticked only from something that can be seen. `undefined` while the data is still loading.
  const steps: { id: keyof typeof o.checklist.steps; href: string; done: boolean | undefined }[] = [
    { id: 'key', href: '/developer/keys', done: keys ? keys.some((k) => !k.revokedAt) : undefined },
    { id: 'n8n', href: '/developer/n8n', done: access ? access.state === 'ready' || access.state === 'linked_external' : undefined },
    { id: 'agent', href: '/developer/agents', done: agents ? agents.length > 0 : undefined },
    { id: 'live', href: '/developer/docs', done: agents ? live > 0 : undefined },
    { id: 'call', href: '/developer/calls', done: allTime ? allTime.series.some((d) => d.calls > 0) : undefined },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const firstOpen = steps.findIndex((s) => s.done === false);

  return (
    <>
      <DevHeader title={o.title} subtitle={o.subtitle} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          <section aria-labelledby="week" className="space-y-2">
            <h2 id="week" className="text-title">
              {o.last7}
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label={o.stats.calls} value={usage ? calls.toLocaleString('en-US') : '—'} />
              <Stat label={o.stats.success} value={usage && completed + failed > 0 ? `${Math.round((completed / (completed + failed)) * 100)}%` : '—'} />
              <Stat label={o.stats.earned} value={usage ? formatUsd(earned) : '—'} />
              <Stat label={o.stats.agents} value={agents ? live : '—'} />
            </dl>
          </section>

          <section aria-labelledby="checklist" className="rounded-card border border-border bg-card p-5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="checklist" className="text-title">
                {o.checklist.title}
              </h2>
              <span className="text-small text-muted-foreground tabular-nums">{o.checklist.done(doneCount, steps.length)}</span>
            </div>
            <ol className="space-y-3">
              {steps.map((s, i) => {
                const c = o.checklist.steps[s.id];
                return (
                  <li key={s.id} className="flex items-start gap-3">
                    <span
                      className={cn('mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-caption font-semibold', s.done ? 'border-mint bg-mint-soft text-mint-ink' : 'border-border text-muted-foreground')}
                      aria-hidden
                    >
                      {s.done ? <Check className="size-3" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-small font-medium', s.done && 'text-muted-foreground')}>
                        {c.title}
                        <span className="sr-only">{s.done ? ' (done)' : ' (to do)'}</span>
                      </p>
                      {s.done ? null : <p className="text-small text-muted-foreground">{c.body}</p>}
                    </div>
                    {s.done === false && i === firstOpen ? (
                      <Button asChild size="xs">
                        <Link href={s.href}>{c.cta}</Link>
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
        <N8nAccess compact />
      </div>
    </>
  );
}
