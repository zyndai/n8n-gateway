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

function Tile({ label, value, muted, href, title }: { label: string; value: string; muted?: boolean; href?: string; title?: string }) {
  const cls = cn('text-lead font-semibold tabular-nums', muted && 'text-muted-foreground');
  return (
    <div className="bg-card px-4 py-3">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className={cls} {...(title && !href ? { title } : {})}>
        {href ? (
          <Link href={href} {...(title ? { title } : {})} className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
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
      <div className="mb-2 flex items-center gap-2">
        <h2 id={headingId} className="text-small font-medium text-muted-foreground">
          {t.title}
        </h2>
        {sample ? <SampleBadge label={t.sample} /> : null}
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border md:grid-cols-4">
        <Tile label={t.came} value={came.value} muted={came.muted} {...(came.title ? { title: came.title } : {})} />
        <Tile label={t.paid} value={paid.value} muted={paid.muted} {...(paid.title ? { title: paid.title } : {})} />
        <Tile label={t.working} value={t.workingValue(data.working)} muted={data.working === 0} />
        <Tile label={t.waiting} value={t.waitingValue(data.waiting)} muted={data.waiting === 0} {...(data.waiting > 0 ? { href: '/review', title: t.openReview } : {})} />
      </dl>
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
  if (q.data === undefined) return <div className={cn('h-[88px] rounded-card border border-border bg-card', className)} aria-hidden />;
  return <TodayStripView data={q.data} sample={mode === 'preview'} {...(className ? { className } : {})} />;
}
