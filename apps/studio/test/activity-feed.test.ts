// Recent activity: plain words, newest first, and nothing a person typed.
import { describe, expect, it } from 'vitest';
import { buildFeed, groupByDay } from '../lib/activity-feed';
import type { ActivityEvent } from '../lib/contracts';
import { firstName, friendlyWhen, longDate } from '../lib/format';
import type { TaskView } from '../lib/gateway/client';

const ev = (id: number, type: ActivityEvent['type'], at: string, extra: Partial<ActivityEvent> = {}): ActivityEvent & { id: number } => ({ id, type, at, ...extra });
const names = { a1: 'Flight Watch' };
const task = (over: Partial<TaskView> = {}): TaskView => ({ id: 't1', listingId: 'a1', direction: 'INBOUND', callerId: 'zns:someone', status: 'COMPLETED', paymentUsd: '0.15', error: null, createdAt: '2026-11-26T12:00:00Z', updatedAt: '2026-11-26T12:00:01Z', ...over });

describe('buildFeed', () => {
  it('writes our events in plain words with the assistant\'s name', () => {
    const feed = buildFeed({
      names,
      events: [
        ev(1, 'run_completed', '2026-11-26T14:02:00Z', { assistantId: 'a1', props: { costUsd: '0.050000', held: false } }),
        ev(2, 'run_completed', '2026-11-26T13:00:00Z', { assistantId: 'a1', props: { costUsd: '0.050000', held: true } }),
        ev(3, 'review_approved', '2026-11-26T12:30:00Z', { assistantId: 'a1' }),
        ev(4, 'owner_verify', '2026-11-26T12:00:00Z', { props: { status: 'verified' } }),
        ev(5, 'agent_verify', '2026-11-26T11:00:00Z', { assistantId: 'a1', props: { status: 'failed', reason: 'not_published' } }),
      ],
    });
    expect(feed.map((f) => [f.title, f.meta])).toEqual([
      ['Flight Watch answered', '$0.05'],
      ['Flight Watch answered, held for review', 'Held'],
      ['Update approved, not sent', undefined],
      ['Your identity was checked', 'Verified'],
      ["Flight Watch's passport was checked", "Couldn't verify"],
    ]);
    expect(feed[0]).toMatchObject({ assistantName: 'Flight Watch', source: 'you', tone: 'neutral' });
  });

  it('an outage while checking reads "Couldn\'t check", not a failure', () => {
    const [f] = buildFeed({ names, events: [ev(1, 'owner_verify', '2026-11-26T12:00:00Z', { props: { status: 'unavailable' } })] });
    expect(f).toMatchObject({ meta: "Couldn't check", tone: 'neutral' });
  });

  it('leaves out events that only count things for the funnel', () => {
    const feed = buildFeed({ names, events: ['first_run', 'receipt_opened', 'experience_selected', 'workspace_ready', 'claim_failed', 'build_completed'].map((t, i) => ev(i, t as ActivityEvent['type'], '2026-11-26T10:00:00Z')) });
    expect(feed).toEqual([]);
  });

  it('merges other businesses\' uses, newest first, and names what they paid', () => {
    const feed = buildFeed({
      names,
      events: [ev(1, 'run_completed', '2026-11-26T11:00:00Z', { assistantId: 'a1', props: { costUsd: '0' } })],
      tasks: [task(), task({ id: 't2', status: 'FAILED', paymentUsd: null, createdAt: '2026-11-26T13:00:00Z' }), task({ id: 't3', direction: 'OUTBOUND' })],
    });
    expect(feed.map((f) => f.id)).toEqual(['task-t2', 'task-t1', 'e1']);
    expect(feed[0]).toMatchObject({ title: 'Used by another business', source: 'other', meta: 'Failed', tone: 'failed', assistantName: 'Flight Watch' });
    expect(feed[1]).toMatchObject({ meta: '$0.15', tone: 'ok' });
  });

  it('never carries what a person typed or was told: only titles, names, amounts', () => {
    const feed = buildFeed({ names, events: [ev(1, 'run_completed', '2026-11-26T11:00:00Z', { assistantId: 'a1', props: { costUsd: '0.05', question: 'BA 117 for Sam Jones', draft: 'Hi Sam' } as never })] });
    expect(JSON.stringify(feed)).not.toMatch(/Sam|BA 117/);
  });

  it('keeps at most `limit`, and falls back to a neutral name for an unknown assistant', () => {
    const many = Array.from({ length: 30 }, (_, i) => ev(i, 'review_created', `2026-11-26T10:${String(i).padStart(2, '0')}:00Z`, { assistantId: 'gone' }));
    const feed = buildFeed({ names, events: many, limit: 5 });
    expect(feed).toHaveLength(5);
    expect(feed[0]?.assistantName).toBe('Your assistant');
  });
});

describe('dates', () => {
  const now = new Date(2026, 10, 26, 15, 0, 0);
  it('says Today with the time, Yesterday, or the date', () => {
    expect(friendlyWhen(new Date(2026, 10, 26, 14, 2).toISOString(), now)).toBe('Today 14:02');
    expect(friendlyWhen(new Date(2026, 10, 25, 23, 0).toISOString(), now)).toBe('Yesterday');
    expect(friendlyWhen(new Date(2026, 6, 7, 9, 0).toISOString(), now)).toBe('Jul 7');
    expect(friendlyWhen('not a date', now)).toBe('');
  });
  it('writes the long date and the first name', () => {
    expect(longDate(now)).toBe('Thu, November 26');
    expect(firstName('Maya Rao')).toBe('Maya');
    expect(firstName('  Maya  ')).toBe('Maya');
    expect(firstName('')).toBe('');
  });
});


