'use client';

// The developer portal's frame (docs/DEVELOPER_PORTAL_PLAN.md, P2.1): the app shell, the sidebar and the data cache.
import { AppShell } from '@/components/ds';
import { DevSidebar, DevToolbarEnd, type DevOwner } from '@/components/developer/dev-sidebar';
import { SignInProvider } from '@/components/developer/n8n-signin';
import { dev } from '@/lib/copy-dev';
import { DeveloperProviders, type DevEnv } from '@/lib/developer-client';

export function DeveloperFrame({ owner, env, children }: { owner: DevOwner; env: DevEnv; children: React.ReactNode }) {
  return (
    <DeveloperProviders env={env}>
      <AppShell
        toolbarEnd={<DevToolbarEnd handle={owner.handle} preview={env.preview} />}
        banner={env.preview ? <div className="bg-track py-1 text-center text-small text-foreground">{dev.preview.note}</div> : null}
        sidebar={<DevSidebar owner={owner} preview={env.preview} />}
      >
        <SignInProvider>{children}</SignInProvider>
      </AppShell>
    </DeveloperProviders>
  );
}
