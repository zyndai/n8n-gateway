'use client';

// The passport (C1): one card in four sizes, all drawn from one PassportView, so the same key shows the same picture
// and the same words everywhere. A draft carries a DRAFT watermark and never a network ID or a stamp.
//
// The full size is drawn as an identity card: a front (photo, fields, the machine strip) and a back (what was checked,
// trust, the key details). The Flip button turns it over; under reduced motion it swaps without the turn.
import * as React from 'react';
import { Check, FlipCard, ShieldAlert, ShieldCheck } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import type { PassportState } from '@/lib/contracts';
import { formatDay, timeAgo } from '@/lib/format';
import type { PassportView } from '@/lib/passport';
import { cn } from '@/lib/utils';
import { Identicon } from './identicon';
import { CopyButton, PassportChip } from './identity';

export type PassportSize = 'full' | 'mini' | 'thumbnail' | 'chip';

const stateWord = (s: PassportState) => copy.ds.passport[s];

// ------------------------------------------------------------------------------------------------ Stamp

/**
 * The round rubber stamp: two rings, the label running around them, a mark in the middle. "Verified" is only ever
 * drawn for a verified passport; "Issued" and "On the network" are drawn in ink, not green.
 */
export function PassportStamp({ label = copy.passportCard.stamp, kind = 'verified', size = 76, className }: { label?: string; kind?: 'verified' | 'issued'; size?: number; className?: string }) {
  const id = React.useId().replace(/:/g, '');
  const word = label.toUpperCase();
  const ring = `${word} • ${word.length > 8 ? 'ZYND' : 'ZYND PASSPORT'} • `;
  return (
    <span
      role="img"
      aria-label={label}
      className={cn('pointer-events-none inline-grid -rotate-12 select-none animate-in duration-300 fade-in-0 zoom-in-150 motion-reduce:animate-none', kind === 'verified' ? 'text-mint-ink' : 'text-foreground', className)}
      data-stamp={kind}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="opacity-90">
        <defs>
          <path id={`ring-${id}`} d="M 50,50 m -33,0 a 33,33 0 1,1 66,0 a 33,33 0 1,1 -66,0" />
        </defs>
        <circle cx="50" cy="50" r="47" fill="var(--card)" fillOpacity="0.72" stroke="currentColor" strokeWidth="3" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text fill="currentColor" fontSize="8.5" fontWeight="600" letterSpacing="0.5">
          <textPath href={`#ring-${id}`} textLength="205" lengthAdjust="spacing">
            {ring}
          </textPath>
        </text>
        {kind === 'verified' ? (
          <path d="M39 50.5l7.5 7.5L62 42.5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <text x="50" y="54" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="600" letterSpacing="1">
            ZYND
          </text>
        )}
      </svg>
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ Photo

/** The plain silhouette a person gets when there is no photo. */
function Silhouette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 96" preserveAspectRatio="xMidYMax slice" aria-hidden className={cn('size-full bg-muted text-muted-foreground/30', className)}>
      <circle cx="40" cy="38" r="17" fill="currentColor" />
      <path d="M6 100c0-22 15.2-36 34-36s34 14 34 36z" fill="currentColor" />
    </svg>
  );
}

/** A person's photo (or the silhouette), or the picture drawn from an assistant's key. Fills the box it is given. */
function PassportPhoto({ view, className, iconSize = 56 }: { view: PassportView; className?: string; iconSize?: number }) {
  const [broken, setBroken] = React.useState(false);
  const c = copy.passportCard;
  if (view.kind === 'assistant') {
    return (
      <span className={cn('grid shrink-0 place-items-center overflow-hidden bg-muted', className)}>
        <Identicon seed={view.seed} size={iconSize} label={c.picture(view.name)} className="rounded-none bg-transparent" />
      </span>
    );
  }
  const photo = view.picture && !broken ? view.picture : null;
  return (
    <span role="img" aria-label={photo ? c.photo(view.name) : c.noPhoto(view.name)} className={cn('block shrink-0 overflow-hidden bg-muted', className)}>
      {photo ? (
        // A remote Google picture at a fixed small size: next/image would add nothing but a config entry.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <Silhouette />
      )}
    </span>
  );
}

function StateMark({ state, className }: { state: PassportState; className?: string }) {
  if (state === 'verified') return <ShieldCheck className={cn('size-3.5 text-mint-ink', className)} aria-hidden />;
  if (state === 'failed') return <ShieldAlert className={cn('size-3.5 text-pink-ink', className)} aria-hidden />;
  return null;
}

// ------------------------------------------------------------------------------------------------ Card parts

