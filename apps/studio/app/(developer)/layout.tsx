import { DeveloperFrame } from '@/components/developer/developer-frame';
import { developerEnv, isPreview } from '@/lib/env';
import { requireDeveloperSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

/**
 * The developer portal (docs/DEVELOPER_PORTAL_PLAN.md): only a finished developer account gets in. A guided person is sent to
 * their own front page, anyone else to setup. Nothing is read here: every page asks the portal's routes for its own data.
 */
export default async function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const session = await requireDeveloperSession();
  const env = developerEnv();
  return (
    <DeveloperFrame owner={{ name: session.name || session.handle, handle: session.handle, zyndId: session.did }} env={{ preview: isPreview(), n8nUrl: env.n8nUrl, gatewayUrl: env.gatewayUrl }}>
      {children}
    </DeveloperFrame>
  );
}
