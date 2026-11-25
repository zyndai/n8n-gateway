import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { OnboardingFrame } from '@/components/onboarding-frame';
import { WelcomeChoice } from '@/components/welcome-choice';
import { isPreview } from '@/lib/env';
import { onboarding } from '@/lib/onboarding-server';
import { routeFor } from '@/lib/onboarding-route';
import { requireUser } from '@/lib/session';
import { copy } from '@/lib/copy';

export const metadata: Metadata = { title: copy.welcome.title };
export const dynamic = 'force-dynamic';

/** First stop after Google: how the person wants to use Studio. Nothing is created until they choose. */
export default async function WelcomePage() {
  const user = await requireUser();
  const preview = isPreview();
  if (!preview) {
    const profile = onboarding().profile(user);
    if (profile.experience) redirect(routeFor(profile));
  }
  return (
    <OnboardingFrame wide>
      <WelcomeChoice preview={preview} />
    </OnboardingFrame>
  );
}
