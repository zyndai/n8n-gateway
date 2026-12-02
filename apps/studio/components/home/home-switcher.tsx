'use client';

// Home is one page with two modes (restyle): Chat and Overview. The server renders both once; switching only shows or
// hides them, so nothing is fetched again. The mode lives in the URL (`/home` and `/home?view=overview`), so back,
// refresh and links work. Chat fades out first (about 180 ms), then the other mode plays its own entrance.
import { createContext, useContext, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LiveBadge, ToolbarPortal, useInToolbarShell } from '@/components/ds';
import { usePrefersReducedMotion } from '@/components/home/use-count-up';
import { SegmentedControl } from '@/components/ui/segmented';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';

export type HomeView = 'chat' | 'overview';

const ViewContext = createContext<HomeView>('chat');
/** True while the Overview is the mode on screen: numbers count up and charts draw only then. */
export const useOverviewShown = () => useContext(ViewContext) === 'overview';

export function HomeSwitcher({ chat, overview, live }: { chat: React.ReactNode; overview: React.ReactNode; live: number }) {
  const params = useSearchParams();
  const wanted: HomeView = params.get('view') === 'overview' ? 'overview' : 'chat';
  const [shown, setShown] = useState<HomeView>(wanted);
  const reduced = usePrefersReducedMotion();
  // While the mode on screen is not the one asked for, it fades out (about 180 ms); then the other one takes over.
  const leaving = wanted !== shown;

  useEffect(() => {
    if (wanted === shown) return;
    const timer = window.setTimeout(() => setShown(wanted), reduced ? 0 : 180);
    return () => window.clearTimeout(timer);
  }, [wanted, shown, reduced]);

  const select = (view: HomeView) => {
    const url = new URL(window.location.href);
    if (view === 'overview') url.searchParams.set('view', 'overview');
    else url.searchParams.delete('view');
    window.history.pushState(null, '', url);
  };

  const t = copy.home.switch;
  const inShell = useInToolbarShell();
  const tabs = (
    <SegmentedControl
      kind="tabs"
      label={t.label}
      value={wanted}
      onChange={select}
      options={[
        { value: 'chat', label: t.chat, controls: 'home-chat' },
        { value: 'overview', label: t.overview, controls: 'home-overview' },
      ]}
    />
  );
  return (
    <ViewContext.Provider value={shown}>
      {/* From sm up the switch sits in the middle of the toolbar and the live count beside the bell; phones keep them here. */}
      <ToolbarPortal slot="center">{tabs}</ToolbarPortal>
      <ToolbarPortal slot="end">
        <LiveBadge count={live} />
      </ToolbarPortal>
      <div className={cn('flex flex-wrap items-center justify-between gap-3', inShell && 'sm:hidden')}>
        {tabs}
        <LiveBadge count={live} />
      </div>
      <div id="home-chat" role="tabpanel" hidden={shown !== 'chat'} className={shown === 'chat' && leaving ? 'leave' : undefined}>
        {chat}
      </div>
      <div id="home-overview" role="tabpanel" hidden={shown !== 'overview'} className={shown === 'overview' && leaving ? 'leave' : undefined}>
        {overview}
      </div>
    </ViewContext.Provider>
  );
}
