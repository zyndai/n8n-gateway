import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { Activity, ArrowLeft, Briefcase, ClipboardCheck, Download, FileText, Home, IdCard, Inbox, Info, ListChecks, LogOut, Mail, MoreHorizontal, Network, Settings, Sparkles, SquareArrowOutUpRight, Trash2, Wallet2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { InboxItem, MentionOption } from '@/lib/contracts';
import { ChatComposer } from '../composer';
import { ArtifactCard, AssistantMessage, ConversationColumn, UserMessage } from '../conversation';
import { BalancePanel } from '../identity';
import { AssistantTile, Checklist, CreateTile, GroupedTable, ListRow, RowList, RowMark } from '../lists';
import { FaintGrid, FloatingAIButton, PageHeader, SectionCard } from '../page';
import { AppShell, markerFor, ProfileSelector, PromoCard, Sidebar, SidebarAssistantItem, SidebarNav, SidebarNavItem, SidebarSection } from '../shell';
import { ASSISTANTS, balancesOk, heldItem, MENTIONS, OWNER, reviewItem } from './sample-data';

// Whole-page compositions from sample data: how the pieces sit together on Home and the chat page (P7, P8).
const meta = { title: 'Pages/Compositions', parameters: { layout: 'fullscreen' }, globals: { viewport: { value: 'reference' } } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function StudioSidebar({ active }: { active: 'home' | 'ask' }) {
  return (
    <Sidebar
      top={<ProfileSelector name={OWNER.name} handle={OWNER.handle} passport="verified" menu={[{ label: 'Your passport', icon: IdCard }, { label: 'Sign out', icon: LogOut }]} />}
      bottom={
        <>
          <SidebarNav>
            <SidebarNavItem href="#settings" icon={Settings} label="Settings" />
          </SidebarNav>
          <PromoCard title="Share Flight Watch with other businesses on Zynd" action={{ label: 'Preview listing', href: '#preview' }} />
        </>
      }
    >
      <SidebarNav>
        <SidebarNavItem href="#home" icon={Home} label="Home" active={active === 'home'} />
        <SidebarNavItem href="#ask" icon={Sparkles} label="Ask" active={active === 'ask'} />
        <SidebarNavItem href="#review" icon={Inbox} label="Needs review" count={2} />
        <SidebarNavItem href="#activity" icon={Activity} label="Activity" />
      </SidebarNav>
      <SidebarSection title="Your assistants" action={{ label: 'Create', href: '#create' }}>
        {ASSISTANTS.map((a) => (
          <SidebarAssistantItem key={a.id} href={`#${a.id}`} name={a.name} marker={markerFor(a.id)} readiness={a.readiness} />
        ))}
      </SidebarSection>
    </Sidebar>
  );
}

function HomePage() {
  const [value, setValue] = React.useState('');
  const [target, setTarget] = React.useState<MentionOption | null>(null);
  return (
    <AppShell sidebar={<StudioSidebar active="home" />}>
      <div className="relative isolate overflow-hidden px-4 pt-8 pb-24 sm:px-6 lg:px-9">
        <FaintGrid />
        <div className="relative flex flex-col gap-7">
          <PageHeader
            date="Wed, November 26"
            greeting="Hello, Maya"
            hero="How can I help you today?"
            actions={[
              { label: 'Ask an assistant', primary: true, href: '#ask' },
              { label: 'Review drafts', href: '#review' },
              { label: 'Create an assistant', href: '#create' },
              { label: 'Verify identity', icon: IdCard, href: '#verify' },
            ]}
          />
          <ChatComposer variant="card" options={MENTIONS} target={target} onTargetChange={setTarget} value={value} onValueChange={setValue} onSend={() => setValue('')} />
          <div className="grid gap-7 xl:grid-cols-2">
            <div className="flex flex-col gap-7">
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
              <SectionCard icon={Activity} title="Recent activity">
                <RowList>
                  <ListRow title="Flight check completed" subtitle="Flight Watch • Today 14:02" meta="$0.05" />
                  <ListRow title="Update held: data looked old" subtitle="Flight Watch • Today 13:40" meta="Held" tone="held" />
                  <ListRow title="Zynd identity verified" subtitle="Your passport • Today 13:12" meta="Verified" tone="ok" />
                </RowList>
              </SectionCard>
            </div>
            <div className="flex flex-col gap-7">
              <SectionCard icon={Briefcase} title="Your assistants">
                <div className="grid gap-2 sm:grid-cols-2">
                  <CreateTile href="#create" label="Create an assistant" />
                  {ASSISTANTS.map((a) => (
                    <AssistantTile key={a.id} name={a.name} subtitle={a.subtitle} tone={markerFor(a.id)} href={`#${a.id}`} muted={a.readiness !== 'ready'} onPassport={() => undefined} passportLabel={`${a.name} passport`} />
                  ))}
                </div>
              </SectionCard>
              <SectionCard icon={Wallet2} title="Your balance">
                <BalancePanel label="Your balance" amount={balancesOk.you} onRefresh={() => undefined} />
              </SectionCard>
              <SectionCard icon={ListChecks} title="Next steps">
                <Checklist
                  items={[
                    { label: 'Verify your passport', done: true },
                    { label: 'Try your first assistant', done: true },
                    { label: 'Review a draft', done: false, href: '#review' },
                  ]}
                />
              </SectionCard>
            </div>
          </div>
        </div>
        <FloatingAIButton href="#ask" />
      </div>
    </AppShell>
  );
}

function ChatPage() {
  const [value, setValue] = React.useState('');
  const [target, setTarget] = React.useState<MentionOption | null>(MENTIONS[0] ?? null);
  return (
    <AppShell sidebar={<StudioSidebar active="ask" />}>
      <div className="relative min-h-dvh px-4 sm:px-6 lg:px-9">
        <div className="flex items-center gap-2 pt-6">
          <Button variant="ghost" size="icon-sm" aria-label="Back to Home">
            <ArrowLeft />
          </Button>
          <span className="text-sm font-medium">Ask</span>
          <span className="text-sm text-muted-foreground">· @Flight Watch</span>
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
    </AppShell>
  );
}

export const HomeDesktop: Story = { render: () => <HomePage /> };
export const HomeLaptop: Story = { render: () => <HomePage />, globals: { viewport: { value: 'tablet' } } };
export const HomePhone: Story = { render: () => <HomePage />, globals: { viewport: { value: 'phone' } } };
export const ChatDesktop: Story = { render: () => <ChatPage /> };
export const ChatPhone: Story = { render: () => <ChatPage />, globals: { viewport: { value: 'phone' } } };
