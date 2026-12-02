import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NameForm } from '@/components/name-form';
import { OnboardingFrame } from '@/components/onboarding-frame';
import { copy } from '@/lib/copy';
import { isPreview } from '@/lib/env';
import { onboarding } from '@/lib/onboarding-server';
import { routeFor } from '@/lib/onboarding-route';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: copy.name.title };
export const dynamic = 'force-dynamic';

/** The name step: type the name to be called, and get a username. Resumes by itself when it was interrupted. */
export default async function NamePage() {
  const user = await requireUser();
  if (isPreview()) {
    return (
      <OnboardingFrame>
        <NameForm initialName={user.name} handle={null} stage="name" picture={user.picture} preview />
      </OnboardingFrame>
    );
  }
  const profile = onboarding().profile(user);
  // Only someone who has chosen, and has not finished, belongs here.
  if (!profile.experience || profile.stage === 'done' || profile.stage === 'choose') redirect(routeFor(profile));
  return (
    <OnboardingFrame>
      <NameForm initialName={profile.displayName ?? user.name} handle={profile.handle} stage={profile.stage} picture={user.picture} preview={false} experience={profile.experience} />
    </OnboardingFrame>
  );
}
