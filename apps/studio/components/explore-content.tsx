'use client';

// Explore (C6): search, then cards. Reads the browser's data cache; the words typed are sent once the person stops typing.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Compass, Search } from '@/components/icons';
import { EmptyState } from '@/components/ds';
import { Bone } from '@/components/ds/skeletons';
import { ExploreCardView } from '@/components/explore-card';
import { PageFrame } from '@/components/page-frame';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented';
import type { ExploreKind } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { EXPLORE_PAGE } from '@/lib/explore-view';
import { useExplore } from '@/lib/queries';

export function ExploreGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label={copy.explore.title}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-card border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <Bone className="size-10" />
            <Bone className="h-5 w-1/2" />
          </div>
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function ExploreContent() {
  const params = useSearchParams();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  // The tab lives in the URL (`/explore?tab=services`), so back, refresh and links keep it.
  const [kind, setKind] = useState<ExploreKind>(params.get('tab') === 'services' ? 'service' : 'agent');
  // "Show more" is remembered for one search and tab only: any other starts from the first page again.
  const [more, setMore] = useState({ key: '', extra: 0 });
  const here = `${q}|${kind}`;
  const limit = EXPLORE_PAGE + (more.key === here ? more.extra : 0);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);
  const { data, isError, isFetching, refetch } = useExplore(q, kind, limit);
  const loading = data === undefined && !isError;
  const cards = data?.cards ?? [];
  const chooseKind = (next: ExploreKind) => {
    setKind(next);
    const url = new URL(window.location.href);
    if (next === 'service') url.searchParams.set('tab', 'services');
    else url.searchParams.delete('tab');
    window.history.replaceState(null, '', url);
  };
  const t = copy.explore;
  const tab = (k: ExploreKind) => (data ? `${t.tabs[k]} · ${data.counts[k]}` : t.tabs[k]);

  return (
    <PageFrame className="space-y-6">
      <div>
        <h1 className="text-heading">{copy.explore.title}</h1>
        <p className="mt-1 max-w-2xl text-body text-muted-foreground">{copy.explore.subtitle}</p>
      </div>
      <form
        role="search"
        className="flex max-w-xl items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
        }}
      >
        <label className="sr-only" htmlFor="explore-search">
          {copy.explore.searchLabel}
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="explore-search"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={copy.explore.searchPlaceholder}
            className="h-10 w-full rounded-lg border border-input bg-surface pr-3 pl-9 text-body outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <Button type="submit" variant="outline">
          {copy.explore.search}
        </Button>
      </form>
      <SegmentedControl
        kind="radios"
        label={t.tabsLabel}
        value={kind}
        onChange={chooseKind}
        options={[
          { value: 'agent', label: tab('agent') },
          { value: 'service', label: tab('service') },
        ]}
      />
      <div aria-live="polite" className="sr-only">
        {data ? t.results(data.total, kind) : ''}
      </div>
      {isError && data === undefined ? (
        <EmptyState icon={Compass} title={copy.explore.error}>
          <Button variant="outline" onClick={() => void refetch()}>
            {copy.explore.retry}
          </Button>
        </EmptyState>
      ) : loading ? (
        <ExploreGridSkeleton />
      ) : cards.length === 0 ? (
        <EmptyState icon={Compass} title={q ? t.empty : t.emptyAll} />
      ) : (
        <>
          <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 ${isFetching ? 'opacity-70' : ''}`}>
            {cards.map((c) => (
              <ExploreCardView key={c.entityId} card={c} />
            ))}
          </div>
          {data && data.total > cards.length ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <p className="text-small text-muted-foreground">{t.showing(cards.length, data.total)}</p>
              <Button variant="outline" disabled={isFetching} onClick={() => setMore({ key: here, extra: limit })}>
                {t.showMore}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </PageFrame>
  );
}