/** The dark band across the top of both faces. */
function Band({ view, side }: { view: PassportView; side: 'front' | 'back' }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-foreground px-4 py-2.5 text-background @sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-background/30">
          <ShieldCheck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 leading-none">
          <p className="truncate text-caption font-semibold tracking-[0.18em] uppercase">{copy.passportCard.header}</p>
          <p className="mt-0.5 truncate text-caption font-normal text-background/60">
            {copy.passportCard.kind[view.kind]}
            {side === 'back' ? ` · ${copy.passportCard.checksTitle}` : ''}
          </p>
        </div>
      </div>
      <PassportChip state={view.state} className="shrink-0" />
    </div>
  );
}

function Field({ label, value, mono, muted, hidden, className }: { label: string; value: string; mono?: boolean; muted?: boolean; hidden?: boolean; className?: string }) {
  return (
    <div className={cn('min-w-0', hidden && 'invisible', className)}>
      <dt className="text-caption tracking-wider text-muted-foreground uppercase">{label}</dt>
      <dd title={value} className={cn('mt-0.5 truncate font-medium', mono ? 'font-mono text-small' : 'text-small', muted && 'font-normal text-muted-foreground')}>
        {value}
      </dd>
    </div>
  );
}

/** The faint security pattern behind both faces. */
const guilloche =
  'bg-[radial-gradient(120%_90%_at_100%_0%,var(--mint-soft),transparent_60%),repeating-linear-gradient(135deg,transparent_0_9px,color-mix(in_oklab,var(--foreground)_3%,transparent)_9px_10px)]';

// Each face keeps its own height: the one turned away is taken out of the flow, so the front never stretches to fit the back.
const face = (shown: boolean) => cn('flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card-hover [backface-visibility:hidden]', shown ? 'relative' : 'pointer-events-none absolute inset-x-0 top-0', guilloche);

