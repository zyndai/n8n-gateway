'use client';

// The app shell (DESIGN_SYSTEM §3.1, restyle R4): a 270px grey sidebar on desktop (a slide-in sheet below 1024px) and a
// slim sticky toolbar over every page. Presentational only: pages decide what goes in it.
import Link from 'next/link';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronsUpDown, CloudOff, Menu, Plus, Shield, ShieldAlert, ShieldCheck, UserRound, type IconComponent } from '@/components/icons';
import { Logo } from '@/components/logo';
import { Avatar, AvatarBadge, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Identicon } from './identicon';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { copy } from '@/lib/copy';
import type { PassportState, Readiness } from '@/lib/contracts';
import { cn } from '@/lib/utils';

// ------------------------------------------------------------------------------------------------ AppShell

type ToolbarSlots = { center: HTMLElement | null; end: HTMLElement | null };
const ToolbarSlotsContext = React.createContext<ToolbarSlots | null>(null);

/** True inside an AppShell: a page can then put its own controls in the toolbar with ToolbarPortal. */
export const useInToolbarShell = () => React.useContext(ToolbarSlotsContext) !== null;

/**
 * Puts a page's own controls in the toolbar (from sm up): `center` sits in the middle of the bar, `end` just before the
 * bell. Outside an AppShell, or before the bar has mounted, it draws nothing.
 */
export function ToolbarPortal({ slot, children }: { slot: keyof ToolbarSlots; children: React.ReactNode }) {
  const node = React.useContext(ToolbarSlotsContext)?.[slot] ?? null;
  return node ? createPortal(children, node) : null;
}

export function AppShell({
  sidebar,
  toolbarStart,
  toolbarEnd,
  banner,
  children,
  className,
}: {
  sidebar: React.ReactNode;
  /** Left of the toolbar (desktop and tablet): the "+ New assistant" button. */
  toolbarStart?: React.ReactNode;
  /** Right of the toolbar: the review bell and the overflow menu. */
  toolbarEnd?: React.ReactNode;
  banner?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [center, setCenter] = React.useState<HTMLElement | null>(null);
  const [end, setEnd] = React.useState<HTMLElement | null>(null);
  const slots = React.useMemo(() => ({ center, end }), [center, end]);
  return (
    <ToolbarSlotsContext.Provider value={slots}>
    <div className="min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--sidebar-width)] border-r border-sidebar-border bg-sidebar lg:block" aria-label="Main">
        {sidebar}
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="bg-sidebar p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">{copy.ds.openMenu}</SheetTitle>
          {/* Closing on navigation: any link click inside closes the sheet. */}
          <div className="h-full" onClickCapture={(e) => ((e.target as HTMLElement).closest('a') ? setOpen(false) : undefined)}>
            {sidebar}
          </div>
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[var(--sidebar-width)]">
        {/* The toolbar: one bar on every size. Narrow screens get the menu, the logo and the bell. */}
        <header className="sticky top-0 z-30 flex h-[var(--toolbar-height)] items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label={copy.ds.openMenu} onClick={() => setOpen(true)}>
            <Menu />
          </Button>
          <span className="lg:hidden">
            <Logo />
          </span>
          {toolbarStart ? <div className="hidden items-center gap-2 sm:flex">{toolbarStart}</div> : null}
          <span className="flex-1" />
          {/* Page controls: centred in the bar, and one more just before the bell (sm and up). Empty unless a page fills them. */}
          <div ref={setCenter} className="pointer-events-none absolute inset-y-0 left-1/2 hidden -translate-x-1/2 items-center empty:hidden sm:flex [&>*]:pointer-events-auto" />
          <div ref={setEnd} className="hidden items-center empty:hidden sm:flex" />
          {toolbarEnd ? <div className="flex items-center gap-1">{toolbarEnd}</div> : null}
        </header>
        {banner}
        <main className={cn('min-w-0', className)}>{children}</main>
      </div>
    </div>
    </ToolbarSlotsContext.Provider>
  );
}

// ------------------------------------------------------------------------------------------------ Sidebar

/** Sidebar layout: `top` (the logo), the scrolling middle (nav, assistants), `bottom` (share card, settings, account). */
export function Sidebar({ top, children, bottom }: { top: React.ReactNode; children: React.ReactNode; bottom?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-4 px-3 pb-3">
      <div className="flex h-[var(--toolbar-height)] shrink-0 items-center px-2">{top}</div>
      <nav className="-mx-1 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-1">{children}</nav>
      {bottom ? <div className="flex flex-col gap-2">{bottom}</div> : null}
    </div>
  );
}

export function SidebarNavItem({ href, icon: Icon, label, active, count }: { href: string; icon: IconComponent; label: string; active?: boolean; count?: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex h-9 items-center gap-3 rounded-md border border-transparent px-3 text-body font-medium text-foreground/75 transition-[color,background-color,border-color,box-shadow] duration-[140ms] hover:bg-track hover:text-foreground motion-reduce:transition-none',
        active && 'border-border bg-surface text-foreground shadow-raised hover:bg-surface',
      )}
    >
      <Icon className="size-[18px] text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden />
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
    <section className="flex flex-col gap-1">
      <div className="flex items-center justify-between px-3 pb-1">
        <h2 className="text-caption font-medium text-muted-foreground">{title}</h2>
        {action ? (
          <Link
            href={action.href}
            className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-caption font-medium text-muted-foreground outline-none transition-colors hover:bg-track hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-3" aria-hidden />
            {action.label}
          </Link>
        ) : null}
      </div>
      <ul className="flex flex-col gap-0.5 [&>li]:list-none">{React.Children.map(children, (c) => (c ? <li>{c}</li> : null))}</ul>
    </section>
  );
}

