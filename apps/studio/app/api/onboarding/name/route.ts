import { cookies } from 'next/headers';
import { apiFailure, apiUser, json, readJson } from '@/lib/api';
import { studioEnv } from '@/lib/env';
import { onboardingFailure, setSessionCookie } from '@/lib/onboarding-http';
import { onboarding } from '@/lib/onboarding-server';
import { publicOrigin } from '@/lib/redirect';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * The person typed the name to be called. Claims the username from it, then gets the workspace ready. Every stage is
 * saved, so a reload or a second click resumes instead of repeating; a repeat returns the same handle.
 */
export async function POST(request: Request) {
  const user = await apiUser(request, { write: true });
  if (user instanceof Response) return user;
  const body = await readJson(request);
  try {
    const out = await onboarding().submitName(user, body?.name);
    if (out.session) await setSessionCookie(await cookies(), out.session, studioEnv().sessionJwtSecret, publicOrigin(request));
    // The Zynd ID is public (it is on the passport): the issuance moment draws the picture from it.
    return json(200, { profile: out.profile, next: out.next, zyndId: out.session?.did ?? null });
  } catch (err) {
    return onboardingFailure(err) ?? apiFailure(err, 'POST /api/onboarding/name');
  }
}
