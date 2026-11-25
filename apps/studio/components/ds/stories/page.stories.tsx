import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Bot, Briefcase, ClipboardCheck, IdCard, Maximize2, MoreHorizontal, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AssistantAvatar, EmptyState, FaintGrid, FloatingAIButton, GradientAIButton, PageHeader, SampleBadge, SectionCard } from '../page';

const meta = { title: 'Page/Header, cards, AI buttons' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Header: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <div className="relative isolate overflow-hidden bg-background p-9">
      <FaintGrid />
      <div className="relative">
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
      </div>
    </div>
  ),
};

export const HeaderNarrow: Story = { ...Header, globals: { viewport: { value: 'phone' } } };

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
          <Button variant="soft" size="sm">
            Watch client flights
          </Button>
          <SampleBadge label="Example" />
        </EmptyState>
      </SectionCard>
    </div>
  ),
};

export const AIButtons: Story = {
  render: () => (
    <div className="flex h-40 items-center gap-6">
      <GradientAIButton href="#ask">Ask an assistant</GradientAIButton>
      <AssistantAvatar />
      <AssistantAvatar size="sm" />
      <SampleBadge />
      <FloatingAIButton href="#ask" />
    </div>
  ),
};
