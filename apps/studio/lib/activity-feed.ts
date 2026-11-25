// Recent activity on Home (docs/studio/DESIGN.md §11): our own events merged with uses by other businesses, newest
// first, in plain words. Pure. Events carry ids, statuses and amounts only, so nothing a person typed shows up here.
import type { ActivityEvent, ActivityItemView } from './contracts';
import { copy } from './copy';
import { formatUsd } from './format';
import type { TaskView } from './gateway/client';

type Row = ActivityEvent & { id: number };

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function fromEvent(e: Row, names: Record<string, string>): Omit<ActivityItemView, 'id' | 'source'> | null {
  const f = copy.feed;
  const name = (e.assistantId && names[e.assistantId]) || 'Your assistant';
  const status = String(e.props?.status ?? '');
  const checked = status === 'verified' ? { meta: f.verified, tone: 'ok' as const } : status === 'unavailable' ? { meta: f.unavailable, tone: 'neutral' as const } : { meta: f.notVerified, tone: 'failed' as const };
  switch (e.type) {
    case 'run_completed': {
      const cost = num(e.props?.costUsd);
      const held = e.props?.held === true;
      return { title: held ? f.runHeld(name) : f.runCompleted(name), assistantName: name, at: e.at, ...(held ? { meta: f.held, tone: 'held' as const } : cost > 0 ? { meta: formatUsd(cost), tone: 'neutral' as const } : { tone: 'ok' as const }) };
    }
    case 'review_created':
      return { title: f.reviewCreated, assistantName: name, at: e.at, ...(e.props?.kind === 'held' ? { meta: f.held, tone: 'held' as const } : {}) };
    case 'review_approved':
      return { title: f.reviewApproved, assistantName: name, at: e.at, tone: 'ok' };
    case 'review_dismissed':
      return { title: f.reviewDismissed, assistantName: name, at: e.at, tone: 'neutral' };
    case 'owner_verify':
      return { title: f.ownerVerify, at: e.at, ...checked };
    case 'agent_verify':
      return { title: f.agentVerify(name), assistantName: name, at: e.at, ...checked };
    case 'assistant_created':
      return { title: f.assistantCreated(name), assistantName: name, at: e.at };
    case 'published':
      return { title: f.published(name), assistantName: name, at: e.at, tone: 'ok' };
    case 'claim_succeeded':
      return { title: f.claim, at: e.at, tone: 'ok' };
    default:
      // Counting events (first run, receipt opened, experience selected…) are for the funnel, not for the person.
      return null;
  }
}

/** Our events and the Gateway's inbound tasks (another business used a published assistant), newest first. */
export function buildFeed(input: { events: Row[]; tasks?: TaskView[]; names: Record<string, string>; limit?: number }): ActivityItemView[] {
  const items: ActivityItemView[] = [];
  for (const e of input.events) {
    const v = fromEvent(e, input.names);
    if (v) items.push({ id: `e${e.id}`, source: 'you', ...v });
  }
  for (const t of input.tasks ?? []) {
    if (t.direction !== 'INBOUND') continue;
    const paid = num(t.paymentUsd);
    const ok = t.status === 'COMPLETED';
    const assistantName = t.listingId ? input.names[t.listingId] : undefined;
    items.push({
      id: `task-${t.id}`,
      source: 'other',
      title: copy.feed.usedByOther,
      ...(assistantName ? { assistantName } : {}),
      at: t.createdAt,
      ...(ok && paid > 0 ? { meta: formatUsd(paid), tone: 'ok' as const } : ok ? { tone: 'ok' as const } : { meta: copy.feed.failed, tone: 'failed' as const }),
    });
  }
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, input.limit ?? 20);
}
