import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ConfigError, studioEnv } from './env';
import { onboarding } from './onboarding-server';
import { publicOrigin, safeNextIn } from './redirect';
import { SESSION_COOKIE, SESSION_MAX_AGE_S, sealSession } from './session-cookie';
import { createClient } from './supabase/server';
import { SetupError } from './setup';

/** What Google gave us, as Supabase stores it. */
export function googleName(meta: Record<string, unknown> | undefined): string {
  const v = meta?.full_name ?? meta?.name;
  return typeof v === 'string' ? v : '';
}

/**
 * After Google, or when the setup cookie is missing: check the Supabase user, then send them where their
 * onboarding stands (docs/studio/DESIGN.md §2.1). A new person goes to the choice, with nothing provisioned yet.
 * Only a person who is done gets the session cookie, and the page they asked for (when it is in their own area). Failures go back to the
 * sign-in page with a plain reason, and never show a stack trace.
 */
export async function finishSignIn(request: Request, nextPath: string | null): Promise<NextResponse> {
  const origin = publicOrigin(request);
  const to = (path: string) => NextResponse.redirect(new URL(path, origin), 303);
  try {
    const env = studioEnv();
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return to('/sign-in?error=callback');

    const out = await onboarding().resume({ id: user.id, name: googleName(user.user_metadata), email: user.email ?? '' });
    if (!out.session) return to(out.next);

    (await cookies()).set(SESSION_COOKIE, sealSession(out.session, env.sessionJwtSecret), {
      httpOnly: true,
      secure: origin.startsWith('https://'),
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_S,
    });
    return to(safeNextIn(out.next.startsWith('/developer') ? 'developer' : 'guided', nextPath, out.next));
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error(err.message);
      return to('/sign-in?error=config');
    }
    // The step and reason are for the logs; the person sees a plain sentence.
    console.error(err instanceof SetupError ? `sign-in setup failed at "${err.step}": ${err.message}` : `sign-in failed: ${(err as Error).message}`);
    return to('/sign-in?error=setup');
  }
}
