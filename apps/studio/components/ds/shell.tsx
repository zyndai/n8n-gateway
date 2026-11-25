'use client';

// The app shell (DESIGN_SYSTEM §3.1): a 270px white sidebar on desktop, a slide-in sheet below 1024px.
// Presentational only: pages decide what goes in it (P2 wires it to the session and the assistants).
import Link from 'next/link';
import * as React from 'react';
import { ChevronsUpDown, CloudOff, Menu, Shield, ShieldAlert, ShieldCheck, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/logo';
import { Avatar, AvatarBadge, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { copy } from '@/lib/copy';
import type { PassportState, Readiness } from '@/lib/contracts';
import { cn } from '@/lib/utils';
import { Star4 } from './icons/star4';

// ------------------------------------------------------------------------------------------------ AppShell

export function AppShell({ sidebar, children, className }: { sidebar: React.ReactNode; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--sidebar-width)] border-r border-sidebar-border bg-sidebar lg:block" aria-label="Main">
        {sidebar}
      </aside>

      {/* Narrow screens: a slim bar with the menu button, the sidebar in a sheet */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface/90 px-4 backdrop-blur lg:hidden">
        <Button variant="ghost" size="icon-sm" aria-label={copy.ds.openMenu} onClick={() => setOpen(true)}>
          <Menu />
        </Button>
        <Logo />
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">{copy.ds.openMenu}</SheetTitle>
          {/* Closing on navigation: any link click inside closes the sheet. */}
          <div className="h-full" onClickCapture={(e) => ((e.target as HTMLElement).closest('a') ? setOpen(false) : undefined)}>
            {sidebar}
          </div>
        </SheetContent>
      </Sheet>

      <main className={cn('min-w-0 lg:pl-[var(--sidebar-width)]', className)}>{children}</main>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ Sidebar

/** Sidebar layout: `top` (profile), the scrolling middle (nav, assistants), `bottom` (settings, share card). */
export function Sidebar({ top, children, bottom }: { top: React.ReactNode; children: React.ReactNode; bottom?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-5 px-4 pt-5 pb-4">
      <div>{top}</div>
      <nav className="-mx-1 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-1">{children}</nav>
      {bottom ? <div className="flex flex-col gap-3">{bottom}</div> : null}
    </div>
  );
}

export function SidebarNavItem({ href, icon: Icon, label, active, count }: { href: string; icon: LucideIcon; label: string; active?: boolean; count?: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex h-10 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium text-foreground/80 transition-colors hover:bg-lavender-softer hover:text-foreground',
        active && 'bg-lavender-soft text-foreground hover:bg-lavender-soft',
      )}
    >
      <Icon className={cn('size-[19px] text-muted-foreground transition-colors group-hover:text-foreground', active && 'text-primary group-hover:text-primary')} aria-hidden />
      <span className="flex-1 truncate">{label}</span>
      {count ? (
        <Badge variant="count" aria-label={`${count}`}>
          {count}
        </Badge>
      ) : null}
    </Link>
  );
}

export function SidebarNav({ children }: { children: React.ReactNode }) {
  return <ul className="flex flex-col gap-1 [&>li]:list-none">{React.Children.map(children, (c) => (c ? <li>{c}</li> : null))}</ul>;
}

export function SidebarSection({ title, action, children }: { title: string; action?: { label: string; href: string }; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 border-t border-border pt-4">
      <div className="flex items-center justify-between px-3 pb-1">
        <h2 className="text-small font-semibold text-foreground">{title}</h2>
        {action ? (
          <Button asChild variant="soft" size="xs">
            <Link href={action.href}>+ {action.label}</Link>
          </Button>
        ) : null}
      </div>
      <ul className="flex flex-col gap-0.5 [&>li]:list-none">{React.Children.map(children, (c) => (c ? <li>{c}</li> : null))}</ul>
    </section>
  );
}

export type MarkerTone = 'purple' | 'indigo' | 'teal';
const MARKERS: MarkerTone[] = ['purple', 'indigo', 'teal'];
const markerBg: Record<MarkerTone, string> = { purple: 'bg-primary', indigo: 'bg-indigo', teal: 'bg-teal' };

/** A stable colour for an assistant, from its id. */
export function markerFor(id: string): MarkerTone {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return MARKERS[h % MARKERS.length] ?? 'purple';
}

export function SidebarAssistantItem({ href, name, marker, readiness, active }: { href: string; name: string; marker: MarkerTone; readiness: Readiness; active?: boolean }) {
  const muted = readiness !== 'ready';
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn('flex h-9 items-center gap-3 rounded-md px-3 text-sm text-foreground/80 transition-colors hover:bg-lavender-softer hover:text-foreground', active && 'bg-lavender-soft text-foreground')}
    >
      <span className={cn('size-2.5 shrink-0 rounded-[3px]', markerBg[marker], muted && 'opacity-40')} aria-hidden />
      <span className={cn('flex-1 truncate', muted && 'text-muted-foreground')}>{name}</span>
      {muted ? <span className="sr-only">{readiness === 'paused' ? copy.status.paused : copy.ds.passport.draft}</span> : null}
    </Link>
  );
}

