import { ExternalLink, FlaskConical } from '@/components/icons';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { OnboardingFrame } from '@/components/onboarding-frame';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import { isPreview } from '@/lib/env';
import { onboarding } from '@/lib/onboarding-server';
import { routeFor } from '@/lib/onboarding-route';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: copy.developerPreview.title };
export const dynamic = 'force-dynamic';

/** The developer preview: static, clearly labelled, with no working action. Developer accounts are never provisioned. */
export default async function DeveloperPage() {
  const user = await requireUser();
  if (!isPreview()) {
    const profile = onboarding().profile(user);
    if (profile.experience !== 'developer') redirect(routeFor(profile));
  }
  const c = copy.developerPreview;
  const dashboard = process.env.DASHBOARD_URL?.trim() || 'https://www.zynd.ai';
  return (
    <OnboardingFrame wide>
      <div className="space-y-6 rounded-card border border-border bg-card p-8 shadow-hairline">
        <div className="flex items-center gap-3">
          <h1 className="text-doc-title">{c.title}</h1>
          <Badge variant="sample">
            <FlaskConical aria-hidden />
            {c.badge}
          </Badge>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">{c.body}</p>
        <ul className="grid gap-3 sm:grid-cols-3">
          {c.examples.map((e) => (
            <li key={e.title} className="rounded-lg border border-dashed border-border p-4 opacity-80">
              <p className="text-sm font-semibold">{e.title}</p>
              <p className="mt-1 text-small text-muted-foreground">{e.body}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline">
            <a href={dashboard} target="_blank" rel="noreferrer">
              {c.dashboard}
              <ExternalLink aria-hidden />
            </a>
          </Button>
          <form action="/auth/sign-out" method="post">
            <Button type="submit" variant="ghost">
              {c.signOut}
            </Button>
          </form>
        </div>
      </div>
    </OnboardingFrame>
  );
}
