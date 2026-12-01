import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { passportView } from '@/lib/passport';
import { Passport } from '../passport';
import { agentDraft, agentFailed, agentVerified, ownerUnavailable, ownerVerified } from './sample-data';

const meta = { title: 'Identity/Passport v2' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const issued = '2026-11-20T09:00:00Z';
const person = (state: 'claimed' | 'checking' | 'verified' | 'failed' | 'unavailable') =>
  passportView({
    kind: 'person',
    name: 'Priya Sharma',
    handle: 'priya-sharma-x7k2',
    issuedAt: issued,
    state,
    id: ownerVerified.subject.id,
    result: state === 'verified' ? ownerVerified : state === 'unavailable' ? ownerUnavailable : state === 'failed' ? { ...ownerVerified, status: 'failed', reason: 'handle_mismatch', checks: ownerVerified.checks.map((c, i) => ({ ...c, ok: i !== 1 })) } : null,
    explanation: state === 'claimed' ? 'Your username is claimed. Check your identity to see it confirmed on the network.' : null,
  });

const assistant = (state: 'draft' | 'ready' | 'checking' | 'verified' | 'failed') =>
  passportView({
    kind: 'assistant',
    name: 'Supplier Shield',
    handle: 'priya-sharma-x7k2',
    issuedAt: issued,
    state,
    id: agentDraft.subject.id,
    networkId: state === 'draft' ? null : (agentVerified.subject.networkId ?? null),
    result: state === 'verified' ? agentVerified : state === 'failed' ? agentFailed : state === 'draft' ? agentDraft : null,
    explanation: state === 'draft' ? 'This assistant is private until you publish it. Until then it only has a Draft ID.' : null,
  });

export const Full: Story = {
  render: () => (
    <div className="grid max-w-5xl gap-6 md:grid-cols-2">
      <Passport view={person('claimed')} />
      <Passport view={person('verified')} />
      <Passport view={person('checking')} />
      <Passport view={person('failed')} />
      <Passport view={person('unavailable')} />
      <Passport view={assistant('draft')} />
      <Passport view={assistant('ready')} />
      <Passport view={assistant('verified')} />
      <Passport view={assistant('failed')} />
    </div>
  ),
};

export const Mini: Story = {
  render: () => (
    <div className="grid max-w-md gap-3">
      <Passport size="mini" view={assistant('draft')} />
      <Passport size="mini" view={assistant('verified')} />
      <Passport size="mini" view={assistant('failed')} />
    </div>
  ),
};

export const Thumbnail: Story = {
  render: () => (
    <div className="flex items-center gap-4 p-2">
      <Passport size="thumbnail" view={assistant('draft')} />
      <Passport size="thumbnail" view={assistant('verified')} />
      <Passport size="thumbnail" view={person('claimed')} />
    </div>
  ),
};

export const Chip: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Passport size="chip" view={assistant('draft')} />
      <Passport size="chip" view={assistant('verified')} />
      <Passport size="chip" view={assistant('failed')} />
    </div>
  ),
};
