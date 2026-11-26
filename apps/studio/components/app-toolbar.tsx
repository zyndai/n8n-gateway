'use client';

// The slim toolbar over every app page (restyle R4): "+ New assistant" on the left, the review bell and an overflow menu on
// the right. No Upgrade or Share buttons. On narrow screens the shell shows the menu, the logo and the bell only.
import Link from 'next/link';
import { Bell, MoreHorizontal, Plus } from '@/components/icons';
import { useAccountMenu } from '@/components/account-menu';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { copy } from '@/lib/copy';

export function ToolbarStart() {
  return (
    <Button asChild variant="outline" size="sm">
      <Link href="/agents/new">
        <Plus aria-hidden />
        {copy.shell.newAssistant}
      </Link>
    </Button>
  );
}

export function ToolbarEnd({ needsReview, handle, preview }: { needsReview: number; handle: string; preview: boolean }) {
  const menu = useAccountMenu(preview);
  return (
    <>
      <Button asChild variant="ghost" size="icon-sm" className="relative">
        <Link href="/review" aria-label={copy.shell.reviewBell(needsReview)}>
          <Bell className="size-[18px]" aria-hidden />
          {needsReview > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] leading-4 font-semibold text-primary-foreground tabular-nums" aria-hidden>
              {needsReview}
            </span>
          ) : null}
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={copy.shell.more}>
            <MoreHorizontal className="size-[18px]" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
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
    </>
  );
}
