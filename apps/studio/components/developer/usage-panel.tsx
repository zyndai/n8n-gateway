'use client';

// Usage (docs/DEVELOPER_PORTAL_PLAN.md, P2.5): calls per day and how they went, earnings, a table per agent, and what each key
// has spent against its cap. Reads the Gateway's daily analytics (inbound calls). The chart is described in words too.
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AgentFilter } from '@/components/developer/agent-filter';
import { DataTable, DevHeader, LoadError, SpendBar, Stat, Td } from '@/components/developer/dev-ui';
import { Bone, RowsSkeleton } from '@/components/ds/skeletons';
import { SegmentedControl } from '@/components/ui/segmented';
import { dev } from '@/lib/copy-dev';
import { useAgents, useKeys, useUsage } from '@/lib/developer-client';
import { formatUsd } from '@/lib/format';

const u = dev.usage;
const RANGES = [7, 30, 90] as const;
const percent = (n: number) => `${(n * 100).toFixed(n === 1 || n === 0 ? 0 : 1)}%`;
const shortDay = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}`;
};

export function UsagePanel() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [listingId, setListingId] = useState('');
  const { data: usage, error, refetch, isPending } = useUsage(days, listingId);
  const { data: agents } = useAgents();
  const { data: keys } = useKeys();

  const sum = (k: 'calls' | 'completed' | 'failed') => (usage?.series ?? []).reduce((a, d) => a + d[k], 0);
  const earned = (usage?.series ?? []).reduce((a, d) => a + Number(d.revenueUsd), 0);
  const finished = sum('completed') + sum('failed');
  const rate = finished === 0 ? null : sum('completed') / finished;
  const nameOf = (id: string | null) => (id ? (agents?.find((a) => a.id === id)?.name ?? id) : u.perAgent.deleted);

  return (
    <>
      <DevHeader
        title={u.title}
        subtitle={u.subtitle}
        actions={
          <>
            <AgentFilter value={listingId} onChange={setListingId} label={u.agent} allLabel={u.allAgents} />
            <SegmentedControl label={u.range} value={days} onChange={setDays} options={RANGES.map((v) => ({ value: v, label: u.days(v) }))} />
          </>
        }
      />
      {error && !usage ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isPending || !usage ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label={dev.loading}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Bone key={i} className="h-20 rounded-card" />
            ))}
          </div>
          <Bone className="h-64 rounded-card" />
        </div>
      ) : (
        <div className="space-y-4">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={u.stats.calls} value={sum('calls').toLocaleString('en-US')} />
            <Stat label={u.stats.success} value={rate === null ? '—' : percent(rate)} />
            <Stat label={u.stats.failed} value={sum('failed').toLocaleString('en-US')} />
            <Stat label={u.stats.earned} value={formatUsd(earned)} />
          </dl>

          <section aria-labelledby="usage-chart" className="rounded-card border border-border bg-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="usage-chart" className="text-title">
                {u.chart.calls}
              </h2>
              <ul className="flex items-center gap-4 text-caption text-muted-foreground">
                <li className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-violet" aria-hidden />
                  {u.chart.completed}
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-gold" aria-hidden />
                  {u.chart.failed}
                </li>
              </ul>
            </div>
            {sum('calls') === 0 ? (
              <p className="py-12 text-center text-small text-muted-foreground">{u.chart.empty}</p>
            ) : (
              <figure aria-label={`${u.chart.calls}: ${sum('calls')} (${u.days(days)})`}>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={usage.series} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={shortDay} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                      <Tooltip cursor={{ fill: 'var(--track)' }} labelFormatter={(l) => String(l)} contentStyle={{ borderRadius: 10, border: '1px solid var(--border)', fontSize: 12, boxShadow: 'none' }} />
                      <Bar dataKey="completed" name={u.chart.completed} stackId="calls" fill="var(--violet)" isAnimationActive={false} />
                      <Bar dataKey="failed" name={u.chart.failed} stackId="calls" fill="var(--gold)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </figure>
            )}
          </section>

          <section aria-labelledby="usage-agents" className="space-y-2">
            <h2 id="usage-agents" className="text-title">
              {u.perAgent.title}
            </h2>
            {usage.totals.length === 0 ? (
              <p className="rounded-card border border-dashed border-border px-4 py-6 text-center text-small text-muted-foreground">{u.chart.empty}</p>
            ) : (
              <DataTable label={u.perAgent.title} columns={[{ label: u.perAgent.agent }, { label: u.perAgent.calls }, { label: u.perAgent.completed }, { label: u.perAgent.failed }, { label: u.perAgent.rate }, { label: u.perAgent.earned }]}>
                {usage.totals.map((t) => (
                  <tr key={t.listingId ?? 'deleted'}>
                    <Td className="font-medium">{nameOf(t.listingId)}</Td>
                    <Td className="tabular-nums">{t.calls}</Td>
                    <Td className="tabular-nums">{t.completed}</Td>
                    <Td className="tabular-nums">{t.failed}</Td>
                    <Td className="tabular-nums">{t.errorRate === null ? '—' : percent(1 - t.errorRate)}</Td>
                    <Td className="tabular-nums">{formatUsd(t.revenueUsd)}</Td>
                  </tr>
                ))}
              </DataTable>
            )}
          </section>
        </div>
      )}

      <section aria-labelledby="usage-keys" className="mt-4 space-y-2">
        <div>
          <h2 id="usage-keys" className="text-title">
            {u.keys.title}
          </h2>
          <p className="text-small text-muted-foreground">{u.keys.body}</p>
        </div>
        {!keys ? (
          <RowsSkeleton rows={2} />
        ) : keys.filter((x) => !x.revokedAt).length === 0 ? (
          <p className="rounded-card border border-dashed border-border px-4 py-6 text-center text-small text-muted-foreground">{u.keys.empty}</p>
        ) : (
          <DataTable label={u.keys.title} columns={[{ label: u.keys.key }, { label: u.keys.requests, className: 'text-right' }, { label: u.keys.errors, className: 'text-right' }, { label: u.keys.limited, className: 'text-right' }, { label: u.keys.spend }]}>
            {keys
              .filter((x) => !x.revokedAt)
              .map((key) => {
                const count = usage?.keys?.find((k) => k.keyId === key.id);
                const cell = (n: number | undefined) => (usage?.keys === undefined ? <span className="text-muted-foreground">—</span> : (n ?? 0).toLocaleString('en-US'));
                return (
                  <tr key={key.id}>
                    <Td className="font-medium">{key.name}</Td>
                    <Td className="text-right tabular-nums">{cell(count?.requests)}</Td>
                    <Td className="text-right tabular-nums">{cell(count?.errors)}</Td>
                    <Td className="text-right tabular-nums">{cell(count?.rateLimited)}</Td>
                    <Td>
                      <SpendBar spent={key.spentUsd} cap={key.spendCapUsd} words={key.spendCapUsd === null ? formatUsd(key.spentUsd ?? '0') : `${formatUsd(key.spentUsd ?? '0')} / ${formatUsd(key.spendCapUsd)}`} />
                    </Td>
                  </tr>
                );
              })}
          </DataTable>
        )}
      </section>
    </>
  );
}
