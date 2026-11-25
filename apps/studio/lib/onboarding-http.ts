import 'server-only';
import type { cookies } from 'next/headers';
import { json } from './api';
import { OnboardingError } from './onboarding';
import { SESSION_COOKIE, SESSION_MAX_AGE_S, sealSession, type StudioSession } from './session-cookie';

const STATUS: Record<OnboardingError['code'], number> = {
  already_chosen: 409,
  wrong_stage: 409,
  registry: 502,
  workspace: 502,
  name_invalid: 400,
};

/**
 * An onboarding failure as a response, or null when `err` is something else. The body carries the person's profile
 * where it helps the screen: the kept name after a registry outage, the claimed handle after a workspace failure.
 */
export function onboardingFailure(err: unknown): Response | null {
  if (!(err instanceof OnboardingError)) return null;
  if (err.code === 'registry' || err.code === 'workspace') console.error(`onboarding: ${err.code}${err.cause ? `: ${(err.cause as Error).message}` : ''}`);
  return json(STATUS[err.code], { error: err.code, ...(err.profile ? { profile: err.profile } : {}) });
}

/** Seals Studio's cookie: only ever called for a guided account that is done. */
export async function setSessionCookie(jar: Awaited<ReturnType<typeof cookies>>, session: StudioSession, secret: string, origin: string): Promise<void> {
  jar.set(SESSION_COOKIE, sealSession(session, secret), {
    httpOnly: true,
    secure: origin.startsWith('https://'),
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_S,
  });
}
