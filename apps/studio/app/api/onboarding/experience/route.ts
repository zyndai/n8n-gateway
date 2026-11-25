import { cookies } from 'next/headers';
import { apiFailure, apiUser, json, readJson } from '@/lib/api';
import type { ChooseExperienceBody } from '@/lib/contracts';
import { studioEnv } from '@/lib/env';
import { onboardingFailure, setSessionCookie } from '@/lib/onboarding-http';
import { onboarding } from '@/lib/onboarding-server';
import { publicOrigin } from '@/lib/redirect';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** The person chose Guided or Developer. Nothing is provisioned for Developer. A person who already has an identity keeps it. */
export async function POST(request: Request) {
  const user = await apiUser(request, { write: true });
  if (user instanceof Response) return user;
  const body = (await readJson(request)) as Partial<ChooseExperienceBody> | null;
  if (body?.experience !== 'guided' && body?.experience !== 'developer') return json(400, { error: 'bad-input' });
  try {
    const out = await onboarding().choose(user, body.experience);
    if (out.session) await setSessionCookie(await cookies(), out.session, studioEnv().sessionJwtSecret, publicOrigin(request));
    return json(200, { profile: out.profile, next: out.next });
  } catch (err) {
    return onboardingFailure(err) ?? apiFailure(err, 'POST /api/onboarding/experience');
  }
}
