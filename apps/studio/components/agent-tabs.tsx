'use client';

import { ActivityList } from '@/components/activity-list';
import { AssistantOverview } from '@/components/assistant-overview';
import { Builder } from '@/components/builder';
import { SettingsPanel } from '@/components/settings-panel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { AssistantPurpose, BalanceAmount } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import type { ActivityItem, Agent, BuilderMode } from '@/lib/types';

export type AssistantTab = 'overview' | 'edit' | 'activity' | 'settings';

/** The assistant's page: Overview, Make changes, Activity and Settings. Chatting is its own page (`/chat/<id>`). */
export function AgentTabs({
  agent,
  activity,
  mode,
  purpose,
  balance,
  handle,
  tab,
}: {
  agent: Agent;
  activity: ActivityItem[] | null;
  mode: BuilderMode;
  purpose: AssistantPurpose | null;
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
        <TabsTrigger value="settings">{t.settings}</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <AssistantOverview agent={agent} purpose={purpose} balance={balance} handle={handle} mode={mode} />
      </TabsContent>
      {canEdit ? (
        <TabsContent value="edit">
          <Builder mode={mode} agentId={agent.id} editing={{ live: agent.status === 'live' }} />
        </TabsContent>
      ) : null}
      <TabsContent value="activity">
        <ActivityList items={activity} />
      </TabsContent>
      <TabsContent value="settings">
        <SettingsPanel agent={agent} mode={mode} />
      </TabsContent>
    </Tabs>
  );
}
