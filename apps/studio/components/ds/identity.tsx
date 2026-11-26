'use client';

// Passports and the balance panel (DESIGN_SYSTEM §4.2). State is always icon + words, never colour alone.
import * as React from 'react';
import { Check, CloudOff, Copy, FileLock2, IdCard, Loader2, Maximize2, Minimize2, RefreshCw, Shield, ShieldAlert, ShieldCheck } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import type { BalanceAmount, PassportState } from '@/lib/contracts';
import { formatUsd, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { initialsOf } from './shell';

// ------------------------------------------------------------------------------------------------ PassportChip

const chip: Record<PassportState, { icon: React.ComponentType<{ className?: string }>; cls: string; label: string }> = {
  claimed: { icon: Shield, cls: 'bg-grey-soft text-grey-ink', label: copy.ds.passport.claimed },
  ready: { icon: Shield, cls: 'bg-muted text-foreground', label: copy.ds.passport.ready },
  draft: { icon: FileLock2, cls: 'bg-grey-soft text-grey-ink', label: copy.ds.passport.draft },
  checking: { icon: Loader2, cls: 'bg-muted text-foreground', label: copy.ds.passport.checking },
  verified: { icon: ShieldCheck, cls: 'bg-mint-soft text-mint-ink', label: copy.ds.passport.verified },
  failed: { icon: ShieldAlert, cls: 'bg-pink-soft text-pink-ink', label: copy.ds.passport.failed },
  unavailable: { icon: CloudOff, cls: 'bg-orange-soft text-orange-ink', label: copy.ds.passport.unavailable },
};

export function PassportChip({ state, className, label }: { state: PassportState; className?: string; label?: string }) {
  const c = chip[state];
  const Icon = c.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold', c.cls, className)}>
      <Icon className={cn('size-3.5', state === 'checking' && 'animate-spin motion-reduce:animate-none')} aria-hidden />
      {label ?? c.label}
    </span>
  );
}

export function OwnerIdentityCard({ name, username, state, checkedAt, onVerify, expanded = false, onToggleView }: {
  name: string;
  username: string;
  state: PassportState;
  checkedAt?: string | null;
  onVerify: () => void;
  expanded?: boolean;
  onToggleView?: () => void;
}) {
  const t = copy.passports.ownerCard;
  const p = copy.ds.passport;
  const busy = state === 'checking';
  const retry = state === 'failed' || state === 'unavailable';
  const statusLabel = state === 'claimed' ? p.neverChecked : state === 'verified' ? p.short.verified : undefined;

  return (
    <div className="overflow-hidden rounded-card border border-border bg-card shadow-hairline">
      <div className={cn('border-b border-border bg-track p-5 sm:p-6', expanded && 'sm:p-9')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-small font-semibold text-foreground">
            <IdCard className="size-5" aria-hidden />
            {t.title}
          </p>
          {onToggleView ? (
            <Button type="button" variant="ghost" size="sm" aria-expanded={expanded} onClick={onToggleView}>
              {expanded ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              {expanded ? t.collapse : t.expand}
            </Button>
          ) : null}
        </div>
        <div className={cn('mt-5 flex items-start gap-4', expanded && 'mt-7 flex-col sm:flex-row sm:items-center sm:gap-8')}>
          <div className={cn('grid size-16 shrink-0 place-items-center rounded-xl border border-border bg-surface text-xl font-semibold text-foreground sm:size-20', expanded && 'size-24 text-3xl sm:size-36 sm:text-5xl')} aria-hidden>
            {initialsOf(name)}
          </div>
          <dl className="min-w-0 space-y-2">
            <div>
              <dt className="text-small text-muted-foreground">{t.name}</dt>
              <dd className={cn('wrap-anywhere text-title', expanded && 'text-2xl font-semibold sm:text-3xl')}>{name}</dd>
            </div>
            <div>
              <dt className="text-small text-muted-foreground">{t.username}</dt>
              <dd className={cn('wrap-anywhere text-sm font-medium', expanded && 'text-base')}>@{username}</dd>
            </div>
          </dl>
        </div>
      </div>
      <div className={cn('flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6', expanded && 'sm:px-9')}>
        <div role="status" className="space-y-1">
          <PassportChip state={state} label={statusLabel} />
          {checkedAt ? <p className="text-small text-muted-foreground">{p.lastChecked(timeAgo(checkedAt))}</p> : null}
          {retry ? <p className="text-small text-muted-foreground">{state === 'failed' ? t.failed : t.unavailable}</p> : null}
        </div>
        <Button variant={state === 'verified' ? 'outline' : 'default'} onClick={onVerify} disabled={busy}>
          {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ShieldCheck aria-hidden />}
          {busy ? p.checking : retry ? t.retry : checkedAt ? p.verifyAgain : p.verify}
        </Button>
      </div>
    </div>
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
    <details className="group rounded-lg border border-border bg-muted/60 px-4 py-3 [&_summary::-webkit-details-marker]:hidden">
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
    <div className={cn('flex items-start justify-between gap-3 rounded-lg bg-muted px-5 py-4', compact && 'px-4 py-3', className)} aria-busy={loading || refreshing}>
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
