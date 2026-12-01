import { Settings } from '@/components/icons';
import type { Metadata } from 'next';
import { SectionCard } from '@/components/ds';
import { PageFrame } from '@/components/page-frame';
import { TrustRule } from '@/components/trust-rule';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import { requireGuidedSession } from '@/lib/session';
import { getStore } from '@/lib/store/server';

export const metadata: Metadata = { title: copy.shell.settings };
export const dynamic = 'force-dynamic';

/** Settings: who you are. The username is claimed once and does not change. */
export default async function SettingsPage() {
  const session = await requireGuidedSession('/settings');
  return (
    <PageFrame narrow>
      <SectionCard icon={Settings} title={copy.shell.settings}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-small text-muted-foreground">{copy.name.label}</dt>
            <dd className="text-body font-medium">{session.name || session.handle}</dd>
          </div>
          <div>
            <dt className="text-small text-muted-foreground">{copy.settingsPage.username}</dt>
            <dd className="text-body font-medium">@{session.handle}</dd>
          </div>
        </dl>
        <p className="mt-4 text-small text-muted-foreground">{copy.settingsPage.usernameNote}</p>
        <div className="mt-6 border-t border-border pt-5">
          <TrustRule initial={getStore().accounts.get(session.uid)?.minTrust ?? null} />
        </div>
        <form action="/auth/sign-out" method="post" className="mt-5">
          <Button type="submit" variant="outline">
            {copy.shell.signOut}
          </Button>
        </form>
      </SectionCard>
    </PageFrame>
  );
}
