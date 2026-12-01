import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { AnswerCard } from '@/components/answer-card';
import { ExploreCardView } from '@/components/explore-card';
import { MandateChoices } from '@/components/mandate-card';
import { MoneyMap } from '@/components/money-map';
import { TimelineRows } from '@/components/home/activity-timeline';
import { TodayStripView } from '@/components/home/today-strip';
import { RecallChips } from '@/components/recall-chips';
import { ReportProblem } from '@/components/report-problem';
import { StoryView } from '@/components/story-view';
import { DEMO_NOTES_FOR_STORIES } from './studio-demo-data';
import type { SourceReceipt } from '@/lib/contracts';
import { IMPOSTOR } from '@/lib/demo';
import { runMoney } from '@/lib/money';
import { SAMPLE_EXPLORE, sampleFeed, sampleToday } from '@/lib/sample';
import { savedStoryLines, storyLines, withPassports } from '@/lib/story';
import { trustScore } from '@/lib/trust';
import type { NotebookPage } from '@/lib/store/mandates';
import { fullRun, savedRun, searchCalling, hireRefused } from '@/test/fixtures/net-calls';
import { ApprovalStamp, HoldButton } from '../hold-button';
import { DemoBadge } from '../demo-badge';
import { Passport, PassportStamp } from '../passport';
import { TrustChip, TrustReasons, TrustRing } from '../trust';
import { VerifySequence } from '../verify-sequence';
import { finalFrame } from '@/lib/verify-sequence';
import { passportView } from '@/lib/passport';
import { agentFailed, agentVerified } from './sample-data';

const meta = { title: 'Studio demo/Pieces' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Stamps: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-6 p-4">
      <PassportStamp />
      <PassportStamp kind="issued" label="Issued" />
      <PassportStamp kind="issued" label="On the network" />
      <DemoBadge />
    </div>
  ),
};

export const VerifyChecks: Story = {
  render: () => (
    <div className="grid max-w-md gap-6">
      <VerifySequence result={null} checking frame={null} />
      <VerifySequence result={agentVerified} checking={false} frame={finalFrame(agentVerified)} explanation="We checked it." />
      <VerifySequence result={agentFailed} checking={false} frame={finalFrame(agentFailed)} explanation="Its public card's signature did not check out." />
    </div>
  ),
};

export const PassportRevealing: Story = {
  render: () => {
    const view = passportView({ kind: 'person', name: 'Priya Sharma', handle: 'priya-sharma-x7k2', issuedAt: '2026-12-01T09:00:00Z', state: 'claimed', id: 'zns:dev:priya' });
    return (
      <div className="grid max-w-xl gap-6">
        <Passport view={view} revealed={2} />
        <Passport view={view} revealed={6} stamped stampKind="issued" stampLabel="Issued" />
      </div>
    );
  },
};

export const HoldToApprove: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-4 p-4">
      <HoldButton onConfirm={() => undefined} />
      <HoldButton disabled onConfirm={() => undefined} />
      <ApprovalStamp by="sam-lee" when="2 min ago" />
      <ApprovalStamp by={null} when="just now" />
      <ApprovalStamp by="priya-x7k2" when="just now" signed={{ keyFingerprint: 'dzJ1xk…q9PwA=' }} />
    </div>
  ),
};

const high = trustScore({ identity: { passed: 5, total: 5 }, ownerVerified: true, track: { answered: 80, finished: 80, timedOut: 0, factsTotal: 40, factsSealed: 40, disputes: 0, days: 200, source: 'network' } }, { demo: true });
const mid = trustScore({ identity: { passed: 4, total: 5 }, ownerVerified: true, track: { answered: 18, finished: 20, timedOut: 1, factsTotal: 10, factsSealed: 7, disputes: 1, days: 30, source: 'studio' } }, { demo: true });
const low = IMPOSTOR.trust!;
const none = trustScore({});

export const Trust: Story = {
  render: () => (
    <div className="grid max-w-3xl gap-6 md:grid-cols-2">
      {[high, mid, low, none].map((t, i) => (
        <div key={i} className="flex items-start gap-4 rounded-card border border-border bg-card p-4">
          <TrustRing trust={t} />
          <div className="min-w-0 flex-1 space-y-3">
            <TrustChip trust={t} />
            <TrustReasons trust={t} />
          </div>
        </div>
      ))}
    </div>
  ),
};