/** The small marker colours of an assistant: violet, cyan and gold. */
export type MarkerTone = 'violet' | 'cyan' | 'gold';
const MARKERS: MarkerTone[] = ['violet', 'cyan', 'gold'];
export const markerBg: Record<MarkerTone, string> = { violet: 'bg-violet', cyan: 'bg-cyan', gold: 'bg-gold' };
/** A soft tile (background and ink) in the marker colour. */
export const markerSoft: Record<MarkerTone, string> = { violet: 'bg-violet-soft text-violet-ink', cyan: 'bg-cyan-soft text-cyan-ink', gold: 'bg-gold-soft text-gold-ink' };

export function hashFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/** A stable colour for an assistant, from its id. */
export function markerFor(id: string): MarkerTone {
  return MARKERS[hashFor(id) % MARKERS.length] ?? 'violet';
}

export function SidebarAssistantItem({ href, name, marker, readiness, active }: { href: string; name: string; marker: MarkerTone; readiness: Readiness; active?: boolean }) {
  const muted = readiness !== 'ready';
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn('flex h-9 items-center gap-3 rounded-md border border-transparent px-3 text-body text-foreground/75 transition-[color,background-color,border-color,box-shadow] duration-[140ms] hover:bg-track hover:text-foreground motion-reduce:transition-none', active && 'border-border bg-surface text-foreground shadow-raised hover:bg-surface')}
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
  icon?: IconComponent;
  onSelect?: () => void;
  href?: string;
  destructive?: boolean;
}

const passportDot: Partial<Record<PassportState, string>> = { verified: 'bg-mint', failed: 'bg-pink-ink', unavailable: 'bg-orange-ink' };
const PROFILE_AVATAR_COLUMNS = 3;
const PROFILE_AVATAR_ROWS = 2;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase() || '·';
}

