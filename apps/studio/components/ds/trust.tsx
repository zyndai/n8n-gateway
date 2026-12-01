'use client';

// Trust (C10): a ring with the score, a small chip, and the reasons behind every point. Staged data is labelled.
import * as React from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { copy } from '@/lib/copy';
import type { TrustTier, TrustView } from '@/lib/trust';
import { cn } from '@/lib/utils';
import { DemoBadge } from './demo-badge';

const tierTone: Record<TrustTier, string> = {
  new: 'bg-grey-soft text-grey-ink',
  building: 'bg-orange-soft text-orange-ink',
  trusted: 'bg-mint-soft text-mint-ink',
  proven: 'bg-mint-soft text-mint-ink',
};
const ringTone: Record<TrustTier, string> = { new: 'stroke-grey-ink', building: 'stroke-orange-ink', trusted: 'stroke-mint-ink', proven: 'stroke-mint-ink' };

/** The score as a ring: the arc is the score out of 100. */
export function TrustRing({ trust, size = 72, className }: { trust: TrustView; size?: number; className?: string }) {
  const r = 15.9155;
  return (
    <span className={cn('relative inline-grid place-items-center', className)} style={{ width: size, height: size }} role="img" aria-label={`${copy.trust.score(trust.score)}, ${copy.trust.tier[trust.tier]}`}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" className="stroke-track" />
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${trust.score} ${100 - trust.score}`} className={ringTone[trust.tier]} />
      </svg>
      <span className="relative text-title font-semibold tabular-nums">{trust.score}</span>
    </span>
  );
}

function Chip({ trust, className }: { trust: TrustView; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-caption font-semibold', tierTone[trust.tier], className)} data-tier={trust.tier}>
      <span className="tabular-nums">{copy.trust.score(trust.score)}</span>
      <span aria-hidden>·</span>
      <span>{copy.trust.tier[trust.tier]}</span>
    </span>
  );
}

/** "Trust 82 · Trusted". With `interactive`, tapping it shows the reasons. */
export function TrustChip({ trust, name, interactive = false, className }: { trust: TrustView; name?: string; interactive?: boolean; className?: string }) {
  if (!interactive) return <Chip trust={trust} className={className} />;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={copy.trust.open(name ?? '')} className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Chip trust={trust} className={className} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <TrustReasons trust={trust} />
      </PopoverContent>
    </Popover>
  );
}

/** Every factor, its points and the plain reason. */
export function TrustReasons({ trust, className }: { trust: TrustView; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-small font-semibold">{copy.trust.reasonsTitle}</p>
        {trust.demo ? <DemoBadge /> : null}
      </div>
      <ul className="flex flex-col gap-2">
        {trust.factors.map((f) => (
          <li key={f.key} className="grid grid-cols-[1fr_auto] gap-x-3 text-small">
            <span className="font-medium">{copy.trust.factorNames[f.key]}</span>
            <span className="tabular-nums text-muted-foreground">
              {f.points}/{f.max}
            </span>
            <span className="col-span-2 text-muted-foreground">{f.reason}</span>
          </li>
        ))}
      </ul>
      <p className="text-small font-medium">{copy.trust.outOf(trust.score)}</p>
    </div>
  );
}
