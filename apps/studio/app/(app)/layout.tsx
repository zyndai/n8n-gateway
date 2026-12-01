import { AppFrame } from '@/components/app-frame';
import { AppQueryProvider } from '@/components/query-provider';
import { copy } from '@/lib/copy';
import { readAssistants } from '@/lib/assistants';
import { readBalances } from '@/lib/data';
import { isPreview } from '@/lib/env';
import { appMode } from '@/lib/mode';
import { getSignedInUser, requireGuidedSession } from '@/lib/session';
import { getStore } from '@/lib/store/server';

/**
 * The guided app: only an account that chose Guided and finished setup gets in (the others are routed by their stage).
 *
 * What it reads here, the assistants, the inbox and the last passport checks, fills the browser's data cache on a full page
 * load (components/query-provider.tsx). Every page then reads from that cache, which refreshes itself in the background,
 * so a page does not wait for the server to show what the browser already has. The assistant list is answered from an old
 * copy while it is read again (lib/swr.ts), so this is quick except for the very first read after the server starts.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireGuidedSession();
  const store = getStore();
  const preview = isPreview();
  // `null` = could not be read: the browser keeps what it already has, and the pages say so if it has nothing.
  const assistants = await readAssistants(session).catch(() => null);
  // The Google picture for the person's passport. Supabase's answer is shared with the session check, so this is no extra call.
  const picture = preview ? null : await getSignedInUser().then((u) => u?.picture ?? null, () => null);

  return (
    <AppQueryProvider
      account={session.uid}
      mode={appMode()}
      seed={{
        assistants,
        inbox: store.inbox.list(session.uid, 'all', 200),
        identity: store.identity.overview(session.uid),
        // Balances come from the chain, so they are never read here; preview has sample ones and no route to read them from.
        balances: preview ? await readBalances(session) : null,
      }}
    >
      <AppFrame
        owner={{ name: session.name || session.handle, handle: session.handle, zyndId: session.did, picture, issuedAt: store.accounts.get(session.uid)?.createdAt ?? null }}
        preview={preview}
        banner={preview ? <div className="bg-track py-1 text-center text-small text-foreground">{copy.preview.banner}</div> : null}
      >
        {children}
      </AppFrame>
    </AppQueryProvider>
  );
}
