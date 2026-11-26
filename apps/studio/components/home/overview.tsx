'use client';

// Overview mode of Home (restyle): three KPI cards, Insights and Performance panels, the real review / assistants / balance
// cards, and the activity log. KPIs, charts, insights and the log are SAMPLE data (labelled as such); review, assistants and
// balance are real and arrive as props. Every piece reveals in sequence when the Overview is shown (see globals.css).
import { useId, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { ArrowRight, ArrowUpRight, ArrowDown } from '@/components/icons';
import { SampleBadge, markerBg, markerSoft } from '@/components/ds';
import { useCountUp } from '@/components/home/use-count-up';
import { useOverviewShown } from '@/components/home/home-switcher';
import { SegmentedControl } from '@/components/ui/segmented';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { ANALYTICS_RANGES, SAMPLE_ACTIVITY, SAMPLE_ASSISTANT_NAMES, getSampleAnalytics, type AnalyticsRange, type SampleStatus } from '@/lib/sample-analytics';
import { cn } from '@/lib/utils';

const o = copy.home.overview;
const integer = new Intl.NumberFormat('en-US');
const perRun = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 3 });
const usd = (cents: number) => formatUsd(cents / 100);
const pct = (v: number) => `${v.toFixed(1)}%`;
const change = (current: number, previous: number) => (previous ? ((current - previous) / previous) * 100 : 0);
const at = (i: number, d = 0) => ({ '--i': i, '--d': `${d}ms` }) as React.CSSProperties;
/** Fixed markers for the sample assistants, so the three colours are all in play. */
const SAMPLE_TONE = { supplier: 'violet', flight: 'gold', summary: 'cyan', address: 'violet' } as const;
const card = 'min-w-0 rounded-card border border-border bg-card';

export function Overview({ review, assistants, balance }: { review: React.ReactNode; assistants: React.ReactNode; balance: React.ReactNode }) {
  const month = getSampleAnalytics(30);
  return (
    <div className="flex flex-col gap-4 pt-5 pb-10">
      <div className="reveal-fade flex flex-wrap items-center gap-2" style={at(0)}>
        <SampleBadge label={o.sample} />
        <span className="text-small text-muted-foreground">{o.lastDays(30)}</span>
      </div>
      <Kpis month={month} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Insights month={month} />
        <Performance />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="reveal min-w-0" style={at(5)}>
          {review}
        </div>
        <div className="reveal flex min-w-0 flex-col gap-4" style={at(6)}>
          {assistants}
          {balance}
        </div>
      </div>
      <ActivityLog />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ KPI cards

type Month = ReturnType<typeof getSampleAnalytics>;

function ChangeChip({ value, unit = '%', preferred, className }: { value: number; unit?: string; preferred?: 'up' | 'down'; className?: string }) {
  const rounded = Number(value.toFixed(1));
  const dir = rounded > 0 ? 'up' : rounded < 0 ? 'down' : null;
  const tone = !preferred || !dir ? 'bg-track text-grey-ink' : dir === preferred ? 'bg-mint-soft text-mint-ink' : 'bg-gold-soft text-gold-ink';
  const Arrow = dir === 'down' ? ArrowDown : dir === 'up' ? ArrowUpRight : ArrowRight;
  return (
    <span className={cn('inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-caption font-semibold whitespace-nowrap tabular-nums', tone, className)}>
      <Arrow className="size-3" aria-hidden />
      {dir === 'up' ? '+' : ''}
      {rounded.toFixed(1)}
      {unit}
    </span>
  );
}

function Kpi({ index, label, accent, value, children, foot }: { index: number; label: string; accent: string; value: string; children: React.ReactNode; foot: React.ReactNode }) {
  return (
    <div className={cn(card, 'reveal flex flex-col p-5')} style={at(index)}>
      <div className="reveal-fade flex items-center gap-2 text-small font-medium text-muted-foreground" style={at(index, 120)}>
        <span aria-hidden className={cn('size-2.5 rounded-[3px]', accent)} />
        {label}
      </div>
      <div className="reveal-fade mt-3 text-display leading-none tabular-nums" style={at(index, 200)}>
        {value}
      </div>
      <div className="mt-5">{children}</div>
      <div className="reveal-fade mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted-foreground" style={at(index, 700)}>
        {foot}
      </div>
    </div>
  );
}

function Kpis({ month }: { month: Month }) {
  const shown = useOverviewShown();
  const { current, previous, series } = month;
  const runs = Math.round(useCountUp(current.runs, shown, 200));
  const rate = useCountUp(current.successRate, shown, 280);
  const spend = useCountUp(current.spend, shown, 360);
  const total = current.runs + previous.runs;
  const filled = Math.round((current.successRate / 100) * SEGMENTS);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Kpi
        index={1}
        label={o.kpi.runs}
        accent="bg-violet"
        value={integer.format(runs)}
        foot={
          <>
            <ChangeChip value={change(current.runs, previous.runs)} preferred="up" />
            {o.kpi.vsPrior(30)}
          </>
        }
      >
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-[4px]" role="img" aria-label={`${integer.format(current.runs)} / ${integer.format(previous.runs)}`}>
          <span className="grow-x block rounded-[3px] bg-violet" style={{ ...at(1, 300), width: `${(current.runs / total) * 100}%` }} />
          <span className="grow-x block flex-1 rounded-[3px] bg-violet-soft" style={at(1, 380)} />
        </div>
        <p className="reveal-fade mt-2 flex items-center gap-3 text-small text-muted-foreground" style={at(1, 600)}>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-violet" aria-hidden />{copy.home.overview.performance.current}</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-violet-soft" aria-hidden />{o.kpi.previous}</span>
        </p>
      </Kpi>
      <Kpi
        index={2}
        label={o.kpi.success}
        accent="bg-cyan"
        value={pct(rate)}
        foot={
          <>
            <ChangeChip value={current.successRate - previous.successRate} unit=" pp" preferred="up" />
            {o.kpi.vsPrior(30)}
          </>
        }
      >
        <div className="relative" role="img" aria-label={pct(current.successRate)}>
          <div className="flex gap-[3px]">
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <span key={i} className={cn('reveal-fade h-2.5 flex-1 rounded-[3px]', i < filled ? 'bg-cyan' : 'bg-cyan-soft')} style={at(2, 300 + i * 22)} />
            ))}
          </div>
          <span aria-hidden className="absolute -top-1.5 -bottom-1.5 w-0.5 rounded-full bg-foreground" style={{ left: `${(TARGET / 100) * 100}%` }} />
        </div>
        <p className="reveal-fade mt-2 text-small text-muted-foreground" style={at(2, 800)}>{o.kpi.target}</p>
      </Kpi>
      <Kpi
        index={3}
        label={o.kpi.spend}
        accent="bg-gold"
        value={usd(spend)}
        foot={
          <>
            <ChangeChip value={change(current.spend, previous.spend)} />
            {o.kpi.vsPrior(30)}
          </>
        }
      >
        <Sparkline values={series.map((p) => p.spend)} index={3} />
      </Kpi>
    </div>
  );
}

