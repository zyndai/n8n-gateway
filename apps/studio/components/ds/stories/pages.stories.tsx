import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { ArrowLeft, Briefcase, ClipboardCheck, Download, FileText, Home, IdCard, Inbox, Info, LogOut, Mail, MoreHorizontal, Network, Plus, Settings, SquareArrowOutUpRight, Trash2, Wallet2 } from '@/components/icons';
import { QueryClientProvider } from '@tanstack/react-query';
import { Overview } from '@/components/home/overview';
import { QueryEnvContext, createQueryClient } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import type { InboxItem, MentionOption } from '@/lib/contracts';
import { ChatComposer } from '../composer';
import { ArtifactCard, AssistantMessage, ConversationColumn, UserMessage } from '../conversation';
import { BalancePanel } from '../identity';
import { AssistantTile, CreateTile, GroupedTable, RowMark } from '../lists';
import { SectionCard, PageTitle } from '../page';
import { AppShell, LiveBadge, markerFor, ProfileSelector, PromoCard, Sidebar, SidebarAssistantItem, SidebarNavItem, SidebarSection } from '../shell';
import { ASSISTANTS, balancesOk, heldItem, MENTIONS, OWNER, reviewItem } from './sample-data';

// Whole-page compositions from sample data: how the pieces sit together on Home (Chat and Overview) and the chat page.
const meta = { title: 'Pages/Compositions', parameters: { layout: 'fullscreen' }, globals: { viewport: { value: 'reference' } } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function StudioSidebar() {
  return (
    <Sidebar
      top={<span className="text-body font-semibold tracking-tight">Zynd Studio</span>}
      bottom={
        <>
          <PromoCard title="Share Flight Watch with other businesses on Zynd" action={{ label: 'Preview listing', href: '#preview' }} />
          <SidebarNavItem href="#settings" icon={Settings} label="Settings" />
          <ProfileSelector name={OWNER.name} handle={OWNER.handle} passport="verified" menu={[{ label: 'Your passport', icon: IdCard }, { label: 'Sign out', icon: LogOut }]} />
        </>
      }
    >
      <SidebarSection title="Workspace">
        <SidebarNavItem href="#home" icon={Home} label="Home" active />
        <SidebarNavItem href="#review" icon={Inbox} label="Needs review" count={2} />
      </SidebarSection>
      <SidebarSection title="Your assistants" action={{ label: 'Create', href: '#create' }}>
        {ASSISTANTS.map((a) => (
          <SidebarAssistantItem key={a.id} href={`#${a.id}`} name={a.name} marker={markerFor(a.id)} readiness={a.readiness} />
        ))}
      </SidebarSection>
    </Sidebar>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      sidebar={<StudioSidebar />}
      toolbarStart={
        <Button variant="outline" size="sm">
          <Plus /> New assistant
        </Button>
      }
    >
      {children}
    </AppShell>
  );
}

function HomeOverviewPage() {
  const [client] = React.useState(() => createQueryClient());
  const review = (
    <SectionCard icon={ClipboardCheck} title="Needs your review" id="review">
      <GroupedTable<InboxItem>
        groups={[
          { id: 'open', label: 'Needs you', tone: 'needs-you', rows: [reviewItem], defaultOpen: true },
          { id: 'held', label: 'Held', tone: 'held', rows: [heldItem], defaultOpen: false },
          { id: 'done', label: 'Done', tone: 'done', rows: [], defaultOpen: false },
        ]}
        columns={[
          { key: 'item', header: 'Item', className: 'w-[45%]', render: (r) => <><RowMark tone={r.kind === 'held' ? 'orange' : 'mint'} />{r.title}</> },
          { key: 'assistant', header: 'Assistant', render: (r) => r.assistantName },
          { key: 'when', header: 'When', className: 'w-24 text-right', render: () => <span className="text-pink-ink">Today</span> },
        ]}
        rowKey={(r) => r.id}
        rowLabel={(r) => `Review ${r.title}`}
        onRowClick={() => undefined}
      />
    </SectionCard>
  );
  const assistants = (
    <SectionCard icon={Briefcase} title="Your assistants">
      <div className="grid gap-2 sm:grid-cols-2">
        <CreateTile href="#create" label="Create an assistant" />
        {ASSISTANTS.map((a) => (
          <AssistantTile key={a.id} name={a.name} subtitle={a.subtitle} tone={markerFor(a.id)} href={`#${a.id}`} muted={a.readiness !== 'ready'} onPassport={() => undefined} passportLabel={`${a.name} passport`} />
        ))}
      </div>
    </SectionCard>
  );
  const balance = (
    <SectionCard icon={Wallet2} title="Your balance">
      <BalancePanel label="Your balance" amount={balancesOk.you} onRefresh={() => undefined} />
    </SectionCard>
  );
  return (
    <Frame>
      <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-9">
        <div className="flex items-center justify-between">
          <p className="text-small text-muted-foreground">Chat · Overview</p>
          <LiveBadge count={2} />
        </div>
        <QueryClientProvider client={client}>
          <QueryEnvContext.Provider value={{ mode: 'preview' }}>
            <Overview review={review} assistants={assistants} balance={balance} />
          </QueryEnvContext.Provider>
        </QueryClientProvider>
      </div>
    </Frame>
  );
}

function HomeChatPage() {
  const [value, setValue] = React.useState('');
  const [target, setTarget] = React.useState<MentionOption | null>(null);
  return (
    <Frame>
      <div className="mx-auto flex max-w-[var(--chat-column)] flex-col gap-8 px-4 pt-20 pb-10">
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-body text-muted-foreground">Hello, Maya</p>
          <PageTitle>How can I help you today?</PageTitle>
        </div>
        <ChatComposer variant="home" options={MENTIONS} target={target} onTargetChange={setTarget} value={value} onValueChange={setValue} onSend={() => setValue('')} />
      </div>
    </Frame>
  );
}

function ChatPage() {
  const [value, setValue] = React.useState('');
  const [target, setTarget] = React.useState<MentionOption | null>(MENTIONS[0] ?? null);
  return (
    <Frame>
      <div className="relative min-h-dvh px-4 sm:px-6 lg:px-9">
        <div className="flex items-center gap-2 pt-6">
          <Button variant="ghost" size="icon-sm" aria-label="Back to Home">
            <ArrowLeft />
          </Button>
          <span className="text-small font-medium">Ask</span>
          <span className="text-small text-muted-foreground">· @Flight Watch</span>
          <Button variant="outline" size="sm" className="ml-auto">
            <Network /> Show the network
          </Button>
        </div>
        <ConversationColumn className="pt-16 lg:pt-24">
          <UserMessage name={OWNER.name} text="Is BA 117 on 7 July on time? If not, draft a short update for Sam." onEdit={() => undefined} />
          <AssistantMessage name="Flight Watch" status="done" text={reviewItem.draft}>
            <ArtifactCard
              icon={FileText}
              title="Flight status · AirnodeHub"
              subtitle="Signed 14:02 · data from 13:55 · $0.05 from Flight Watch's balance"
              onOpen={() => undefined}
              actions={[
                { icon: Info, label: 'Source details', onClick: () => undefined },
                { icon: Download, label: 'Download receipt', onClick: () => undefined },
                { icon: MoreHorizontal, label: 'More', onClick: () => undefined },
              ]}
            />
            <ArtifactCard
              icon={Mail}
              title="Draft client update"
              subtitle="Waiting for your review"
              onOpen={() => undefined}
              actions={[
                { icon: SquareArrowOutUpRight, label: 'Open draft', onClick: () => undefined },
                { icon: Trash2, label: 'Dismiss', onClick: () => undefined, tone: 'danger' },
                { icon: Mail, label: 'Approve', onClick: () => undefined, tone: 'approve' },
              ]}
            />
          </AssistantMessage>
        </ConversationColumn>
        <div className="fixed inset-x-0 bottom-0 z-20 px-4 pb-5 sm:px-6 lg:left-[var(--sidebar-width)] lg:px-9">
          <div className="mx-auto max-w-[var(--chat-column)]">
            <ChatComposer options={MENTIONS} target={target} onTargetChange={setTarget} value={value} onValueChange={setValue} onSend={() => setValue('')} />
          </div>
        </div>
      </div>
    </Frame>
  );
}

export const HomeChatDesktop: Story = { render: () => <HomeChatPage /> };
export const HomeOverviewDesktop: Story = { render: () => <HomeOverviewPage /> };
export const HomeOverviewLaptop: Story = { render: () => <HomeOverviewPage />, globals: { viewport: { value: 'tablet' } } };
export const HomeOverviewPhone: Story = { render: () => <HomeOverviewPage />, globals: { viewport: { value: 'phone' } } };
export const ChatDesktop: Story = { render: () => <ChatPage /> };
export const ChatPhone: Story = { render: () => <ChatPage />, globals: { viewport: { value: 'phone' } } };
