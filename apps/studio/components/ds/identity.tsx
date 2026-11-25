'use client';

// Passports and the balance panel (DESIGN_SYSTEM §4.2). State is always icon + words, never colour alone.
import * as React from 'react';
import { Check, CloudOff, Copy, FileLock2, Loader2, RefreshCw, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import type { BalanceAmount, PassportState } from '@/lib/contracts';
import { formatUsd, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

// ------------------------------------------------------------------------------------------------ PassportChip

const chip: Record<PassportState, { icon: React.ComponentType<{ className?: string }>; cls: string; label: string }> = {
  claimed: { icon: Shield, cls: 'bg-grey-soft text-grey-ink', label: copy.ds.passport.claimed },
  ready: { icon: Shield, cls: 'bg-lavender-soft text-primary-strong', label: copy.ds.passport.ready },
  draft: { icon: FileLock2, cls: 'bg-grey-soft text-grey-ink', label: copy.ds.passport.draft },
  checking: { icon: Loader2, cls: 'bg-lavender-soft text-primary-strong', label: copy.ds.passport.checking },
  verified: { icon: ShieldCheck, cls: 'bg-mint-soft text-mint-ink', label: copy.ds.passport.verified },
  failed: { icon: ShieldAlert, cls: 'bg-pink-soft text-pink-ink', label: copy.ds.passport.failed },
  unavailable: { icon: CloudOff, cls: 'bg-orange-soft text-orange-ink', label: copy.ds.passport.unavailable },
};

export function PassportChip({ state, className }: { state: PassportState; className?: string }) {
  const c = chip[state];
  const Icon = c.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', c.cls, className)}>
      <Icon className={cn('size-3.5', state === 'checking' && 'animate-spin motion-reduce:animate-none')} aria-hidden />
      {c.label}
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ EvidenceList

export interface Evidence {
  label: string;
  value: string;
}

/** Raw identifiers, collapsed by default. Values only: labels stay in plain words. */
export function EvidenceList({ items, title = copy.ds.passport.evidence, checks }: { items: Evidence[]; title?: string; checks?: { label: string; ok: boolean }[] }) {
  return (
    <details className="group rounded-lg border border-border bg-lavender-softer/60 px-4 py-3 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between text-small font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {title}
        <span className="text-muted-foreground group-open:hidden">{copy.ds.showMore}</span>
        <span className="hidden text-muted-foreground group-open:inline">{copy.ds.showLess}</span>
      </summary>
      {checks?.length ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-small">
              {c.ok ? <Check className="size-3.5 text-mint-ink" aria-hidden /> : <ShieldAlert className="size-3.5 text-pink-ink" aria-hidden />}
              <span className={c.ok ? '' : 'text-pink-ink'}>{c.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="mt-3 grid gap-2">
        {items.map((e) => (
          <div key={e.label} className="grid gap-0.5">
            <dt className="text-small text-muted-foreground">{e.label}</dt>
            <dd className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate font-mono text-xs">{e.value}</code>
              <CopyButton value={e.value} />
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function CopyButton({ value, label = copy.ds.copy }: { value: string; label?: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={done ? copy.ds.copied : label}
      title={done ? copy.ds.copied : label}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? <Check className="text-mint-ink" /> : <Copy />}
    </Button>
  );
}

// ------------------------------------------------------------------------------------------------ PassportCard

/**
 * A passport: who or what it is, its state, what was checked, and Verify. Screens pass the words for the subject
 * (name, @handle, owner, purpose) as `details`; the state machine lives in the screen (P4).
 */
export function PassportCard({
  title,
  subtitle,
  state,
  explanation,
  checkedAt,
  details,
  evidence,
  checks,
  onVerify,
  verifyLabel,
  className,
}: {
  title: string;
  subtitle?: string;
  state: PassportState;
  /** One plain sentence: what passed, or why it did not. */
  explanation?: string;
  checkedAt?: string | null;
  details?: { label: string; value: React.ReactNode }[];
  evidence?: Evidence[];
  checks?: { label: string; ok: boolean }[];
  onVerify?: () => void;
  verifyLabel?: string;
  className?: string;
}) {
  const busy = state === 'checking';
  return (
    <section className={cn('flex flex-col gap-4 rounded-card border border-border bg-card p-6 shadow-hairline', className)} aria-busy={busy}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-title">{title}</h3>
          {subtitle ? <p className="truncate text-small text-muted-foreground">{subtitle}</p> : null}
        </div>
        <PassportChip state={state} />
      </div>
      <div aria-live="polite" className="flex flex-col gap-1">
        {explanation ? <p className="text-sm">{explanation}</p> : null}
        <p className="text-small text-muted-foreground">{checkedAt ? copy.ds.passport.lastChecked(timeAgo(checkedAt)) : copy.ds.passport.neverChecked}</p>
      </div>
      {details?.length ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          {details.map((d) => (
            <div key={d.label}>
              <dt className="text-small text-muted-foreground">{d.label}</dt>
              <dd className="text-sm font-medium">{d.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {evidence?.length || checks?.length ? <EvidenceList items={evidence ?? []} checks={checks} /> : null}
      {onVerify ? (
        <div>
          <Button variant={state === 'verified' ? 'outline' : 'default'} onClick={onVerify} disabled={busy}>
            {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ShieldCheck aria-hidden />}
            {verifyLabel ?? (checkedAt ? copy.ds.passport.verifyAgain : copy.ds.passport.verify)}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ BalancePanel

/**
 * A balance in dollars. A real zero reads $0.00; a failed read has its own state and is never shown as $0.00.
 * `amount` undefined = loading.
 */
export function BalancePanel({
  label,
  amount,
  onRefresh,
  refreshing,
  compact,
  className,
}: {
  label: string;
  amount: BalanceAmount | undefined;
  onRefresh?: () => void;
  refreshing?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const loading = amount === undefined;
  const ok = amount?.state === 'ok';
  return (
    <div className={cn('flex items-start justify-between gap-3 rounded-lg bg-lavender-soft px-5 py-4', compact && 'px-4 py-3', className)} aria-busy={loading || refreshing}>
      <div className="min-w-0">
        <p className="text-small font-medium text-muted-foreground">{label}</p>
        {loading ? (
          <span className="mt-1 block h-8 w-24 animate-pulse rounded-md bg-surface/70" />
        ) : ok ? (
          <p className={cn('font-semibold tracking-tight tabular-nums', compact ? 'text-xl' : 'text-[1.75rem] leading-9')}>{formatUsd(amount.usd)}</p>
        ) : (
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
            <CloudOff className="size-4 text-orange-ink" aria-hidden />
            {amount.state === 'none' ? copy.ds.balance.none : copy.ds.balance.unavailable}
          </p>
        )}
        {!loading ? (
          <p className="mt-0.5 text-small text-muted-foreground">
            {copy.ds.balance.available}
            {ok ? ` · ${copy.ds.balance.updated(timeAgo(amount.readAt))}` : ''}
          </p>
        ) : null}
      </div>
      {onRefresh ? (
        <Button variant="ghost" size="icon-sm" aria-label={copy.ds.refresh} title={copy.ds.refresh} onClick={onRefresh} disabled={refreshing || loading} className="hover:bg-surface">
          <RefreshCw className={cn(refreshing && 'animate-spin motion-reduce:animate-none')} />
        </Button>
      ) : null}
    </div>
  );
}
