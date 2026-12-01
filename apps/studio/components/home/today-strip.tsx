'use client';

// Home's "Today" strip (C23), above the composer: money that came in and went out today, answers being worked on, drafts waiting,
// and one note from the notebook. Every figure is read from the network or from Studio's own record; a figure that could not be
// read says so instead of showing zero.
import Link from 'next/link';
import { useId } from 'react';
import { BookOpenCheck } from '@/components/icons';
import { DemoBadge, SampleBadge } from '@/components/ds';
import { useQueryEnv, useToday } from '@/lib/queries';
import type { TodayView } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { cn } from '@/lib/utils';

const t = copy.home.today;

// Hairlines between the tiles: a 2 x 2 grid while the strip is narrow, one row of four once it has room (its own width, not the window's).
const divider = ['', 'border-l', 'border-t @lg:border-t-0 @lg:border-l', 'border-l border-t @lg:border-t-0'];

function Tile({ index, label, value, muted, href, title }: { index: number; label: string; value: string; muted?: boolean; href?: string; title?: string }) {
  const cls = cn('mt-0.5 truncate text-small font-semibold tabular-nums @2xl:text-body', muted && 'font-medium text-muted-foreground');
  return (
    <div className={cn('min-w-0 border-border px-3 py-2.5 @2xl:px-4 @2xl:py-3', divider[index])}>
      <dt className="truncate text-caption text-muted-foreground">{label}</dt>
      <dd className={cls} title={title ?? value}>
        {href ? (
          <Link href={href} className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            {value}
          </Link>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

/** The strip itself, drawn from what was read (or a sample). */
export function TodayStripView({ data, sample, className }: { data: TodayView; sample?: boolean; className?: string }) {
  const headingId = useId();
  const money = (usd: string | null, sign: string) => (usd === null ? { value: '—', muted: true, title: t.unknown } : { value: `${Number(usd) > 0 ? sign : ''}${formatUsd(usd)}`, muted: Number(usd) === 0, title: undefined });
  const came = money(data.inUsd, '+');
  const paid = money(data.outUsd, '');
  return (
    <section aria-labelledby={headingId} className={className}>
      <div className="@container overflow-hidden rounded-card border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border bg-track px-3 py-2 @2xl:px-4">
          <h2 id={headingId} className="text-caption font-semibold tracking-wider text-muted-foreground uppercase">
            {t.title}
          </h2>
          {sample ? <SampleBadge label={t.sample} /> : null}
        </div>
        <dl className="grid grid-cols-2 @lg:grid-cols-4">
          <Tile index={0} label={t.came} value={came.value} muted={came.muted} {...(came.title ? { title: came.title } : {})} />
          <Tile index={1} label={t.paid} value={paid.value} muted={paid.muted} {...(paid.title ? { title: paid.title } : {})} />
          <Tile index={2} label={t.working} value={t.workingValue(data.working)} muted={data.working === 0} />
          <Tile index={3} label={t.waiting} value={t.waitingValue(data.waiting)} muted={data.waiting === 0} {...(data.waiting > 0 ? { href: '/review', title: t.openReview } : {})} />
        </dl>
      </div>
      {data.note ? (
        <Link href="/notebook" title={t.openNotebook} className="mt-2 flex items-start gap-2 rounded-lg px-1 py-1 text-small text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <BookOpenCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="min-w-0">
            <span className="font-medium">{t.noteLabel}: </span>
            {data.note.text}
          </span>
          {data.note.demo ? <DemoBadge className="shrink-0" /> : null}
        </Link>
      ) : null}
    </section>
  );
}

export function TodayStrip({ className }: { className?: string }) {
  const q = useToday();
  const { mode } = useQueryEnv();
  if (q.isError && q.data === undefined) return <p className={cn('text-center text-small text-muted-foreground', className)}>{t.failed}</p>;
  if (q.data === undefined) return <div className={cn('h-[132px] rounded-card border border-border bg-card sm:h-[96px]', className)} aria-hidden />;
  return <TodayStripView data={q.data} sample={mode === 'preview'} {...(className ? { className } : {})} />;
}
