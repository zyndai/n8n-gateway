'use client';

// The developer portal's sidebar and toolbar: the same shell as the guided app, with the developer's own pages.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Bot, BookOpen, Calls, ExternalLink, Home, KeyRound, LogOut, MoreHorizontal, Server, Wallet } from '@/components/icons';
import { signOut } from '@/components/account-menu';
import { useSignIn } from '@/components/developer/n8n-signin';
import { ProfileSelector, Sidebar, SidebarNavItem, SidebarSection } from '@/components/ds';
import { Logo } from '@/components/logo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { dev } from '@/lib/copy-dev';
import { identiconSeed } from '@/lib/identicon';

export interface DevOwner {
  name: string;
  handle: string;
  zyndId: string;
}

const NAV = [
  { href: '/developer', icon: Home, label: dev.nav.overview, exact: true },
  { href: '/developer/n8n', icon: Server, label: dev.nav.n8n },
  { href: '/developer/keys', icon: KeyRound, label: dev.nav.keys },
  { href: '/developer/usage', icon: Activity, label: dev.nav.usage },
  { href: '/developer/agents', icon: Bot, label: dev.nav.agents },
  { href: '/developer/calls', icon: Calls, label: dev.nav.calls },
  { href: '/developer/wallet', icon: Wallet, label: dev.nav.wallet },
] as const;

export function DevSidebar({ owner, preview }: { owner: DevOwner; preview: boolean }) {
  const path = usePathname();
  const signIn = useSignIn();
  const is = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(`${href}/`));
  return (
    <Sidebar
      top={
        <div className="flex items-center gap-2">
          <Logo href="/developer" />
          <Badge variant="outline">{dev.label}</Badge>
        </div>
      }
      bottom={
        <>
          {/* Always there: shows the sign-in details when the account is ready, else goes straight to n8n in a new tab. */}
          <button
            type="button"
            onClick={signIn.show}
            className="flex h-9 w-full items-center gap-3 rounded-md border border-transparent px-3 text-left text-body font-medium text-foreground/75 transition-colors hover:bg-track hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Server className="size-[18px] text-muted-foreground" aria-hidden />
            <span className="flex-1 truncate">{dev.openN8n}</span>
            <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden />
          </button>
          <SidebarNavItem href="/developer/docs" icon={BookOpen} label={dev.nav.docs} active={is('/developer/docs')} />
          <ProfileSelector
            name={owner.name}
            handle={owner.handle}
            passport="claimed"
            seed={identiconSeed({ zyndId: owner.zyndId })}
            menu={preview ? [{ label: dev.nav.docs, icon: BookOpen, href: '/developer/docs' }] : [{ label: dev.nav.docs, icon: BookOpen, href: '/developer/docs' }, { label: dev.signOut, icon: LogOut, destructive: true, onSelect: signOut }]}
          />
        </>
      }
    >
      <SidebarSection title={dev.nav.section}>
        {NAV.map((n) => (
          <SidebarNavItem key={n.href} href={n.href} icon={n.icon} label={n.label} active={is(n.href, 'exact' in n ? n.exact : false)} />
        ))}
      </SidebarSection>
    </Sidebar>
  );
}

export function DevToolbarEnd({ handle, preview }: { handle: string; preview: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={dev.nav.account}>
          <MoreHorizontal className="size-[18px]" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel className="text-small font-normal text-muted-foreground">@{handle}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/developer/docs">
            <BookOpen />
            {dev.nav.docs}
          </Link>
        </DropdownMenuItem>
        {preview ? null : (
          <DropdownMenuItem variant="destructive" onSelect={signOut}>
            <LogOut />
            {dev.signOut}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
