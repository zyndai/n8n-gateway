import 'server-only';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { ConfigError, isPreview, sessionEnv } from './env';
import { SESSION_COOKIE, openSession, type StudioSession } from './session-cookie';
import { safeNext } from './redirect';
import { createClient } from './supabase/server';
import { getStore } from './store/server';
import type { Viewer } from './types';

/** The sample person in preview mode. */
export const PREVIEW_SESSION: StudioSession = {
  uid: 'preview-user',
  did: 'zns:dev:preview',
  handle: 'ada-lovelace-x7k2',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
};

export const toViewer = (s: StudioSession): Viewer => ({ name: s.name || s.handle, email: s.email, handle: s.handle });

/**
 * Asks Supabase who is signed in. That is a network call, so it is made once per request: the layout, the page and
 * its metadata all share the answer. (The same goes for the session below: one object per request also lets the
 * per-request caches in `data.ts`, which are keyed by it, work across the layout and the page.)
 */
const authUser = cache(async () => (await createClient()).auth.getUser());

/**
 * The signed-in person, or null. Two things must agree: Supabase says who is signed in (revalidated on every
 * request), and Studio's own cookie says that same user has finished the silent setup.
 */
export const getSession = cache(async (): Promise<StudioSession | null> => {
  if (isPreview()) return PREVIEW_SESSION;
  const env = sessionEnv();
  const { data } = await authUser();
  if (!data.user) return null;
  const sealed = openSession((await cookies()).get(SESSION_COOKIE)?.value, env.sessionJwtSecret);
  return sealed && sealed.uid === data.user.id ? sealed : null;
});

/** For pages and server actions: the session, or a redirect to sign in (or to finish setup). */
export async function requireSession(next?: string): Promise<StudioSession> {
  let session: StudioSession | null;
  let signedIn = false;
  try {
    session = await getSession();
    // Signed in with Google but no (or an out-of-date) setup cookie: finish setup instead of asking to sign in again.
    if (!session && !isPreview()) signedIn = Boolean((await authUser()).data.user);
  } catch (err) {
    if (err instanceof ConfigError) redirect('/sign-in?error=config');
    throw err;
  }
  if (session) return session;
  // The page asked for (set by proxy.ts) is where setup should lead back to, whichever of layout or page redirects.
  const asked = next ?? (await headers()).get('x-studio-path');
  redirect(signedIn ? `/auth/setup?next=${encodeURIComponent(safeNext(asked))}` : '/sign-in');
}

/** Who is signed in with Google, before (or without) Studio's own setup cookie. */
export interface SignedInUser {
  id: string;
  name: string;
  email: string;
  /** The Google profile picture, when the account has one. */
  picture: string | null;
}

export const PREVIEW_USER: SignedInUser = { id: PREVIEW_SESSION.uid, name: PREVIEW_SESSION.name, email: PREVIEW_SESSION.email, picture: null };

function nameOf(meta: Record<string, unknown> | undefined): string {
  const v = meta?.full_name ?? meta?.name;
  return typeof v === 'string' ? v : '';
}

function pictureOf(meta: Record<string, unknown> | undefined): string | null {
  const v = meta?.avatar_url ?? meta?.picture;
  return typeof v === 'string' && v.startsWith('https://') ? v : null;
}

/** The Supabase user, or null. For the pages that come before the setup cookie exists (the choice, the name step). */
export const getSignedInUser = cache(async (): Promise<SignedInUser | null> => {
  if (isPreview()) return PREVIEW_USER;
  sessionEnv();
  const { data } = await authUser();
  return data.user ? { id: data.user.id, name: nameOf(data.user.user_metadata), email: data.user.email ?? '', picture: pictureOf(data.user.user_metadata) } : null;
});

/** For pages outside the app shell: the person signed in with Google, or a redirect to sign in. */
export async function requireUser(): Promise<SignedInUser> {
  let user: SignedInUser | null;
  try {
    user = await getSignedInUser();
  } catch (err) {
    if (err instanceof ConfigError) redirect('/sign-in?error=config');
    throw err;
  }
  if (!user) redirect('/sign-in');
  return user;
}

/**
 * True when this person's account is guided and finished: the only state that may use the guided pages and routes
 * (docs/studio/DESIGN.md §2.4). The experience is a preference; ownership of what they open is checked separately.
 */
export function isGuidedDone(uid: string): boolean {
  const a = getStore().accounts.get(uid);
  return a?.experience === 'guided' && a.stage === 'done';
}

/** True when this person's account is a finished developer account: the only state that may use the developer pages and routes. */
export function isDeveloperDone(uid: string): boolean {
  const a = getStore().accounts.get(uid);
  return a?.experience === 'developer' && a.stage === 'done' && Boolean(a.developerId);
}

/**
 * For the developer pages: the session, and a finished developer account. A guided person is sent to their own front
 * page; anyone else is sent to setup, which routes them by their stage.
 */
export async function requireDeveloperSession(next?: string): Promise<StudioSession> {
  const session = await requireSession(next);
  if (isPreview() || isDeveloperDone(session.uid)) return session;
  if (isGuidedDone(session.uid)) redirect('/home');
  const asked = next ?? (await headers()).get('x-studio-path');
  redirect(`/auth/setup?next=${encodeURIComponent(safeNext(asked, '/developer'))}`);
}

/**
 * For the guided pages: the session, and a guided account that is done. Anyone else is sent to setup, which routes
 * them by their stage: to the choice, the name step or the developer preview.
 */
export async function requireGuidedSession(next?: string): Promise<StudioSession> {
  const session = await requireSession(next);
  if (isPreview() || isGuidedDone(session.uid)) return session;
  const asked = next ?? (await headers()).get('x-studio-path');
  redirect(`/auth/setup?next=${encodeURIComponent(safeNext(asked))}`);
}