/** The owner passport chip at the top of the sidebar: who you are, your @handle and whether your identity checks out. */
export function ProfileSelector({ name, handle, passport, seed, menu }: { name: string; handle: string; passport: PassportState; seed?: string; menu: ProfileMenuItem[] }) {
  const portrait = hashFor(handle) % (PROFILE_AVATAR_COLUMNS * PROFILE_AVATAR_ROWS);
  const column = portrait % PROFILE_AVATAR_COLUMNS;
  const row = Math.floor(portrait / PROFILE_AVATAR_COLUMNS);
  const StateIcon = passport === 'verified' ? ShieldCheck : passport === 'failed' ? ShieldAlert : passport === 'unavailable' ? CloudOff : Shield;
  const stateTone = passport === 'verified' ? 'text-mint-ink' : passport === 'failed' ? 'text-pink-ink' : passport === 'unavailable' ? 'text-orange-ink' : 'text-muted-foreground';
  const stateLabel = copy.ds.passport.short[passport === 'verified' ? 'verified' : passport === 'failed' ? 'failed' : passport === 'unavailable' ? 'unavailable' : 'claimed'];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-tour="profile"
          className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-2 pr-2.5 text-left transition-colors duration-[140ms] outline-none hover:bg-track focus-visible:ring-2 focus-visible:ring-ring"
        >
          {seed ? (
            <span className="relative">
              <Identicon seed={seed} size={36} className="rounded-full" />
              <span className={cn('absolute right-0 bottom-0 size-2.5 rounded-full bg-grey-ink ring-2 ring-surface', passportDot[passport])} aria-hidden />
            </span>
          ) : (
            <Avatar>
              <AvatarFallback className="relative overflow-hidden" aria-hidden>
                <UserRound className="size-4" />
                <span
                  className="absolute inset-0 bg-[url('/profile-avatars.webp')] bg-no-repeat"
                  style={{
                    backgroundSize: `${PROFILE_AVATAR_COLUMNS * 100}% ${PROFILE_AVATAR_ROWS * 100}%`,
                    backgroundPosition: `${column * 100 / (PROFILE_AVATAR_COLUMNS - 1)}% ${row * 100 / (PROFILE_AVATAR_ROWS - 1)}%`,
                  }}
                />
              </AvatarFallback>
              <AvatarBadge className={cn('bg-grey-ink', passportDot[passport])} aria-hidden />
            </Avatar>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-body font-semibold">{name}</span>
              <StateIcon className={cn('size-3.5 shrink-0', stateTone)} aria-hidden />
              <span className="sr-only">{stateLabel}</span>
            </span>
            <span className="block truncate text-caption text-muted-foreground" title={`@${handle} · ${stateLabel}`}>
              @{handle}
            </span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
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

/** The share card at the bottom of the sidebar (e.g. "Share Flight Watch with other businesses on Zynd"): white, outlined, a black button. */
export function PromoCard({ title, body, action }: { title: string; body?: string; action: { label: string; href?: string; onClick?: () => void } }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-3.5">
      <p className="text-small leading-snug font-medium">{title}</p>
      {body ? <p className="mt-1 text-small text-muted-foreground">{body}</p> : null}
      {action.href ? (
        <Button asChild size="sm" className="mt-3 w-full">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : (
        <Button size="sm" className="mt-3 w-full" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ Live badge

/** "Live · 2": how many assistants are published and ready. With none it says so, in grey. */
export function LiveBadge({ count, className }: { count: number; className?: string }) {
  const live = count > 0;
  return (
    <span
      role="status"
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-md border bg-surface px-2.5 text-small font-medium',
        live ? 'border-mint/60 text-foreground' : 'border-border text-muted-foreground',
        className,
      )}
    >
      <span className={cn('size-2 rounded-full', live ? 'bg-mint' : 'bg-grey-ink/40')} aria-hidden />
      {live ? (
        <>
          {copy.shell.live.label}
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-mint-soft px-1.5 text-caption font-semibold text-mint-ink tabular-nums">{count}</span>
        </>
      ) : (
        copy.shell.live.none
      )}
    </span>
  );
}
