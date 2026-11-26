'use client';

import { LogOut, Settings, ShieldCheck } from '@/components/icons';
import type { ProfileMenuItem } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import { copy } from '@/lib/copy';

/** Signing out is a form post (the route clears both cookies and redirects). */
export function signOut(): void {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = '/auth/sign-out';
  document.body.append(form);
  form.submit();
}

/** The account menu: your passport, settings and (outside preview) sign out. Used by the sidebar card and the toolbar. */
export function useAccountMenu(preview: boolean): ProfileMenuItem[] {
  const { openOwner } = usePassports();
  return [
    { label: copy.shell.yourPassport, icon: ShieldCheck, onSelect: openOwner },
    { label: copy.shell.settings, icon: Settings, href: '/settings' },
    ...(preview ? [] : [{ label: copy.shell.signOut, icon: LogOut, destructive: true, onSelect: signOut }]),
  ];
}
