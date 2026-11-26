import type { Metadata } from 'next';
import { AssistantsCard, type AssistantRow } from '@/components/assistants-card';
import { BalanceCard } from '@/components/balance-card';
import { HomeChat } from '@/components/home/home-chat';
import { HomeSwitcher } from '@/components/home/home-switcher';
import { Overview } from '@/components/home/overview';
import { PageFrame } from '@/components/page-frame';
import { ReviewCard } from '@/components/review-card';
import { unavailableBalanceView } from '@/lib/balances';
import { copy } from '@/lib/copy';
import { listAgents, readBalances } from '@/lib/data';
import { isPreview } from '@/lib/env';
import { firstName } from '@/lib/format';
import { requireGuidedSession } from '@/lib/session';
import { readinessOf } from '@/lib/status';
import { getStore } from '@/lib/store/server';

export const metadata: Metadata = { title: copy.home.title };
export const dynamic = 'force-dynamic';

/**
 * Home: one page, two modes. Chat is where you ask; Overview is what your assistants did and what needs you (PRD R4).
 * Both are drawn once here and the switch only shows or hides them.
 */
export default async function HomePage() {
  const session = await requireGuidedSession('/home');
  const store = getStore();
  const preview = isPreview();
  const agents = await listAgents(session).catch(() => []);
  const ids = agents.map((a) => a.id);
  // The chain can be slow or down: the page draws with "couldn't load" instead of waiting or showing $0.00.
  const balances = await readBalances(session).catch(() => unavailableBalanceView(ids));

  const inbox = store.inbox.list(session.uid, 'all', 100);
  const owner = store.identity.overview(session.uid).owner;
  const sources = agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a) }));
  const rows: AssistantRow[] = agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a), balance: balances.byAssistant[a.id] }));
  const resolved = store.activity.count(session.uid, 'review_approved') + store.activity.count(session.uid, 'review_dismissed');
  const live = agents.filter((a) => a.entityId !== null && readinessOf(a).readiness === 'ready').length;
  const open = store.inbox.countOpen(session.uid);

  return (
    <PageFrame className="space-y-5">
      <HomeSwitcher
        live={live}
        chat={<HomeChat name={firstName(session.name || session.handle)} assistants={sources} reviewCount={open} hasAssistants={agents.length > 0} reviewed={resolved > 0} verified={owner?.status === 'verified'} />}
        overview={<Overview review={<ReviewCard id="review" initial={inbox} preview={preview} limit={5} seeAll />} assistants={<AssistantsCard assistants={rows} />} balance={<BalanceCard initial={balances.you} preview={preview} />} />}
      />
    </PageFrame>
  );
}
