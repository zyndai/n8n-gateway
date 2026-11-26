'use client';

// Home's content, read from the browser's data cache (docs/STUDIO_UX_PLAN.md, step 3a): the page shows at once from what
// the browser has, the balances (from the chain) fill in when they arrive, and everything refreshes in the background.
import { AssistantsCard, type AssistantRow } from '@/components/assistants-card';
import { BalanceCard } from '@/components/balance-card';
import { HomeSkeleton } from '@/components/ds/skeletons';
import { HomeChat } from '@/components/home/home-chat';
import { HomeSwitcher } from '@/components/home/home-switcher';
import { Overview } from '@/components/home/overview';
import { PageFrame } from '@/components/page-frame';
import { usePassports } from '@/components/passport-provider';
import { ReviewCard } from '@/components/review-card';
import { countOpen, useAssistants, useBalances, useInbox } from '@/lib/queries';
import { readinessOf } from '@/lib/status';

/**
 * Home: one page, two modes. Chat is where you ask; Overview is what your assistants did and what needs you (PRD R4).
 * Both are drawn once and the switch only shows or hides them.
 */
export function HomeContent({ name }: { name: string }) {
  const assistants = useAssistants();
  const balances = useBalances();
  const inbox = useInbox();
  const { ownerState } = usePassports();

  if (assistants.isError && assistants.data === undefined) throw assistants.error;
  const agents = assistants.data;
  if (agents === undefined) return <HomeSkeleton />;

  const items = inbox.data ?? [];
  const sources = agents.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a) }));
  const rows: AssistantRow[] = agents.map((a) => ({
    id: a.id,
    name: a.name,
    ...readinessOf(a),
    balance: balances.data?.byAssistant[a.id],
    balanceLoading: balances.data === undefined && !balances.isError,
  }));
  const live = agents.filter((a) => a.entityId !== null && readinessOf(a).readiness === 'ready').length;

  return (
    <PageFrame className="space-y-5">
      <HomeSwitcher
        live={live}
        chat={<HomeChat name={name} assistants={sources} reviewCount={countOpen(items)} hasAssistants={agents.length > 0} reviewed={items.some((i) => i.state !== 'open')} verified={ownerState === 'verified'} />}
        overview={<Overview review={<ReviewCard id="review" limit={5} seeAll />} assistants={<AssistantsCard assistants={rows} />} balance={<BalanceCard />} />}
      />
    </PageFrame>
  );
}