export const Story_: Story = {
  name: 'Story view',
  render: () => (
    <div className="grid max-w-md gap-6">
      <StoryView lines={[]} />
      <StoryView lines={storyLines([searchCalling])} />
      <StoryView lines={withPassports(storyLines(fullRun), { 'zns:aaaa111122223333': true, 'zns:cccc111122223333': false })} />
      <StoryView lines={savedStoryLines(savedRun)} label="Last answer" />
      <StoryView lines={storyLines([...fullRun.slice(0, 2), hireRefused])} label="A hire refused before paying" />
    </div>
  ),
};

const receipt = (over: Partial<SourceReceipt> = {}): SourceReceipt => ({ source: 'Counterparty Check', provider: 'AirnodeHub', operation: 'x', verified: true, signedAt: null, dataUpdatedAt: null, checkedAt: null, amountUsd: null, paidBy: 'assistant', paymentRecorded: true, freshness: 'current', ...over });
const verdict = (v: string, extra = '') => `Verdict: ${v} — the company is real, but the wallet isn't theirs.\n\n- Johnson Matthey PLC is registered and active [Counterparty Check]\n- The wallet has no link to that company [Wallet Risk Screener]\n- A news story from March mentions a dispute${extra}`;

export const Answers: Story = {
  render: () => (
    <div className="grid max-w-xl gap-6">
      <AnswerCard text={verdict('Clear')} receipts={[receipt()]} />
      <AnswerCard text={`${verdict('Hold')}\n\nWhy: Counterparty Check says the company is clean, but Wallet Risk Screener found the wallet belongs to someone else.`} receipts={[receipt()]} onOpenReceipt={() => undefined} />
      <AnswerCard text={verdict('Stop')} />
      <AnswerCard text={'A **plain** answer with a list:\n\n- one\n- two\n\nSee [the register](https://example.com).'} />
    </div>
  ),
};

export const ExploreCards: Story = {
  render: () => (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      {SAMPLE_EXPLORE.map((c) => (
        <ExploreCardView key={c.entityId} card={c} />
      ))}
      <ExploreCardView card={IMPOSTOR} />
      <ExploreCardView card={{ ...SAMPLE_EXPLORE[0]!, mine: true }} />
    </div>
  ),
};

export const Money: Story = {
  render: () => (
    <div className="grid max-w-xl gap-6">
      <MoneyMap map={runMoney({ from: 'your assistant', calls: fullRun })} />
      <MoneyMap map={runMoney({ from: 'your assistant', calls: [{ id: 'a', kind: 'hire', tool: 'Supplier Shield', name: 'Supplier Shield', state: 'done', paidUsd: '0.25' }] })} />
    </div>
  ),
};

export const Notes: Story = {
  render: () => (
    <div className="grid max-w-xl gap-6">
      <RecallChips notes={DEMO_NOTES_FOR_STORIES} />
    </div>
  ),
};

export const MandateForm: Story = {
  render: function Render() {
    const [cap, setCap] = React.useState('2.00');
    const [pages, setPages] = React.useState<NotebookPage[]>(['rules']);
    return (
      <div className="max-w-md">
        <MandateChoices cap={cap} onCap={setCap} pages={pages} onPages={setPages} name="Supplier Shield" />
      </div>
    );
  },
};


const busy = { inUsd: '0.500000', outUsd: '0.160000', working: 1, waiting: 2, note: { text: 'Never pay a new supplier on the day I first hear of them.', page: 'rules', demo: false } } as const;

export const TodayBusy: Story = { name: 'Today strip: a busy day', render: () => <TodayStripView data={busy} className="max-w-3xl" /> };
export const TodayQuiet: Story = { name: 'Today strip: nothing yet', render: () => <TodayStripView data={{ inUsd: '0.000000', outUsd: '0.000000', working: 0, waiting: 0, note: null }} className="max-w-3xl" /> };
export const TodayMoneyUnknown: Story = { name: 'Today strip: money could not be read', render: () => <TodayStripView data={{ inUsd: null, outUsd: null, working: 3, waiting: 1, note: null }} className="max-w-3xl" /> };
export const TodaySample: Story = { name: 'Today strip: sample and staged note', render: () => <TodayStripView data={sampleToday()} sample className="max-w-3xl" /> };

export const Timeline: Story = {
  render: () => (
    <div className="max-w-xl rounded-card border border-border bg-card p-5">
      <TimelineRows items={sampleFeed()} />
    </div>
  ),
};

export const ReportAProblem: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-3 p-4">
      <ReportProblem assistantId="a1" runId="300" />
    </div>
  ),
};
