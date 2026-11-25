import { Activity } from 'lucide-react';
import type { Metadata } from 'next';
import { ListRow, RowList, SectionCard } from '@/components/ds';
import { PageFrame } from '@/components/page-frame';
import { buildFeed } from '@/lib/activity-feed';
import { copy } from '@/lib/copy';
import { listAgents } from '@/lib/data';
import { isPreview } from '@/lib/env';
import { friendlyWhen } from '@/lib/format';
import { gatewayAs } from '@/lib/services';
import { requireGuidedSession } from '@/lib/session';
import { getStore } from '@/lib/store/server';

export const metadata: Metadata = { title: copy.shell.nav.activity };
export const dynamic = 'force-dynamic';

/** Everything that happened lately: our own events and uses of published assistants by other businesses. */
export default async function ActivityPage() {
  const session = await requireGuidedSession('/activity');
  const agents = await listAgents(session).catch(() => []);
  const tasks = isPreview() ? [] : await gatewayAs(session).listTasks({ direction: 'INBOUND', limit: 50 }).catch(() => []);
  const feed = buildFeed({ events: getStore().activity.recent(session.uid, 100), tasks, names: Object.fromEntries(agents.map((a) => [a.id, a.name])), limit: 60 });
  return (
    <PageFrame narrow>
      <SectionCard icon={Activity} title={copy.home.activity.title}>
        {feed.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{copy.home.activity.empty}</p>
        ) : (
          <RowList>
            {feed.map((f) => (
              <ListRow key={f.id} title={f.title} subtitle={[f.assistantName, friendlyWhen(f.at)].filter(Boolean).join(' • ')} {...(f.meta ? { meta: f.meta } : {})} {...(f.tone ? { tone: f.tone } : {})} />
            ))}
          </RowList>
        )}
      </SectionCard>
    </PageFrame>
  );
}
