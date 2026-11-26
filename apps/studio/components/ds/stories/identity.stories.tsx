import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { BalancePanel, OwnerIdentityCard, PassportCard, PassportChip } from '../identity';
import { agentDraft, agentFailed, agentVerified, balancesOk, balancesUnavailable, balancesZero, FLIGHT_WATCH_ID, NOW, OWNER } from './sample-data';

const meta = { title: 'Identity/Passports and balances' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const checkNames: Record<string, string> = {
  registry_entity_key: 'Registered on the network with its own key',
  id_derives_from_key: 'Its ID comes from that key',
  card_signature: 'Its public card is signed by that key',
  owner_signed_agent: 'You signed for it',
  registry_owner: 'The network lists you as its owner',
};

export const Chips: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(['claimed', 'ready', 'draft', 'checking', 'verified', 'failed', 'unavailable'] as const).map((s) => (
        <PassportChip key={s} state={s} />
      ))}
    </div>
  ),
};

export const OwnerPassport: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-6 md:grid-cols-2">
      {(['claimed', 'verified', 'checking', 'failed', 'unavailable'] as const).map((state) => (
        <OwnerIdentityCard
          key={state}
          name={OWNER.name}
          username={OWNER.handle}
          state={state}
          checkedAt={state === 'claimed' || state === 'checking' ? undefined : NOW}
          onVerify={() => undefined}
        />
      ))}
    </div>
  ),
};

export const AgentPassport: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-6 md:grid-cols-2">
      <PassportCard
        title="Flight Watch"
        subtitle="Owned by @maya-rao-x7k2"
        state="failed"
        checkedAt={NOW}
        explanation="Not on the network yet. Publish to verify."
        details={[
          { label: 'Reads', value: 'Flight status from AirnodeHub' },
          { label: 'Asks you before', value: 'Sending an update to a client' },
        ]}
        evidence={[{ label: 'Draft ID', value: agentDraft.subject.draftId ?? '' }]}
        onVerify={() => undefined}
      />
      <PassportCard
        title="Flight Watch"
        subtitle="Owned by @maya-rao-x7k2"
        state="verified"
        checkedAt={NOW}
        explanation="We checked that this assistant's ID is registered on the network, that its public card is signed by its own key, and that you signed for it."
        checks={agentVerified.checks.map((c) => ({ label: checkNames[c.name] ?? c.name, ok: c.ok }))}
        evidence={[
          { label: 'Network ID', value: agentVerified.subject.networkId ?? '' },
          { label: 'Key fingerprint', value: agentVerified.subject.keyFingerprint ?? '' },
        ]}
        onVerify={() => undefined}
      />
      <PassportCard
        title="Flight Watch"
        subtitle="Owned by @maya-rao-x7k2"
        state="failed"
        checkedAt={NOW}
        explanation="Its public card's signature did not check out. Try again; if it keeps failing, publish it again."
        checks={agentFailed.checks.map((c) => ({ label: checkNames[c.name] ?? c.name, ok: c.ok }))}
        onVerify={() => undefined}
      />
      <PassportCard title="Flight Watch" subtitle="Owned by @maya-rao-x7k2" state="ready" onVerify={() => undefined} />
    </div>
  ),
};

export const Balances: Story = {
  render: () => (
    <div className="grid max-w-3xl gap-4 md:grid-cols-2">
      <BalancePanel label="Your balance" amount={balancesOk.you} onRefresh={() => undefined} />
      <BalancePanel label="Your balance · a real zero" amount={balancesZero.you} onRefresh={() => undefined} />
      <BalancePanel label="Your balance · could not read" amount={balancesUnavailable.you} onRefresh={() => undefined} />
      <BalancePanel label="Your balance · loading" amount={undefined} onRefresh={() => undefined} />
      <BalancePanel label="Flight Watch" amount={balancesOk.byAssistant[FLIGHT_WATCH_ID]} compact />
      <BalancePanel label="New assistant" amount={{ usd: null, state: 'none', readAt: NOW }} compact />
    </div>
  ),
};
