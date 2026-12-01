'use client';

// The one timeline (C23): runs, hires, money in, approvals, memory changes and passport checks, newest first and grouped by day,
// each with the stamp that goes with it (signed, sealed, checked). Replaces the sample activity log in Overview.
import { useId } from 'react';
import { Activity, ArrowDown, ArrowUpRight, BadgeCheck, BookOpenCheck, Bot, Check, Compass, FileText, Flag, ShieldCheck } from '@/components/icons';
import { SampleBadge } from '@/components/ds';
import { groupByDay } from '@/lib/activity-feed';
import type { ActivityItemView, FeedKind, FeedStamp } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/format';
import { useActivityFeed, useQueryEnv } from '@/lib/queries';
import { cn } from '@/lib/utils';

const c = copy.home.timeline;
const ICON: Record<FeedKind, typeof Bot> = { run: Bot, hire: ArrowUpRight, approval: FileText, memory: BookOpenCheck, identity: ShieldCheck, publish: Compass, report: Flag, incoming: ArrowDown, other: Activity };
const STAMP_ICON: Record<FeedStamp, typeof Check> = { signed: ShieldCheck, sealed: BadgeCheck, checked: Check };
const TONE = { ok: 'text-mint-ink', held: 'text-orange-ink', failed: 'text-pink-ink', neutral: 'text-muted-foreground' } as const;

function Stamp({ stamp }: { stamp: FeedStamp }) {
  const Icon = STAMP_ICON[stamp];
  return (
    <span title={c.stamp[stamp]} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-mint-soft px-1.5 py-0.5 text-caption font-semibold text-mint-ink" data-stamp={stamp}>
      <Icon className="size-3" aria-hidden />
      {copy.feed.stamps[stamp]}
      <span className="sr-only">: {c.stamp[stamp]}</span>
    </span>
  );
}

export function TimelineRows({ items, now }: { items: readonly ActivityItemView[]; now?: Date }) {
  const days = groupByDay(items, now);
  return (
    <div className="flex flex-col gap-5">
      {days.map((d) => (
        <section key={d.label} aria-label={d.label}>
          <h3 className="mb-2 text-small font-medium text-muted-foreground">{d.label}</h3>
          <ol className="relative flex flex-col">
            <span aria-hidden className="absolute top-3 bottom-3 left-[15px] w-px bg-border" />
            {d.items.map((it) => {
              const Icon = ICON[it.kind] ?? Activity;
              return (
                <li key={it.id} className="relative flex items-start gap-3 py-2" data-kind={it.kind}>
                  <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body">
                      <span className="min-w-0">{it.title}</span>
                      {it.stamp ? <Stamp stamp={it.stamp} /> : null}
                    </p>
                    <p className="text-small text-muted-foreground">
                      {it.source === 'other' ? c.other : c.you} · {timeAgo(it.at)}
                    </p>
                  </div>
                  {it.meta ? <span className={cn('shrink-0 text-small font-medium tabular-nums', TONE[it.tone ?? 'neutral'])}>{it.meta}</span> : null}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

export function ActivityTimeline({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const q = useActivityFeed();
  const { mode } = useQueryEnv();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn('min-w-0 rounded-card border border-border bg-card p-5', className)} {...(style ? { style } : {})}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={headingId} className="text-title">
            {c.title}
          </h2>
          <p className="text-small text-muted-foreground">{c.subtitle}</p>
        </div>
        {mode === 'preview' ? <SampleBadge label={c.sample} /> : null}
      </div>
      {q.data === undefined ? (
        q.isError ? (
          <p role="alert" className="text-small text-muted-foreground">
            {c.failed}
          </p>
        ) : (
          <div className="h-24" aria-hidden />
        )
      ) : q.data.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-small text-muted-foreground">{c.empty}</p>
      ) : (
        <TimelineRows items={q.data} />
      )}
    </section>
  );
}