const SEGMENTS = 24;
const TARGET = 95;

/** A green line that draws from left to right, its area fading in beneath. */
function Sparkline({ values, index }: { values: number[]; index: number }) {
  const id = useId();
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - ((v - min) / span) * 24] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-14 w-full overflow-visible" role="img" aria-label={o.kpi.spend}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--mint)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--mint)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100 32 L0 32 Z`} fill={`url(#${id})`} className="reveal-fade" style={at(index, 900)} />
      <path d={line} pathLength={1} fill="none" stroke="var(--mint)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="trace" style={at(index, 300)} />
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ Insights

function Insights({ month }: { month: Month }) {
  const hours = Math.round(month.current.runs * 0.05);
  const i = o.insights;
  return (
    <section aria-labelledby="insights-title" className={cn(card, 'reveal relative flex flex-col gap-5 overflow-hidden p-5')} style={at(4)}>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-dots opacity-50 [mask-image:linear-gradient(to_left,black,transparent)]" />
      <div className="relative flex items-center justify-between gap-2">
        <h2 id="insights-title" className="text-title">{i.title}</h2>
        <SampleBadge label={o.sample} />
      </div>
      <ul className="relative flex flex-col gap-2.5">
        {i.lines.map((line, n) => (
          <li key={line} className="reveal flex items-start gap-2.5 text-body" style={at(0, 700 + n * 160)}>
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/60" />
            {line}
          </li>
        ))}
      </ul>
      <div className="relative mt-auto flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
        <div>
          <p className="text-small text-muted-foreground">{i.saved}</p>
          <p className="text-lead font-semibold tabular-nums">{i.savedValue(hours)}</p>
          <p className="text-small text-muted-foreground">{i.savedBody}</p>
        </div>
        <ul className="flex -space-x-2" aria-label={copy.home.assistants.title}>
          {(Object.keys(SAMPLE_ASSISTANT_NAMES) as (keyof typeof SAMPLE_ASSISTANT_NAMES)[]).map((id) => (
            <li key={id} title={SAMPLE_ASSISTANT_NAMES[id]} className={cn('inline-flex size-8 items-center justify-center rounded-full text-caption font-semibold ring-2 ring-surface', markerSoft[SAMPLE_TONE[id]])}>
              {SAMPLE_ASSISTANT_NAMES[id].slice(0, 1)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ Performance

function Performance() {
  const [range, setRange] = useState<AnalyticsRange>(30);
  const data = getSampleAnalytics(range);
  const { current, previous, series } = data;
  const p = o.performance;
  const columns = [
    { label: p.runs, value: integer.format(current.runs), delta: change(current.runs, previous.runs), preferred: 'up' as const, bar: 'bg-violet', width: Math.min(100, (current.runs / Math.max(previous.runs, current.runs)) * 100) },
    { label: p.spend, value: usd(current.spend), delta: change(current.spend, previous.spend), bar: 'bg-gold', width: Math.min(100, (current.spend / Math.max(previous.spend, current.spend)) * 100) },
    { label: p.perRun, value: perRun.format(current.costPerRun / 100), delta: change(current.costPerRun, previous.costPerRun), preferred: 'down' as const, bar: 'bg-cyan', width: Math.min(100, (current.costPerRun / Math.max(previous.costPerRun, current.costPerRun)) * 100) },
  ];
  return (
    <section aria-labelledby="perf-title" className={cn(card, 'reveal flex flex-col gap-5 p-5')} style={at(5)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="perf-title" className="text-title">{p.title}</h2>
        <SegmentedControl label={p.range} value={range} onChange={setRange} options={ANALYTICS_RANGES.map((v) => ({ value: v, label: p.days(v) }))} />
      </div>
      <dl className="grid grid-cols-1 divide-y divide-dashed divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {columns.map((c, i) => (
          <div key={`${c.label}-${range}`} className="flex flex-col gap-1.5 py-3 first:pt-0 sm:px-4 sm:py-0 sm:first:pl-0 sm:last:pr-0">
            <dt className="text-small text-muted-foreground">{c.label}</dt>
            <dd className="text-heading tabular-nums">{c.value}</dd>
            <dd>
              <ChangeChip value={c.delta} {...(c.preferred ? { preferred: c.preferred } : {})} />
            </dd>
            <dd className="mt-2 h-1 rounded-full bg-track" aria-hidden>
              <span className={cn('grow-x block h-full rounded-full', c.bar)} style={{ ...at(0, 500 + i * 100), width: `${c.width}%` }} />
            </dd>
          </div>
        ))}
      </dl>
      <figure className="reveal-fade" style={at(0, 800)} aria-label={p.trend(p.runs)}>
        <div className="h-36 w-full">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={48} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(v: string) => v.split(' –')[0] ?? v} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid var(--border)', fontSize: 12, boxShadow: 'none' }} />
              <Area type="monotone" dataKey="runs" name={p.current} stroke="var(--violet)" strokeWidth={2} fill="var(--violet-soft)" fillOpacity={0.6} isAnimationActive={false} />
              <Line type="monotone" dataKey="previousRuns" name={p.previous} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </figure>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ Activity log

const statusChip: Record<SampleStatus, string> = { done: 'bg-mint-soft text-mint-ink', running: 'bg-gold-soft text-gold-ink', waiting: 'bg-pink-soft text-pink-ink' };

function ActivityLog() {
  const l = o.log;
  const columns = [l.time, l.assistant, l.task, l.status, l.duration, l.cost];
  return (
    <section aria-labelledby="log-title" className={cn(card, 'reveal overflow-hidden')} style={at(7)}>
      <div className="flex items-center justify-between gap-2 px-5 py-4">
        <h2 id="log-title" className="text-title">{l.title}</h2>
        <SampleBadge label={o.sample} />
      </div>
      <div className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" tabIndex={0}>
        <table className="w-full min-w-[44rem] border-collapse text-small tabular-nums">
          <thead>
            <tr className="reveal-fade border-y border-border bg-track text-left text-muted-foreground" style={at(0, 700)}>
              {columns.map((c, i) => (
                <th key={c} scope="col" className={cn('px-4 py-2.5 font-medium', i > 0 && 'border-l border-border', i === 5 && 'text-right')}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SAMPLE_ACTIVITY.map((row, n) => (
              <tr key={row.id} className="reveal border-b border-border last:border-b-0 hover:bg-track/60" style={at(0, 780 + Math.min(n, 7) * 30)}>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{row.time}</td>
                <td className="border-l border-border px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className={cn('size-2.5 rounded-[3px]', markerBg[SAMPLE_TONE[row.assistant]])} />
                    {SAMPLE_ASSISTANT_NAMES[row.assistant]}
                  </span>
                </td>
                <td className="border-l border-border px-4 py-3">{row.task}</td>
                <td className="border-l border-border px-4 py-3">
                  <span className={cn('inline-flex rounded-md px-2 py-0.5 text-caption font-semibold', statusChip[row.status])}>{l[row.status]}</span>
                </td>
                <td className="border-l border-border px-4 py-3 whitespace-nowrap tabular-nums text-muted-foreground">{row.duration}</td>
                <td className="border-l border-border px-4 py-3 text-right whitespace-nowrap tabular-nums">{usd(row.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
