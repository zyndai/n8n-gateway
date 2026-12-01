'use client';

// Where the money went (C8): Sam's map of one answer, and the day of an assistant that gets hired (the earnings coin).
import { Wallet2 } from '@/components/icons';
import * as React from 'react';
import { SectionCard } from '@/components/ds';
import { useReducedMotion } from '@/components/ds/conversation';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { bandWidths, daySplit, earningsDelta, usdOf, type MoneyMap as Map } from '@/lib/money';
import { fromMicros } from '@/lib/network';
import { useEarningsDay } from '@/lib/queries';
import { cn } from '@/lib/utils';

/** Who got paid out of one answer, with a band as wide as its share. Nothing is drawn when nothing was paid. */
export function MoneyMap({ map, className }: { map: Map; className?: string }) {
  if (map.totalMicros <= 0) return null;
  const widths = bandWidths(map);
  return (
    <div role="group" className={cn('w-full max-w-[575px] rounded-lg border border-border bg-surface px-4 py-3.5 shadow-hairline', className)} aria-label={copy.money.title}>
      <p className="flex items-center justify-between gap-3 text-small">
        <span className="font-semibold">{copy.money.paidFrom(map.from)}</span>
        <span className="font-semibold tabular-nums">{formatUsd(usdOf(map.totalMicros))}</span>
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {map.flows.map((f, i) => (
          <li key={f.id}>
            <div className="flex items-center justify-between gap-3 text-small">
              <span className="truncate">{f.to}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{formatUsd(usdOf(f.micros))}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-track" aria-hidden>
              <div className="h-full rounded-full bg-foreground" style={{ width: `${widths[i] ?? 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Counts a figure up to its new value over about a second (instantly under reduced motion). */
function useCountUp(target: number): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = React.useState(target);
  const from = React.useRef(target);
  React.useEffect(() => {
    if (reduced || target === from.current) {
      from.current = target;
      const id = setTimeout(() => setShown(target), 0);
      return () => clearTimeout(id);
    }
    const start = Date.now();
    const begin = from.current;
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 900);
      setShown(Math.round(begin + (target - begin) * p));
      if (p >= 1) {
        clearInterval(id);
        from.current = target;
      }
    }, 30);
    return () => clearInterval(id);
  }, [target, reduced]);
  return shown;
}

/**
 * An assistant's day: what hired it paid in, what it paid on, and what it kept. While its page is open it is read every
 * 5 s, so the figure moves a few seconds after a hire settles. A "new" tag shows for a few seconds after a rise.
 */
export function EarningsCoin({ assistantId, live, className }: { assistantId: string; live: boolean; className?: string }) {
  const { data, isError } = useEarningsDay(assistantId, { enabled: live });
  const income = daySplit(data?.incomeUsd, data?.spentUsd);
  const shown = useCountUp(income.incomeMicros);
  const last = React.useRef<string | undefined>(undefined);
  const [fresh, setFresh] = React.useState(0);
  React.useEffect(() => {
    if (data === undefined) return;
    const rise = earningsDelta(last.current, data.incomeUsd);
    const first = last.current === undefined;
    last.current = data.incomeUsd;
    if (first || rise <= 0) return;
    const set = setTimeout(() => setFresh(rise), 0);
    const clear = setTimeout(() => setFresh(0), 6000);
    return () => {
      clearTimeout(set);
      clearTimeout(clear);
    };
  }, [data]);

  return (
    <SectionCard icon={Wallet2} title={copy.money.today} className={className}>
      {!live ? (
        <p className="text-small text-muted-foreground">{copy.money.notLive}</p>
      ) : isError && data === undefined ? (
        <p className="text-small text-muted-foreground">{copy.money.unavailable}</p>
      ) : data === undefined ? (
        <p className="text-small text-muted-foreground">{copy.money.loading}</p>
      ) : (
        <div className="space-y-3">
          <p className="flex items-baseline gap-3">
            <span className="text-heading font-semibold tracking-tight tabular-nums" aria-live="polite" aria-atomic="true">
              {formatUsd(fromMicros(shown))}
            </span>
            {fresh > 0 ? <span className="rounded-md bg-mint-soft px-2 py-0.5 text-small font-semibold text-mint-ink tabular-nums">+{formatUsd(fromMicros(fresh))}</span> : null}
          </p>
          <p className="text-small text-muted-foreground">{copy.money.cameIn}</p>
          <dl className="grid grid-cols-2 gap-3 text-small">
            <div>
              <dt className="text-muted-foreground">{copy.money.paidOn}</dt>
              <dd className="text-body font-medium tabular-nums">{formatUsd(fromMicros(income.spentMicros))}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{copy.money.kept}</dt>
              <dd className="text-body font-medium tabular-nums">{formatUsd(fromMicros(income.keptMicros))}</dd>
            </div>
          </dl>
        </div>
      )}
    </SectionCard>
  );
}
