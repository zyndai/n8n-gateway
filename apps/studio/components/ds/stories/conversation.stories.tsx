import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { Download, FileText, Info, Mail, MoreHorizontal, SquareArrowOutUpRight, Trash2 } from 'lucide-react';
import type { MentionOption } from '@/lib/contracts';
import { ChatComposer } from '../composer';
import { ArtifactCard, AssistantMessage, ConversationColumn, UserMessage } from '../conversation';
import { MENTIONS, MENTIONS_DUPLICATE, OWNER, reviewItem } from './sample-data';

const meta = { title: 'Conversation/Messages and composer' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const QUESTION = 'Is BA 117 on 7 July on time? If not, draft a short update for Sam.';

function Receipt() {
  return (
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
  );
}

function Draft({ approved = false }) {
  return (
    <ArtifactCard
      icon={Mail}
      title="Draft client update"
      subtitle={approved ? 'Approved — not sent. Sending isn’t switched on.' : 'Waiting for your review'}
      onOpen={() => undefined}
      actions={[
        { icon: SquareArrowOutUpRight, label: 'Open draft', onClick: () => undefined },
        { icon: Trash2, label: 'Dismiss', onClick: () => undefined, tone: 'danger', disabled: approved },
        { icon: Mail, label: approved ? 'Approved' : 'Approve', onClick: () => undefined, tone: 'approve', pressed: approved },
      ]}
    />
  );
}

export const Thread: Story = {
  render: () => (
    <ConversationColumn className="pb-8">
      <UserMessage name={OWNER.name} text={QUESTION} onEdit={() => undefined} />
      <AssistantMessage name="Flight Watch" status="done" text={reviewItem.draft}>
        <Receipt />
        <Draft />
      </AssistantMessage>
    </ConversationColumn>
  ),
};

export const Thinking: Story = {
  render: () => (
    <ConversationColumn className="pb-8">
      <UserMessage name={OWNER.name} text={QUESTION} />
      <AssistantMessage name="Flight Watch" status="thinking" step="Checking flight status…" />
    </ConversationColumn>
  ),
};

export const Streaming: Story = {
  render: () => (
    <ConversationColumn className="pb-8">
      <AssistantMessage name="Flight Watch" status="streaming" text={reviewItem.draft} />
    </ConversationColumn>
  ),
};

export const ErrorState: Story = {
  render: () => (
    <ConversationColumn className="pb-8">
      <AssistantMessage name="Flight Watch" status="error" error="Flight Watch ran out of balance before it could check. Add balance, then try again." onRetry={() => undefined} />
    </ConversationColumn>
  ),
};

export const Artifacts: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Receipt />
      <Draft />
      <Draft approved />
    </div>
  ),
};

function ComposerDemo({ options, initialTarget = null, variant = 'page' as const }: { options: MentionOption[]; initialTarget?: MentionOption | null; variant?: 'page' | 'card' }) {
  const [value, setValue] = React.useState('');
  const [target, setTarget] = React.useState<MentionOption | null>(initialTarget);
  const [sent, setSent] = React.useState<string | null>(null);
  return (
    <div className="flex max-w-[1060px] flex-col gap-3 pt-72">
      <ChatComposer
        options={options}
        target={target}
        onTargetChange={setTarget}
        value={value}
        onValueChange={setValue}
        onSend={(text, t) => {
          setSent(`To ${t.name}: ${text}`);
          setValue('');
        }}
        variant={variant}
      />
      <p className="text-small text-muted-foreground" aria-live="polite">
        {sent ?? 'Type @ to pick an assistant. Enter sends, Shift+Enter adds a line.'}
      </p>
    </div>
  );
}

export const Composer: Story = { render: () => <ComposerDemo options={MENTIONS} /> };
export const ComposerWithTarget: Story = { render: () => <ComposerDemo options={MENTIONS} initialTarget={MENTIONS[0] ?? null} /> };
export const ComposerDuplicateNames: Story = { render: () => <ComposerDemo options={MENTIONS_DUPLICATE} /> };
export const ComposerCard: Story = { render: () => <ComposerDemo options={MENTIONS} variant="card" /> };
