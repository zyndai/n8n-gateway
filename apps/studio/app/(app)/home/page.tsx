import { Activity } from 'lucide-react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AssistantsCard, type AssistantRow } from '@/components/assistants-card';
import { BalanceCard } from '@/components/balance-card';
import { FloatingAIButton, ListRow, RowList, SectionCard } from '@/components/ds';
import { HomeComposer } from '@/components/home-composer';
import { HomeHeader } from '@/components/home-header';
import { NextSteps } from '@/components/next-steps';
import { PageFrame } from '@/components/page-frame';
import { ReviewCard } from '@/components/review-card';
import { buildFeed } from '@/lib/activity-feed';
import { unavailableBalanceView } from '@/lib/balances';
import type { ActivityItemView } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { listAgents, readBalances } from '@/lib/data';
import { isPreview } from '@/lib/env';
import { firstName, friendlyWhen, longDate } from '@/lib/format';
import { gatewayAs } from '@/lib/services';
import { requireGuidedSession } from '@/lib/session';
import { readinessOf } from '@/lib/status';
import { getStore } from '@/lib/store/server';

export const metadata: Metadata = { title: copy.home.title };
export const dynamic = 'force-dynamic';

/** Home: who you are, what you can spend, your assistants, what needs your review and what happened lately (PRD R4). */
export default async function HomePage() {
  const session = await requireGuidedSession('/home');
  const store = getStore();
  const preview = isPreview();
  const agents = await listAgents(session).catch(() => []);
  const ids = agents.map((a) => a.id);
  // The chain can be slow or down: the page draws with "couldn't load" instead of waiting or showing $0.00.
  const [balances, tasks] = await Promise.all([
    readBalances(session).catch(() => unavailableBalanceView(ids)),
    preview ? Promise.resolve([]) : gatewayAs(session).listTasks({ direction: 'INBOUND', limit: 20 }).catch(() => []),
  ]);

  const inbox = store.inbox.list(session.uid, 'all', 100);
  const names = Object.fromEntries(agents.map((a) => [a.id, a.name]));
  const feed: ActivityItemView[] = buildFeed({ events: store.activity.recent(session.uid, 40), tasks, names, limit: 6 });
  const owner = store.identity.overview(session.uid).owner;

  const rows: AssistantRow[] = agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a), balance: balances.byAssistant[a.id] }));
  const sources = agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a) }));
  const resolved = store.activity.count(session.uid, 'review_approved') + store.activity.count(session.uid, 'review_dismissed');

  return (
    <PageFrame className="space-y-8">
      <HomeHeader date={longDate()} name={firstName(session.name || session.handle)} />
      <HomeComposer assistants={sources} />
      <div className="grid items-start gap-7 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-7">
          <ReviewCard id="review" initial={inbox} preview={preview} limit={5} seeAll />
          <SectionCard icon={Activity} title={copy.home.activity.title}>
            {feed.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">{copy.home.activity.empty}</p>
            ) : (
              <>
                <RowList>
                  {feed.map((f) => (
                    <ListRow key={f.id} title={f.title} subtitle={[f.assistantName, friendlyWhen(f.at)].filter(Boolean).join(' • ')} {...(f.meta ? { meta: f.meta } : {})} {...(f.tone ? { tone: f.tone } : {})} />
                  ))}
                </RowList>
                <Link href="/activity" className="mt-2 inline-block rounded-md px-1 py-1 text-small font-medium text-primary-strong hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  {copy.home.activity.seeAll}
                </Link>
              </>
            )}
          </SectionCard>
        </div>
        <div className="flex min-w-0 flex-col gap-7">
          <AssistantsCard assistants={rows} />
          <BalanceCard initial={balances.you} preview={preview} />
          <NextSteps verified={owner?.status === 'verified'} tried={store.activity.has(session.uid, 'first_run')} reviewed={resolved > 0} />
        </div>
      </div>
      <FloatingAIButton href="/chat" />
    </PageFrame>
  );
}
