'use client';

import { Activity, ClipboardCheck, Home, LogOut, MessageSquare, Settings, ShieldCheck } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { PromoCard, ProfileSelector, Sidebar, SidebarAssistantItem, SidebarNav, SidebarNavItem, SidebarSection, markerFor } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import type { Readiness } from '@/lib/contracts';
import { copy } from '@/lib/copy';

export interface SidebarAssistant {
  id: string;
  name: string;
  readiness: Readiness;
}

/** The guided app's sidebar (PRD §5): who you are, the four places, your assistants, settings and the share card. */
export function AppSidebar({
  viewer,
  assistants,
  needsReview,
  promo,
  preview,
}: {
  viewer: { name: string; handle: string };
  assistants: SidebarAssistant[];
  needsReview: number;
  /** A ready assistant that is not published yet, to offer sharing. */
  promo: { id: string; name: string } | null;
  preview: boolean;
}) {
  const path = usePathname();
  const { ownerState, openOwner } = usePassports();
  const is = (href: string) => path === href || path.startsWith(`${href}/`);
  const n = copy.shell.nav;

  return (
    <Sidebar
      top={
        <ProfileSelector
          name={viewer.name}
          handle={viewer.handle}
          passport={ownerState}
          menu={[
            { label: copy.shell.yourPassport, icon: ShieldCheck, onSelect: openOwner },
            { label: copy.shell.settings, icon: Settings, href: '/settings' },
            ...(preview ? [] : [{ label: copy.shell.signOut, icon: LogOut, destructive: true, onSelect: () => signOut() }]),
          ]}
        />
      }
      bottom={
        <>
          {promo ? <PromoCard title={copy.shell.share.title(promo.name)} action={{ label: copy.shell.share.action, href: `/agents/${promo.id}?tab=overview#listing` }} /> : null}
          <SidebarNavItem href="/settings" icon={Settings} label={copy.shell.settings} active={is('/settings')} />
        </>
      }
    >
      <SidebarNav>
        <SidebarNavItem href="/home" icon={Home} label={n.home} active={path === '/home'} />
        <SidebarNavItem href="/chat" icon={MessageSquare} label={n.ask} active={is('/chat')} />
        <SidebarNavItem href="/review" icon={ClipboardCheck} label={n.review} active={is('/review')} count={needsReview} />
        <SidebarNavItem href="/activity" icon={Activity} label={n.activity} active={is('/activity')} />
      </SidebarNav>
      <SidebarSection title={copy.shell.assistants} action={{ label: copy.shell.create, href: '/agents/new' }}>
        {assistants.length === 0 ? (
          <p className="px-3 py-1 text-small text-muted-foreground">{copy.shell.noAssistants}</p>
        ) : (
          assistants.map((a) => <SidebarAssistantItem key={a.id} href={`/agents/${a.id}`} name={a.name} marker={markerFor(a.id)} readiness={a.readiness} active={is(`/agents/${a.id}`)} />)
        )}
      </SidebarSection>
    </Sidebar>
  );
}

/** Signing out is a form post (the route clears both cookies and redirects). */
function signOut(): void {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = '/auth/sign-out';
  document.body.append(form);
  form.submit();
}
