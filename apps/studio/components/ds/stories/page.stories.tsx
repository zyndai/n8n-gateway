import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Bot, Briefcase, ClipboardCheck, Maximize2, MoreHorizontal, Plus } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { AssistantAvatar, EmptyState, SampleBadge, SectionCard, SerifTitle } from '../page';

const meta = { title: 'Page/Headline, cards, marks' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Headline: Story = {
  render: () => (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <p className="text-body text-muted-foreground">Hello, Maya</p>
      <SerifTitle>How can I help you today?</SerifTitle>
    </div>
  ),
};

export const Card: Story = {
  render: () => (
    <div className="max-w-xl">
      <SectionCard
        icon={ClipboardCheck}
        title="Needs your review"
        actions={
          <>
            <Button variant="ghost" size="icon-sm" aria-label="Add">
              <Plus />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Expand">
              <Maximize2 />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="More">
              <MoreHorizontal />
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">Card content.</p>
      </SectionCard>
    </div>
  ),
};

export const Empty: Story = {
  render: () => (
    <div className="max-w-xl">
      <SectionCard icon={Briefcase} title="Your assistants">
        <EmptyState icon={Bot} title="Build your first assistant" body="Tell Studio what you need done. Try one of these:">
          <Button variant="outline" size="sm">
            Watch client flights
          </Button>
          <SampleBadge label="Example" />
        </EmptyState>
      </SectionCard>
    </div>
  ),
};

export const Marks: Story = {
  render: () => (
    <div className="flex h-40 items-center gap-6">
      <AssistantAvatar />
      <AssistantAvatar size="sm" />
      <SampleBadge />
    </div>
  ),
};
