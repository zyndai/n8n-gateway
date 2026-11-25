import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Bell, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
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
      <Button variant="gradient">
        <Sparkles /> Ask an assistant
      </Button>
      <Button variant="outline-gradient">Review drafts</Button>
      <Button>Publish</Button>
      <Button variant="soft">
        <Plus /> Create
      </Button>
      <Button variant="outline">Cancel</Button>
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
        <Button variant="gradient" disabled>
          <Sparkles /> Ask an assistant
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
        <Badge variant="sample">
          <Sparkles /> Sample
        </Badge>
        <Badge variant="count">3</Badge>
        <Badge variant="secondary">@Flight Watch</Badge>
      </div>
    </div>
  ),
};

export const Inputs: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        What should we call you?
        <Input defaultValue="Maya Rao" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Invalid
        <Input aria-invalid defaultValue="" placeholder="Type your name" />
        <span className="text-small text-destructive">Please type a name.</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Description
        <Textarea defaultValue="Checks a client's flight and drafts an update for me to approve." />
      </label>
    </div>
  ),
};