// ------------------------------------------------------------------------------------------------ Passport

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
  /** Shown under the card: the verify sequence while a check runs (C2). */
  checks?: React.ReactNode;
  /** Whether the stamp shows. Defaults to "the passport is verified"; a draft is never stamped. */
  stamped?: boolean;
  /** A stamp that is not "Verified": "Issued" for a new passport, "On the network" for a published assistant. */
  stampLabel?: string;
  stampKind?: 'verified' | 'issued';
  /** How many parts have appeared so far (the rows, the network ID, then the stamp). Unset: all of them. */
  revealed?: number;
  actions?: React.ReactNode;
  className?: string;
}) {
  const [back, setBack] = React.useState(false);
  const state = stateWord(view.state);
  const c = copy.passportCard;

  if (size === 'chip') {
    return (
      <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-md bg-muted py-0.5 pr-2 pl-0.5 text-caption font-medium', className)} aria-label={c.label(view.name, state)} data-passport="chip">
        <PassportPhoto view={view} className="size-4 rounded-sm" iconSize={16} />
        <span className="truncate">{view.name}</span>
        <StateMark state={view.state} className="size-3" />
      </span>
    );
  }

  if (size === 'thumbnail') {
    return (
      <span className={cn('relative inline-flex', className)} role="img" aria-label={c.label(view.name, state)} data-passport="thumbnail">
        <PassportPhoto view={view} className="size-10 rounded-lg" iconSize={40} />
        {view.state === 'verified' ? (
          <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-mint-soft ring-2 ring-card">
            <Check className="size-2.5 text-mint-ink" aria-hidden />
          </span>
        ) : null}
        {view.draft ? <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-sm bg-grey-soft px-1 text-caption leading-4 font-semibold text-grey-ink uppercase">{c.draftMark}</span> : null}
      </span>
    );
  }

  if (size === 'mini') {
    return (
      <div className={cn('flex items-center gap-3 rounded-lg border border-border bg-card p-3', className)} data-passport="mini">
        <PassportPhoto view={view} className="size-10 rounded-lg" iconSize={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold">{view.name}</p>
          <p className="truncate text-small text-muted-foreground">
            @{view.handle} · {c.kind[view.kind]}
          </p>
        </div>
        <PassportChip state={view.state} className="shrink-0" />
      </div>
    );
  }

  const f = c.fields;
  const rows: { label: string; value: string; wide?: boolean }[] = [
    { label: f.name, value: view.name, wide: true },
    { label: f.kind, value: c.kind[view.kind] },
    { label: view.kind === 'person' ? f.username : f.owner, value: `@${view.handle}` },
    ...(view.issuedAt ? [{ label: f.issued, value: formatDay(view.issuedAt) }] : []),
  ];
  const hidden = (i: number) => revealed !== undefined && i >= revealed;
  const showStamp = (stamped ?? view.state === 'verified') && !view.draft && (revealed === undefined || revealed > rows.length + 1);
  const below = checks ?? (view.explanation ? <p className="text-small text-muted-foreground">{view.explanation}</p> : null);

  return (
    // A group, not a landmark: a page can show several passports (an assistant's own, the ones it hired) and landmarks must be unique.
    <div role="group" className={cn('flex min-w-0 flex-col gap-3', className)} aria-label={c.label(view.name, state)} data-passport="full" data-draft={view.draft ? '' : undefined} data-side={back ? 'back' : 'front'}>
      <div className="@container [perspective:1800px]">
        <div className={cn('relative transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] [transform-style:preserve-3d] motion-reduce:transition-none', back && '[transform:rotateY(180deg)]')}>
          {/* Front */}
          <div className={face(!back)} aria-hidden={back} inert={back}>
            <Band view={view} side="front" />
            {view.draft ? (
              <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center select-none">
                <span className="-rotate-12 text-display leading-none font-semibold tracking-widest text-foreground/[0.06] uppercase">{c.draftMark}</span>
              </span>
            ) : null}
            <div className="relative flex flex-1 gap-5 px-4 pt-5 pb-5 @sm:gap-8 @sm:px-5">
              <div className="relative shrink-0 self-start">
                <PassportPhoto view={view} className="h-24 w-20 rounded-lg border border-border @sm:h-30 @sm:w-24" iconSize={64} />
                {showStamp ? <PassportStamp kind={stampKind ?? 'verified'} {...(stampLabel ? { label: stampLabel } : {})} size={84} className="absolute -right-4 -bottom-8 @sm:-right-5" /> : null}
              </div>
              <dl className="grid min-w-0 flex-1 content-start gap-x-4 gap-y-3 @sm:grid-cols-2">
                {rows.map((r, i) => (
                  <Field key={r.label} label={r.label} value={r.value} hidden={hidden(i)} className={r.wide ? '@sm:col-span-2 [&_dd]:text-body [&_dd]:font-semibold' : undefined} />
                ))}
                <Field label={f.networkId} value={view.networkId ?? c.notOnNetwork} mono={Boolean(view.networkId)} muted={!view.networkId} hidden={hidden(rows.length)} className="@sm:col-span-2" />
              </dl>
            </div>
            <p aria-hidden className="overflow-hidden border-t border-border bg-muted/70 px-4 py-2 font-mono text-caption tracking-[0.14em] whitespace-nowrap text-muted-foreground select-none @sm:px-5">
              {view.strip}
            </p>
          </div>

          {/* Back */}
          <div className={cn(face(back), '[transform:rotateY(180deg)]')} aria-hidden={!back} inert={!back}>
            <Band view={view} side="back" />
            <div className="flex flex-1 flex-col gap-3.5 px-4 py-4 @sm:px-5">
              <section className="min-w-0">
                <h3 className="text-caption tracking-wider text-muted-foreground uppercase">{c.checksTitle}</h3>
                {view.checks.length ? (
                  <ul className="mt-1.5 grid gap-x-4 gap-y-1 @md:grid-cols-2">
                    {view.checks.map((ch) => (
                      <li key={ch.label} className="flex min-w-0 items-start gap-2 text-small">
                        {ch.ok ? <Check className="mt-0.5 size-3.5 shrink-0 text-mint-ink" aria-hidden /> : <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-pink-ink" aria-hidden />}
                        <span className={cn('min-w-0', !ch.ok && 'text-pink-ink')}>{ch.label}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-small text-muted-foreground">{c.noChecks}</p>
                )}
              </section>
              <section className="min-w-0">
                <h3 className="text-caption tracking-wider text-muted-foreground uppercase">{c.trustTitle}</h3>
                <div className="mt-1.5 min-w-0">{trust ?? <p className="text-small text-muted-foreground">{c.trustSoon}</p>}</div>
              </section>
              {view.evidence.length ? (
                <section className="min-w-0">
                  <h3 className="text-caption tracking-wider text-muted-foreground uppercase">{c.keyDetails}</h3>
                  <dl className="mt-1.5 divide-y divide-border overflow-hidden rounded-md border border-border bg-card/80">
                    {view.evidence.map((e) => (
                      <div key={e.label} className="flex min-w-0 items-center gap-3 py-0.5 pr-1 pl-2.5">
                        <dt className="w-24 shrink-0 truncate @sm:w-28 text-caption text-muted-foreground">{e.label}</dt>
                        <dd className="flex min-w-0 flex-1 items-center gap-1">
                          <code title={e.value} className="min-w-0 flex-1 truncate font-mono text-caption">
                            {e.value}
                          </code>
                          <CopyButton value={e.value} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}
            </div>
            <p className="border-t border-border bg-muted/70 px-4 py-2 text-caption text-muted-foreground @sm:px-5">{view.checkedAt ? c.checkedAt(timeAgo(view.checkedAt)) : c.neverChecked}</p>
          </div>
        </div>
      </div>

      {below ? <div className="min-w-0 px-1">{below}</div> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setBack((b) => !b)} aria-pressed={back} aria-label={back ? c.showFront : c.showBack}>
          <FlipCard aria-hidden className={cn('transition-transform duration-500 motion-reduce:transition-none', back && 'rotate-180')} />
          {c.flip}
        </Button>
        {actions}
      </div>
    </div>
  );
}
