'use client';

import { ActivityList } from '@/components/activity-list';
import { AssistantOverview } from '@/components/assistant-overview';
import { Builder } from '@/components/builder';
import { UnderTheHood } from '@/components/under-the-hood';
import { SettingsPanel } from '@/components/settings-panel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { BalanceAmount } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import type { AssistantItem, BuilderMode } from '@/lib/types';

export type AssistantTab = 'overview' | 'edit' | 'activity' | 'built' | 'settings';

/** The assistant's page: Overview, Make changes, Activity and Settings. Chatting is its own page (`/chat/<id>`). */
export function AgentTabs({
  agent,
  mode,
  balance,
  handle,
  tab,
}: {
  agent: AssistantItem;
  mode: BuilderMode;
  balance: BalanceAmount | undefined;
  handle: string;
  tab: AssistantTab;
}) {
  const t = copy.overview.tabs;
  // Changes are made by chat, on an assistant that has been built. In preview every assistant can be changed.
  const canEdit = mode === 'preview' || (mode === 'live' && agent.hasWorkflow);
  return (
    <Tabs defaultValue={tab === 'edit' && !canEdit ? 'overview' : tab} className="gap-6">
      <TabsList>
        <TabsTrigger value="overview">{t.overview}</TabsTrigger>
        {canEdit ? <TabsTrigger value="edit">{t.edit}</TabsTrigger> : null}
        <TabsTrigger value="activity">{t.activity}</TabsTrigger>
        <TabsTrigger value="built">{t.built}</TabsTrigger>
        <TabsTrigger value="settings">{t.settings}</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <AssistantOverview agent={agent} purpose={agent.purpose} balance={balance} handle={handle} mode={mode} />
      </TabsContent>
      {canEdit ? (
        <TabsContent value="edit">
          <Builder mode={mode} agentId={agent.id} editing={{ live: agent.status === 'live' }} />
        </TabsContent>
      ) : null}
      <TabsContent value="activity">
        <ActivityList agentId={agent.id} />
      </TabsContent>
      <TabsContent value="built">
        <UnderTheHood agentId={agent.id} mode={mode} built={agent.hasWorkflow} />
      </TabsContent>
      <TabsContent value="settings">
        <SettingsPanel agent={agent} mode={mode} />
      </TabsContent>
    </Tabs>
  );
}
