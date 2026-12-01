'use client';

import { BookOpenCheck, ClipboardCheck, Compass, Home, Settings } from '@/components/icons';
import { usePathname } from 'next/navigation';
import { PromoCard, ProfileSelector, Sidebar, SidebarAssistantItem, SidebarNavItem, SidebarSection, markerFor } from '@/components/ds';
import { useAccountMenu } from '@/components/account-menu';
import { Logo } from '@/components/logo';
import { SidebarListSkeleton } from '@/components/ds/skeletons';
import { usePassports } from '@/components/passport-provider';
import type { Readiness } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { identiconSeed } from '@/lib/identicon';

export interface SidebarAssistant {
  id: string;
  name: string;
  readiness: Readiness;
}

/** The guided app's sidebar (PRD §5): the logo, the workspace, your assistants, then the share card, settings and your account. */
export function AppSidebar({
  viewer,
  assistants,
  needsReview,
  promo,
  preview,
}: {
  viewer: { name: string; handle: string; zyndId: string };
  /** `undefined` while nothing has been read yet: the list shows placeholders. */
  assistants: SidebarAssistant[] | undefined;
  needsReview: number;
  /** A ready assistant that is not published yet, to offer sharing. */
  promo: { id: string; name: string } | null;
  preview: boolean;
}) {
  const path = usePathname();
  const { ownerState, ownerResult } = usePassports();
  const menu = useAccountMenu(preview);
  const is = (href: string) => path === href || path.startsWith(`${href}/`);
  const n = copy.shell.nav;

  return (
    <Sidebar
      top={<Logo />}
      bottom={
        <>
          {promo ? <PromoCard title={copy.shell.share.title(promo.name)} action={{ label: copy.shell.share.action, href: `/agents/${promo.id}?tab=overview#listing` }} /> : null}
          <SidebarNavItem href="/settings" icon={Settings} label={copy.shell.settings} active={is('/settings')} />
          <ProfileSelector name={viewer.name} handle={viewer.handle} passport={ownerState} seed={identiconSeed({ fingerprint: ownerResult?.subject.keyFingerprint, zyndId: viewer.zyndId })} menu={menu} />
        </>
      }
    >
      <SidebarSection title={copy.shell.workspace}>
        {/* Ask lives on Home: a conversation (/chat/…) keeps Home highlighted. */}
        <SidebarNavItem href="/home" icon={Home} label={n.home} active={path === '/home' || is('/chat')} />
        <SidebarNavItem href="/explore" icon={Compass} label={n.explore} active={is('/explore')} />
        <SidebarNavItem href="/notebook" icon={BookOpenCheck} label={n.notebook} active={is('/notebook')} />
        <SidebarNavItem href="/review" icon={ClipboardCheck} label={n.review} active={is('/review')} count={needsReview} />
      </SidebarSection>
      <SidebarSection title={copy.shell.assistants} action={{ label: copy.shell.create, href: '/agents/new' }}>
        {assistants === undefined ? (
          <SidebarListSkeleton />
        ) : assistants.length === 0 ? (
          <p className="px-3 py-1 text-small text-muted-foreground">{copy.shell.noAssistants}</p>
        ) : (
          assistants.map((a) => <SidebarAssistantItem key={a.id} href={`/agents/${a.id}`} name={a.name} marker={markerFor(a.id)} readiness={a.readiness} active={is(`/agents/${a.id}`)} />)
        )}
      </SidebarSection>
    </Sidebar>
  );
}
