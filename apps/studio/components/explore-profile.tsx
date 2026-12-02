'use client';

// An assistant's profile (C6): its passport, who made it, what it looks at, whom it has hired, its price and Use it.
import { ArrowLeft, Network } from '@/components/icons';
import Link from 'next/link';
import { useState } from 'react';
import { DemoBadge, EmptyState, SectionCard, TrustReasons, TrustRing } from '@/components/ds';
import { PassportPanel } from '@/components/passport-panel';
import { toast } from 'sonner';
import type { IdentityResult } from '@/lib/contracts';
import { Bone } from '@/components/ds/skeletons';
import { PageFrame } from '@/components/page-frame';
import { UseDialog } from '@/components/use-dialog';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import { hiresLine, priceLine, whoLine } from '@/lib/explore-view';
import { ApiError, keys, useExploreProfile, useQueryClient } from '@/lib/queries';
import type { PassportState } from '@/lib/contracts';

export function ExploreProfileSkeleton() {
  return (
    <PageFrame className="space-y-6" aria-busy="true">
      <Bone className="h-5 w-32" />
      <Bone className="h-8 w-1/3" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Bone className="h-72" />
        <Bone className="h-72" />
      </div>
    </PageFrame>
  );
}

export function ExploreProfileContent({ entityId }: { entityId: string }) {
  const { data: p, error, isError } = useExploreProfile(entityId);
  const [using, setUsing] = useState(false);
  const client = useQueryClient();
  const [result, setResult] = useState<IdentityResult | null>(null);
  const [checking, setChecking] = useState(false);
  const t = copy.explore;
  if (isError && p === undefined) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <PageFrame narrow className="space-y-4">
        <BackLink />
        <EmptyState icon={Network} title={missing ? t.notFound : t.error} />
      </PageFrame>
    );
  }
  if (!p) return <ExploreProfileSkeleton />;
  const hires = hiresLine(p);
  const rows: [string, string][] = p.purpose
    ? ([
        [t.looksAt, p.purpose.reads],
        [t.rule, p.purpose.rule],
        [t.asksBefore, p.purpose.asksBefore],
      ] as [string, string | null][]).flatMap(([k, v]) => (v ? ([[k, v]] as [string, string][]) : []))
    : [];
  const canUse = !p.demo && !p.mine && p.usable !== false && p.belowRule === null;
  const service = p.kind === 'service';
  // Why it can't be used, in the order a person would hit them.
  const whyNot = p.demo ? t.cannotUse : p.mine ? t.yoursNote : service ? t.serviceNote : p.online === false ? t.offlineNote : p.belowRule !== null ? copy.trust.belowRule(p.belowRule) : p.usable === false ? t.noCardNote : null;

  async function check() {
    setChecking(true);
    try {
      const res = await fetch(`/api/explore/${encodeURIComponent(entityId)}/check`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!res.ok) {
        toast.error(copy.errors.unavailable);
        return;
      }
      setResult((await res.json()) as IdentityResult);
      // The identity part of its trust score has a new answer.
      void client.invalidateQueries({ queryKey: keys.exploreProfile(entityId) });
    } catch {
      toast.error(copy.errors.network);
    } finally {
      setChecking(false);
    }
  }
  const passportState: PassportState = checking ? 'checking' : result ? result.status : (p.passport ?? 'ready');
  const passportWords = result ? (result.status === 'verified' ? copy.passports.otherVerified : result.status === 'unavailable' ? copy.passports.unavailable : copy.passports.failed) : p.passport === 'failed' ? copy.passports.failed : t.passportNote;

  return (
    <PageFrame className="space-y-6">
      <BackLink />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-heading">{p.name}</h1>
            {p.demo ? <DemoBadge /> : null}
          </div>
          <p className="text-body text-muted-foreground">
            {whoLine(p)} · {priceLine(p)}
            {hires ? ` · ${hires}` : ''}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button disabled={!canUse} onClick={() => setUsing(true)}>
            {t.useIt}
          </Button>
          {!canUse && whyNot ? <p className="max-w-xs text-right text-small text-muted-foreground">{whyNot}</p> : null}
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <PassportPanel
            base={{ kind: 'assistant', name: p.name, handle: p.maker ?? '', id: p.entityId, networkId: p.demo ? null : p.entityId }}
            state={passportState}
            result={result}
            explanation={passportWords}
            whose="other"
            canVerify={!p.demo && !service}
            onVerify={() => void check()}
            {...(p.trust ? { trust: <TrustReasons trust={p.trust} /> } : {})}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <SectionCard icon={Network} title={copy.trust.title}>
            {p.trust ? (
              <div className="flex items-start gap-4">
                <TrustRing trust={p.trust} />
                <div className="min-w-0 flex-1">
                  <TrustReasons trust={p.trust} />
                </div>
              </div>
            ) : (
              <p className="text-small text-muted-foreground">{copy.passportCard.trustSoon}</p>
            )}
          </SectionCard>
          <SectionCard icon={Network} title={t.about}>
            <p className="text-body">{p.summary}</p>
            {rows.length ? (
              <dl className="mt-4 grid gap-3">
                {rows.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-small text-muted-foreground">{k}</dt>
                    <dd className="text-body font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {!p.studio ? <p className="mt-4 text-small text-muted-foreground">{t.notMadeHere}</p> : null}
          </SectionCard>
          {p.studio ? (
            <SectionCard icon={Network} title={t.helpers}>
              {p.helpers.length ? (
                <ul className="flex flex-col gap-2">
                  {p.helpers.map((h) => (
                    <li key={h.entityId} className="flex items-center justify-between gap-3 text-body">
                      <span className="truncate">{h.name ?? t.onNetwork}</span>
                      <span className="shrink-0 text-small text-muted-foreground">{copy.explore.hires(h.hires)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-small text-muted-foreground">{t.noHelpers}</p>
              )}
              <p className="mt-3 text-small text-muted-foreground">{t.helpersNote}</p>
            </SectionCard>
          ) : null}
        </div>
      </div>
      {canUse ? <UseDialog card={p} open={using} onOpenChange={setUsing} /> : null}
    </PageFrame>
  );
}

function BackLink() {
  return (
    <Link href="/explore" className="inline-flex items-center gap-1.5 rounded-md text-small font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
      <ArrowLeft className="size-4" aria-hidden />
      {copy.explore.back}
    </Link>
  );
}
