'use client';

import { LogOut, Rocket, Settings, ShieldCheck } from '@/components/icons';
import type { ProfileMenuItem } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import { copy } from '@/lib/copy';
import { clearSavedCache } from '@/lib/persist-cache';

/** Signing out is a form post (the route clears both cookies and redirects); it first clears the browser's saved data. */
export function signOut(): void {
  // Nothing of this person stays behind in the tab (the saved copy of their lists).
  clearSavedCache();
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
    { label: copy.shell.tour, icon: Rocket, href: '/home?tour=1' },
    ...(preview ? [] : [{ label: copy.shell.signOut, icon: LogOut, destructive: true, onSelect: signOut }]),
  ];
}