describe('the timeline (C23): hires, signed approvals, memory changes and stamps', () => {
  const kinds = (feed: ReturnType<typeof buildFeed>) => feed.map((f) => [f.kind, f.stamp ?? null]);

  it('a hire says who hired whom and what it paid, and is not stamped on its own', () => {
    const [f] = buildFeed({ names, events: [ev(1, 'assistant_hired', '2026-11-26T14:00:00Z', { assistantId: 'a1', props: { hiredId: 'zns:cp', paidUsd: '0.050000', hiredName: 'Counterparty Check' } })] });
    expect(f).toMatchObject({ title: 'Flight Watch hired Counterparty Check', meta: '$0.05', kind: 'hire' });
    expect(f?.stamp).toBeUndefined();
    // a hire from before names were kept still reads plainly, and a free one shows no amount
    const [old] = buildFeed({ names, events: [ev(2, 'assistant_hired', '2026-11-26T14:00:00Z', { assistantId: 'a1', props: { hiredId: 'zns:cp', paidUsd: '0' } })] });
    expect(old).toMatchObject({ title: 'Flight Watch hired another assistant' });
    expect(old?.meta).toBeUndefined();
  });
  it('an approval signed with the person\'s key is stamped Signed; one from before signing is not', () => {
    const feed = buildFeed({ names, events: [ev(1, 'review_approved', '2026-11-26T12:30:00Z', { assistantId: 'a1', props: { kind: 'review', signed: true } }), ev(2, 'review_approved', '2026-11-26T12:00:00Z', { assistantId: 'a1', props: { kind: 'review' } })] });
    expect(feed.map((f) => [f.title, f.stamp ?? null])).toEqual([['Update approved and signed, not sent', 'signed'], ['Update approved, not sent', null]]);
  });
  it('an answer is stamped Sealed only when it used sources and none was held back', () => {
    const run = (props: Record<string, string | number | boolean>) => buildFeed({ names, events: [ev(1, 'run_completed', '2026-11-26T14:02:00Z', { assistantId: 'a1', props })] })[0]?.stamp ?? null;
    expect(run({ costUsd: '0.05', receipts: 2, held: false })).toBe('sealed');
    expect(run({ costUsd: '0.05', receipts: 0, held: false })).toBeNull();
    expect(run({ costUsd: '0.05', receipts: 2, held: true })).toBeNull();
  });
  it('a passport check is stamped Checked only when it verified', () => {
    const feed = buildFeed({ names, events: [ev(1, 'owner_verify', '2026-11-26T12:00:00Z', { props: { status: 'verified' } }), ev(2, 'agent_verify', '2026-11-26T11:00:00Z', { assistantId: 'a1', props: { status: 'failed' } }), ev(3, 'owner_verify', '2026-11-26T10:00:00Z', { props: { status: 'unavailable' } })] });
    expect(kinds(feed)).toEqual([['identity', 'checked'], ['identity', null], ['identity', null]]);
  });
  it('notebook changes name the page and never the note, and a report names the assistant', () => {
    const feed = buildFeed({ names, events: [ev(1, 'memory_saved', '2026-11-26T14:00:00Z', { props: { page: 'suppliers' } }), ev(2, 'memory_forgotten', '2026-11-26T13:00:00Z', { props: { page: 'rules' } }), ev(3, 'problem_reported', '2026-11-26T12:00:00Z', { assistantId: 'a1' })] });
    expect(feed.map((f) => [f.kind, f.title])).toEqual([['memory', 'Saved to your notebook: Suppliers'], ['memory', 'Forgot a note from My rules'], ['report', 'You reported a problem with Flight Watch']]);
  });
  it('a use by another business is an incoming row', () => {
    expect(kinds(buildFeed({ names, events: [], tasks: [task()] }))).toEqual([['incoming', null]]);
  });
  it('every row has a kind, so the timeline can always draw an icon', () => {
    const all: ActivityEvent['type'][] = ['run_completed', 'assistant_hired', 'review_created', 'review_approved', 'review_dismissed', 'owner_verify', 'agent_verify', 'assistant_created', 'published', 'claim_succeeded', 'memory_saved', 'memory_forgotten', 'problem_reported'];
    const feed = buildFeed({ names, events: all.map((t, i) => ev(i, t, '2026-11-26T10:00:00Z', { assistantId: 'a1' })) });
    expect(feed).toHaveLength(all.length);
    for (const f of feed) expect(f.kind).toBeTruthy();
  });
});

describe('groupByDay', () => {
  const at = (day: number, hour = 12) => new Date(2026, 10, day, hour, 0, 0).toISOString();
  const row = (id: string, iso: string) => ({ id, title: id, at: iso, source: 'you' as const, kind: 'run' as const });
  const now = new Date(2026, 10, 26, 18, 0, 0);

  it('puts rows under Today, Yesterday and the date, newest first, and rows newest first inside a day', () => {
    const days = groupByDay([row('old', at(20)), row('t1', at(26, 9)), row('y', at(25)), row('t2', at(26, 15))], now);
    expect(days.map((d) => [d.label, d.items.map((i) => i.id)])).toEqual([['Today', ['t2', 't1']], ['Yesterday', ['y']], [expect.stringMatching(/Nov 20/), ['old']]]);
  });
  it('is empty for nothing, and skips a row with a date it cannot read', () => {
    expect(groupByDay([], now)).toEqual([]);
    expect(groupByDay([row('bad', 'not a date')], now)).toEqual([]);
  });
});
