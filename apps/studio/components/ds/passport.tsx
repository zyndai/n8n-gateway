'use client';

// The passport (C1): one card in four sizes, all drawn from one PassportView, so the same key shows the same picture
// and the same words everywhere. A draft carries a DRAFT watermark and never a network ID or a stamp.
import * as React from 'react';
import { Check, ShieldAlert, ShieldCheck } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import type { PassportState } from '@/lib/contracts';
import { formatDay } from '@/lib/format';
import type { PassportView } from '@/lib/passport';
import { cn } from '@/lib/utils';
import { Identicon } from './identicon';
import { EvidenceList, PassportChip } from './identity';

export type PassportSize = 'full' | 'mini' | 'thumbnail' | 'chip';

const stateWord = (s: PassportState) => copy.ds.passport[s];

/** The "Verified" stamp. Only ever drawn for a verified passport. */
export function PassportStamp({ label = copy.passportCard.stamp, kind = 'verified', className }: { label?: string; kind?: 'verified' | 'issued'; className?: string }) {
  return (
    <span
      className={cn('inline-flex -rotate-6 items-center gap-1.5 rounded-md border-2 px-2.5 py-1 text-caption font-semibold tracking-wide uppercase', kind === 'verified' ? 'border-mint-ink text-mint-ink' : 'border-foreground text-foreground', className)}
      data-stamp={kind}
    >
      <ShieldCheck className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

function StateMark({ state, className }: { state: PassportState; className?: string }) {
  if (state === 'verified') return <ShieldCheck className={cn('size-3.5 text-mint-ink', className)} aria-hidden />;
  if (state === 'failed') return <ShieldAlert className={cn('size-3.5 text-pink-ink', className)} aria-hidden />;
  return null;
}

export function Passport({
  view,
  size = 'full',
  trust,
  checks,
  stamped,
  stampLabel,
  stampKind,
  revealed,
  actions,
  className,
}: {
  view: PassportView;
  size?: PassportSize;
  /** Trust, on the back (C10). */
  trust?: React.ReactNode;
  /** Shown on the front below the fields: the verify sequence while a check runs (C2). */
  checks?: React.ReactNode;
  /** Whether the stamp shows. Defaults to "the passport is verified"; a draft is never stamped. */
  stamped?: boolean;
  /** A stamp that is not "Verified": "Issued" for a new passport, "On the network" for a published assistant. */
  stampLabel?: string;
  stampKind?: 'verified' | 'issued';
  /** How many parts have appeared so far (the rows, then the stamp). Unset: all of them. */
  revealed?: number;
  actions?: React.ReactNode;
  className?: string;
}) {
  const [back, setBack] = React.useState(false);
  const label = copy.passportCard.picture(view.name);
  const state = stateWord(view.state);

  if (size === 'chip') {
    return (
      <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-md bg-muted py-0.5 pr-2 pl-0.5 text-caption font-medium', className)} aria-label={copy.passportCard.label(view.name, state)} data-passport="chip">
        <Identicon seed={view.seed} size={16} className="rounded-sm" />
        <span className="truncate">{view.name}</span>
        <StateMark state={view.state} className="size-3" />
      </span>
    );
  }

  if (size === 'thumbnail') {
    return (
      <span className={cn('relative inline-flex', className)} role="img" aria-label={copy.passportCard.label(view.name, state)} data-passport="thumbnail">
        <Identicon seed={view.seed} size={40} />
        {view.state === 'verified' ? (
          <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-mint-soft ring-2 ring-card">
            <Check className="size-2.5 text-mint-ink" aria-hidden />
          </span>
        ) : null}
        {view.draft ? <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-sm bg-grey-soft px-1 text-caption leading-4 font-semibold text-grey-ink uppercase">{copy.passportCard.draftMark}</span> : null}
      </span>
    );
  }

  if (size === 'mini') {
    return (
      <div className={cn('flex items-center gap-3 rounded-lg border border-border bg-card p-3', className)} data-passport="mini">
        <Identicon seed={view.seed} size={40} label={label} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold">{view.name}</p>
          <p className="truncate text-small text-muted-foreground">
            @{view.handle} · {copy.passportCard.kind[view.kind]}
          </p>
        </div>
        <PassportChip state={view.state} />
      </div>
    );
  }

  const f = copy.passportCard.fields;
  const rows: [string, string][] = [
    [f.name, view.name],
    [f.kind, copy.passportCard.kind[view.kind]],
    [view.kind === 'person' ? f.username : f.owner, `@${view.handle}`],
    ...(view.issuedAt ? ([[f.issued, formatDay(view.issuedAt)]] as [string, string][]) : []),
  ];

  return (
    // A group, not a landmark: a page can show several passports (an assistant's own, the ones it hired) and landmarks must be unique.
    <div role="group" className={cn('relative overflow-hidden rounded-card border border-border bg-card shadow-hairline', className)} aria-label={copy.passportCard.label(view.name, state)} data-passport="full" data-draft={view.draft ? '' : undefined}>
      <div className="flex items-center justify-between gap-3 border-b border-border bg-track px-5 py-3">
        <p className="text-caption font-semibold tracking-widest text-muted-foreground uppercase">{copy.passportCard.header}</p>
        <div className="flex items-center gap-2">
          <PassportChip state={view.state} />
        </div>
      </div>

      {back ? (
        <div className="space-y-4 px-5 py-5">
          <div>
            <h3 className="text-small font-semibold">{copy.passportCard.checksTitle}</h3>
            {view.checks.length ? (
              <ul className="mt-2 flex flex-col gap-1.5">
                {view.checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-small">
                    {c.ok ? <Check className="size-3.5 text-mint-ink" aria-hidden /> : <ShieldAlert className="size-3.5 text-pink-ink" aria-hidden />}
                    <span className={c.ok ? '' : 'text-pink-ink'}>{c.label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-small text-muted-foreground">{copy.passportCard.noChecks}</p>
            )}
          </div>
          <div>
            <h3 className="text-small font-semibold">{copy.passportCard.trustTitle}</h3>
            <div className="mt-2">{trust ?? <p className="text-small text-muted-foreground">{copy.passportCard.trustSoon}</p>}</div>
          </div>
          {view.evidence.length ? <EvidenceList items={view.evidence} /> : null}
        </div>
      ) : (
        <div className="relative px-5 py-5">
          {view.draft ? (
            <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center select-none">
              <span className="-rotate-12 text-display leading-none font-semibold tracking-widest text-foreground/[0.06] uppercase">{copy.passportCard.draftMark}</span>
            </span>
          ) : null}
          <div className="relative flex gap-5">
            <Identicon seed={view.seed} size={96} label={label} className="hidden sm:block" />
            <Identicon seed={view.seed} size={64} label={label} className="sm:hidden" />
            <dl className="grid min-w-0 flex-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {rows.map(([k, v], i) => (
                <div key={k} className={cn('min-w-0', revealed !== undefined && i >= revealed && 'invisible')}>
                  <dt className="text-caption text-muted-foreground">{k}</dt>
                  <dd className="wrap-anywhere text-body font-medium">{v}</dd>
                </div>
              ))}
              <div className={cn('min-w-0 sm:col-span-2', revealed !== undefined && rows.length >= revealed && 'invisible')}>
                <dt className="text-caption text-muted-foreground">{f.networkId}</dt>
                <dd className={cn('text-body font-medium', view.networkId ? 'truncate font-mono text-small' : 'text-muted-foreground')}>{view.networkId ?? copy.passportCard.notOnNetwork}</dd>
              </div>
            </dl>
          </div>
          {checks ? <div className="relative mt-4">{checks}</div> : null}
          {view.explanation && !checks ? <p className="relative mt-4 text-small text-muted-foreground">{view.explanation}</p> : null}
          {(stamped ?? view.state === 'verified') && !view.draft && (revealed === undefined || revealed > rows.length) ? <PassportStamp kind={stampKind ?? 'verified'} {...(stampLabel ? { label: stampLabel } : {})} className="absolute right-5 bottom-3" /> : null}
        </div>
      )}

      <p aria-hidden className="overflow-hidden border-t border-border bg-muted/60 px-5 py-2 font-mono text-caption tracking-[0.12em] break-all text-muted-foreground select-none">
        {view.strip}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
        <Button type="button" variant="ghost" size="sm" onClick={() => setBack((b) => !b)} aria-pressed={back}>
          {back ? copy.passportCard.showFront : copy.passportCard.showBack}
        </Button>
        {actions}
      </div>
    </div>
  );
}
