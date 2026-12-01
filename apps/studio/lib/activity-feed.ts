// Recent activity on Home (docs/studio/DESIGN.md §11): our own events merged with uses by other businesses, newest
// first, in plain words. Pure. Events carry ids, statuses and amounts only, so nothing a person typed shows up here.
import type { ActivityEvent, ActivityItemView, FeedKind, FeedStamp } from './contracts';
import { copy } from './copy';
import { formatUsd } from './format';
import type { TaskView } from './gateway/client';

type Row = ActivityEvent & { id: number };

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const PAGES = copy.notebook.pages;
const pageLabel = (v: unknown): string => (typeof v === 'string' && v in PAGES ? PAGES[v as keyof typeof PAGES] : copy.notebook.title);
const withKind = <T extends object>(kind: FeedKind, v: T, stamp?: FeedStamp): T & { kind: FeedKind; stamp?: FeedStamp } => ({ ...v, kind, ...(stamp ? { stamp } : {}) });

function fromEvent(e: Row, names: Record<string, string>): Omit<ActivityItemView, 'id' | 'source'> | null {
  const f = copy.feed;
  const name = (e.assistantId && names[e.assistantId]) || 'Your assistant';
  const status = String(e.props?.status ?? '');
  const checked = status === 'verified' ? { meta: f.verified, tone: 'ok' as const } : status === 'unavailable' ? { meta: f.unavailable, tone: 'neutral' as const } : { meta: f.notVerified, tone: 'failed' as const };
  switch (e.type) {
    case 'run_completed': {
      const cost = num(e.props?.costUsd);
      const held = e.props?.held === true;
      // Sealed only when the answer used sources and every one of them was current: a held answer has something unproven in it.
      const stamp: FeedStamp | undefined = !held && num(e.props?.receipts) > 0 ? 'sealed' : undefined;
      return withKind('run', { title: held ? f.runHeld(name) : f.runCompleted(name), assistantName: name, at: e.at, ...(held ? { meta: f.held, tone: 'held' as const } : cost > 0 ? { meta: formatUsd(cost), tone: 'neutral' as const } : { tone: 'ok' as const }) }, stamp);
    }
    case 'assistant_hired': {
      const paid = num(e.props?.paidUsd);
      const helper = typeof e.props?.hiredName === 'string' && e.props.hiredName ? e.props.hiredName : null;
      return withKind('hire', { title: f.hired(name, helper), assistantName: name, at: e.at, ...(paid > 0 ? { meta: formatUsd(paid) } : {}), tone: 'neutral' as const });
    }
    case 'review_created':
      return withKind('approval', { title: f.reviewCreated, assistantName: name, at: e.at, ...(e.props?.kind === 'held' ? { meta: f.held, tone: 'held' as const } : {}) });
    case 'review_approved':
      return e.props?.signed === true ? withKind('approval', { title: f.reviewApprovedSigned, assistantName: name, at: e.at, tone: 'ok' as const }, 'signed') : withKind('approval', { title: f.reviewApproved, assistantName: name, at: e.at, tone: 'ok' as const });
    case 'review_dismissed':
      return withKind('approval', { title: f.reviewDismissed, assistantName: name, at: e.at, tone: 'neutral' as const });
    case 'owner_verify':
      return withKind('identity', { title: f.ownerVerify, at: e.at, ...checked }, status === 'verified' ? 'checked' : undefined);
    case 'agent_verify':
      return withKind('identity', { title: f.agentVerify(name), assistantName: name, at: e.at, ...checked }, status === 'verified' ? 'checked' : undefined);
    case 'assistant_created':
      return withKind('publish', { title: f.assistantCreated(name), assistantName: name, at: e.at });
    case 'published':
      return withKind('publish', { title: f.published(name), assistantName: name, at: e.at, tone: 'ok' as const });
    case 'claim_succeeded':
      return withKind('identity', { title: f.claim, at: e.at, tone: 'ok' as const });
    case 'memory_saved':
      return withKind('memory', { title: f.memorySaved(pageLabel(e.props?.page)), at: e.at, tone: 'ok' as const });
    case 'memory_forgotten':
      return withKind('memory', { title: f.memoryForgotten(pageLabel(e.props?.page)), at: e.at, tone: 'neutral' as const });
    case 'problem_reported':
      return withKind('report', { title: f.problemReported(name), assistantName: name, at: e.at, tone: 'neutral' as const });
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
      kind: 'incoming' as const,
      ...(assistantName ? { assistantName } : {}),
      at: t.createdAt,
      ...(ok && paid > 0 ? { meta: formatUsd(paid), tone: 'ok' as const } : ok ? { tone: 'ok' as const } : { meta: copy.feed.failed, tone: 'failed' as const }),
    });
  }
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, input.limit ?? 20);
}

export interface FeedDay {
  /** "Today", "Yesterday", or the date. */
  label: string;
  items: ActivityItemView[];
}

/** The timeline's rows under their day, newest day first. Days are the reader's own: they decide what "today" is. */
export function groupByDay(items: readonly ActivityItemView[], now: Date = new Date(), words: { today: string; yesterday: string } = copy.home.timeline): FeedDay[] {
  const dayOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const out: { key: number; day: FeedDay }[] = [];
  for (const it of [...items].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const t = new Date(it.at);
    if (Number.isNaN(t.getTime())) continue;
    const key = dayOf(t);
    let g = out.find((x) => x.key === key);
    if (!g) {
      const diff = Math.round((dayOf(now) - key) / 86_400_000);
      g = { key, day: { label: diff === 0 ? words.today : diff === 1 ? words.yesterday : t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), items: [] } };
      out.push(g);
    }
    g.day.items.push(it);
  }
  return out.map((g) => g.day);
}
