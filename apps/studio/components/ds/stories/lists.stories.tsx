import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Activity, Briefcase, ClipboardCheck, ListChecks } from 'lucide-react';
import type { InboxItem } from '@/lib/contracts';
import { AssistantTile, Checklist, CreateTile, GroupedTable, ListRow, RowList, RowMark } from '../lists';
import { SectionCard } from '../page';
import { markerFor } from '../shell';
import { ASSISTANTS, heldItem, reviewItem } from './sample-data';

const meta = { title: 'Page/Lists and tiles' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const done: InboxItem = { ...reviewItem, id: 'done-1', runId: '200', state: 'approved', title: 'AA 100 on 6 Jul' };

export const NeedsYourReview: Story = {
  render: () => (
    <div className="max-w-2xl">
      <SectionCard icon={ClipboardCheck} title="Needs your review">
        <GroupedTable<InboxItem>
          groups={[
            { id: 'open', label: 'Needs you', tone: 'needs-you', rows: [reviewItem], defaultOpen: true },
            { id: 'held', label: 'Held', tone: 'held', rows: [heldItem], defaultOpen: false },
            { id: 'done', label: 'Done', tone: 'done', rows: [done], defaultOpen: false },
          ]}
          columns={[
            { key: 'item', header: 'Item', className: 'w-[45%]', render: (r) => <><RowMark tone={r.kind === 'held' ? 'orange' : 'mint'} />{r.title}</> },
            { key: 'assistant', header: 'Assistant', render: (r) => r.assistantName },
            { key: 'when', header: 'When', className: 'w-24 text-right', render: () => <span className="text-pink-ink">Today</span> },
          ]}
          rowKey={(r) => r.id}
          rowLabel={(r) => `Review ${r.title}`}
          onRowClick={() => undefined}
          countLabel={(n) => `${n} ${n === 1 ? 'item' : 'items'}`}
        />
      </SectionCard>
    </div>
  ),
};

export const RecentActivity: Story = {
  render: () => (
    <div className="max-w-2xl">
      <SectionCard icon={Activity} title="Recent activity">
        <RowList>
          <ListRow title="Flight check completed" subtitle="Flight Watch • Today 14:02" meta="$0.05" />
          <ListRow title="Update held: data looked old" subtitle="Flight Watch • Today 13:40" meta="Held" tone="held" />
          <ListRow title="Zynd identity verified" subtitle="Your passport • Today 13:12" meta="Verified" tone="ok" />
          <ListRow title="Username claimed" subtitle="@maya-rao-x7k2 • Today 13:10" />
        </RowList>
      </SectionCard>
    </div>
  ),
};

export const Assistants: Story = {
  render: () => (
    <div className="max-w-2xl">
      <SectionCard icon={Briefcase} title="Your assistants">
        <div className="grid gap-2 sm:grid-cols-2">
          <CreateTile href="#create" label="Create an assistant" />
          {ASSISTANTS.map((a) => (
            <AssistantTile key={a.id} name={a.name} subtitle={a.subtitle} tone={markerFor(a.id)} href={`#${a.id}`} muted={a.readiness !== 'ready'} onPassport={() => undefined} passportLabel={`${a.name} passport`} />
          ))}
          <AssistantTile name="A very long assistant name that needs to wrap or truncate nicely" subtitle="Ready • $12.50 · checks every morning and drafts a summary for the team" tone="teal" href="#long" />
        </div>
      </SectionCard>
    </div>
  ),
};

export const NextSteps: Story = {
  render: () => (
    <div className="grid max-w-3xl gap-6 md:grid-cols-2">
      <SectionCard icon={ListChecks} title="Next steps">
        <Checklist
          items={[
            { label: 'Verify your passport', done: true },
            { label: 'Try your first assistant', done: false, href: '#ask' },
            { label: 'Review a draft', done: false, href: '#review' },
          ]}
        />
      </SectionCard>
      <SectionCard icon={ListChecks} title="Next steps (all done)">
        <Checklist items={[{ label: 'Verify your passport', done: true }, { label: 'Try your first assistant', done: true }]} />
      </SectionCard>
    </div>
  ),
};
