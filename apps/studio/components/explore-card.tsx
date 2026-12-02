'use client';

import Link from 'next/link';
import { DemoBadge, Passport, TrustChip } from '@/components/ds';
import { Badge } from '@/components/ui/badge';
import type { ExploreCard } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { hiresLine, priceLine, whoLine } from '@/lib/explore-view';
import { passportView } from '@/lib/passport';
import { cn } from '@/lib/utils';

/** The passport view an Explore card draws. Unchecked: Studio has not asked the network about it. */
export const exploreView = (c: Pick<ExploreCard, 'entityId' | 'name' | 'maker' | 'demo' | 'passport'>) =>
  passportView({ kind: 'assistant', name: c.name, handle: c.maker ?? '', state: c.passport ?? 'ready', id: c.entityId, networkId: c.demo ? null : c.entityId, ...(c.passport === 'failed' ? { explanation: copy.passports.failed } : {}) });

export function ExploreCardView({ card, className }: { card: ExploreCard; className?: string }) {
  const hires = hiresLine(card);
  return (
    <Link
      href={`/explore/${encodeURIComponent(card.entityId)}`}
      className={cn('flex min-w-0 flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-hairline transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none', className)}
    >
      <div className="flex items-start gap-3">
        <Passport size="thumbnail" view={exploreView(card)} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold">{card.name}</p>
          <p className="truncate text-small text-muted-foreground">{whoLine(card)}</p>
        </div>
        {card.demo ? <DemoBadge /> : null}
      </div>
      <p className="line-clamp-2 text-small text-muted-foreground">{card.summary}</p>
      {card.kind === 'service' || card.online === false ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {card.kind === 'service' ? <Badge variant="outline">{copy.explore.kindService}</Badge> : null}
          {card.online === false ? <Badge variant="done">{copy.explore.offline}</Badge> : null}
        </div>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-2 text-small">
        <span className={cn('min-w-0 truncate tabular-nums', card.priceUsd === null ? 'text-muted-foreground' : 'font-medium')}>{priceLine(card)}</span>
        {card.trust ? <TrustChip trust={card.trust} /> : hires ? <span className="text-muted-foreground">{hires}</span> : null}
      </div>
    </Link>
  );
}
