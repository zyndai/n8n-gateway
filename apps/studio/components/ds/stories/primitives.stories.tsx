import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { Bell, Loader2, Plus, Trash2 } from '@/components/icons';
import { SegmentedControl } from '@/components/ui/segmented';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

// The customised shadcn/ui primitives (DESIGN_SYSTEM §4.1).
const meta = { title: 'Primitives/Buttons, badges, inputs' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const ButtonVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Publish</Button>
      <Button variant="outline">
        <Plus /> New assistant
      </Button>
      <Button variant="secondary">Review drafts</Button>
      <Button variant="ghost">Skip</Button>
      <Button variant="destructive">
        <Trash2 /> Delete
      </Button>
      <Button variant="link">Learn more</Button>
    </div>
  ),
};

export const ButtonSizesAndStates: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="xs">Extra small</Button>
        <Button size="sm">Small</Button>
        <Button>Default</Button>
        <Button size="lg">Large</Button>
        <Button size="icon-sm" variant="ghost" aria-label="Reminders">
          <Bell />
        </Button>
        <Button size="icon" variant="outline" aria-label="Reminders">
          <Bell />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled>Disabled</Button>
        <Button disabled>
          <Loader2 className="animate-spin" /> Saving
        </Button>
        <Button variant="outline" disabled>
          <Plus /> New assistant
        </Button>
      </div>
    </div>
  ),
};

export const Badges: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Badge variant="needs-you" shape="label">Needs you</Badge>
        <Badge variant="held" shape="label">Held</Badge>
        <Badge variant="done" shape="label">Done</Badge>
        <Badge variant="in-progress" shape="label">In progress</Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge variant="live">Live</Badge>
        <Badge variant="draft">Draft</Badge>
        <Badge variant="paused">Paused</Badge>
        <Badge variant="sample">Sample data</Badge>
        <Badge variant="count">3</Badge>
        <Badge variant="secondary">@Flight Watch</Badge>
      </div>
    </div>
  ),
};

export const Inputs: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-small font-medium">
        What should we call you?
        <Input defaultValue="Maya Rao" />
      </label>
      <label className="flex flex-col gap-1.5 text-small font-medium">
        Invalid
        <Input aria-invalid defaultValue="" placeholder="Type your name" />
        <span className="text-small text-destructive">Please type a name.</span>
      </label>
      <label className="flex flex-col gap-1.5 text-small font-medium">
        Description
        <Textarea defaultValue="Checks a client's flight and drafts an update for me to approve." />
      </label>
    </div>
  ),
};

function SegmentedDemo() {
  const [view, setView] = React.useState<'chat' | 'overview'>('chat');
  const [range, setRange] = React.useState<7 | 30 | 90>(30);
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl kind="tabs" label="Home view" value={view} onChange={setView} options={[{ value: 'chat', label: 'Chat' }, { value: 'overview', label: 'Overview' }]} />
      <SegmentedControl label="Date range" value={range} onChange={setRange} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }]} />
    </div>
  );
}

export const Segmented: Story = { render: () => <SegmentedDemo /> };