// ------------------------------------------------------------------------------------------------ Profile selector

export interface ProfileMenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect?: () => void;
  href?: string;
  destructive?: boolean;
}

const passportDot: Partial<Record<PassportState, string>> = { verified: 'bg-mint', failed: 'bg-pink-ink', unavailable: 'bg-orange-ink' };

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase() || '·';
}

/** The owner passport chip at the top of the sidebar: who you are, your @handle and whether your identity checks out. */
export function ProfileSelector({ name, handle, passport, menu }: { name: string; handle: string; passport: PassportState; menu: ProfileMenuItem[] }) {
  const StateIcon = passport === 'verified' ? ShieldCheck : passport === 'failed' ? ShieldAlert : passport === 'unavailable' ? CloudOff : Shield;
  const stateTone = passport === 'verified' ? 'text-mint-ink' : passport === 'failed' ? 'text-pink-ink' : passport === 'unavailable' ? 'text-orange-ink' : 'text-muted-foreground';
  const stateLabel = copy.ds.passport.short[passport === 'verified' ? 'verified' : passport === 'failed' ? 'failed' : passport === 'unavailable' ? 'unavailable' : 'claimed'];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-card border border-border bg-surface p-2.5 pr-3 text-left transition-colors outline-none hover:bg-lavender-softer focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar size="lg">
            <AvatarFallback>{initialsOf(name)}</AvatarFallback>
            <AvatarBadge className={cn('bg-grey-ink', passportDot[passport])} aria-hidden />
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[0.9375rem] font-semibold">{name}</span>
              <StateIcon className={cn('size-3.5 shrink-0', stateTone)} aria-hidden />
              <span className="sr-only">{stateLabel}</span>
            </span>
            <span className="block truncate text-small text-muted-foreground" title={`@${handle} · ${stateLabel}`}>
              @{handle}
            </span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
        <DropdownMenuLabel className="text-small font-normal text-muted-foreground">@{handle}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {menu.map((m) => {
          const Icon = m.icon;
          const inner = (
            <>
              {Icon ? <Icon /> : null}
              {m.label}
            </>
          );
          return m.href ? (
            <DropdownMenuItem key={m.label} asChild variant={m.destructive ? 'destructive' : 'default'}>
              <Link href={m.href}>{inner}</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={m.label} onSelect={m.onSelect} variant={m.destructive ? 'destructive' : 'default'}>
              {inner}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ------------------------------------------------------------------------------------------------ Promo card

/** The gradient card at the bottom of the sidebar (e.g. "Share Flight Watch with other businesses on Zynd"). */
export function PromoCard({ title, body, action }: { title: string; body?: string; action: { label: string; href?: string; onClick?: () => void } }) {
  return (
    <div className="relative overflow-hidden rounded-card bg-brand-gradient p-4 text-white">
      <Star4 className="pointer-events-none absolute -top-3 -right-3 size-20 text-white/15" />
      <div className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
        <Star4 className="size-4" />
        zynd
      </div>
      <p className="mt-2 text-sm leading-snug font-medium">{title}</p>
      {body ? <p className="mt-1 text-small text-white/80">{body}</p> : null}
      {action.href ? (
        <Button asChild size="sm" className="mt-3 bg-white text-primary-strong hover:bg-white/90">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : (
        <Button size="sm" className="mt-3 bg-white text-primary-strong hover:bg-white/90" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
