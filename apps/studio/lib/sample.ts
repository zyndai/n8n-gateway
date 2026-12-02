// Sample data for preview mode (STUDIO_PREVIEW=1): what the screens look like with three agents and some use.
import type { ActivityItem, Agent, ChatTurn, Helper } from './types';
import type { Activity, BuildEvent, Part, PartState } from './builder/events';
import { copy } from './copy';
import { trustScore } from './trust';
import { fakeListings } from './demo';
import type { NetCall, ToolView } from './network';
import { recipeCostUsd, type Recipe } from './recipes';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const SAMPLE_HELPERS: Helper[] = [
  { name: 'Counterparty Check', what: 'Looks up a company and its registration', priceUsd: '0.05' },
  { name: 'Wallet Risk Screener', what: 'Screens a payment address for risk', priceUsd: '0.03' },
];

export const SAMPLE_FLIGHT_WATCH_ID = 'sample-flight-watch';

export const SAMPLE_AGENTS: Agent[] = [
  {
    id: SAMPLE_FLIGHT_WATCH_ID,
    name: 'Flight Watch',
    summary: "Checks a client's flight and drafts an update for you to approve.",
    status: 'draft',
    creditUsd: '1.95',
    earnedUsd: '0',
    priceUsd: '0.15',
    helpers: [],
    hasWorkflow: true,
    entityId: null,
    createdAt: ago(60 * 2),
  },
  {
    id: 'sample-supplier-check',
    name: 'Supplier Check',
    summary: 'Checks a new supplier and its payment address before you pay them.',
    status: 'live',
    creditUsd: '0.84',
    earnedUsd: '1.35',
    priceUsd: '0.15',
    helpers: SAMPLE_HELPERS,
    hasWorkflow: true,
    entityId: 'zns:5a8e0c2f4b6d8e1f3a5c7e9b1d3f5a7c',
    createdAt: ago(60 * 24 * 6),
  },
  {
    id: 'sample-page-summary',
    name: 'Page Summariser',
    summary: 'Reads any web page you send and gives a short, honest summary.',
    status: 'draft',
    creditUsd: '1.00',
    earnedUsd: '0',
    priceUsd: null,
    helpers: [],
    hasWorkflow: true,
    entityId: null,
    createdAt: ago(60 * 3),
  },
  {
    id: 'sample-address-screen',
    name: 'Address Screener',
    summary: 'Tells you whether a crypto address looks risky, in plain words.',
    status: 'paused',
    creditUsd: '0.62',
    earnedUsd: '0.21',
    priceUsd: '0.05',
    helpers: [SAMPLE_HELPERS[1] as Helper],
    hasWorkflow: true,
    entityId: 'zns:9c1d3e5f7a9b1c3d5e7f9a1b3c5d7e9f',
    createdAt: ago(60 * 24 * 12),
  },
];

export const SAMPLE_AGENT_A = 'zns:sample000000000000000000000001';
export const SAMPLE_AGENT_B = 'zns:sample000000000000000000000002';

/** What the sample agent can use on its own, for the picture of its network (S6). */
export const SAMPLE_NET_TOOLS: ToolView[] = [
  { name: 'Wallet Risk Screener', kind: 'helper', priceUsd: '0.03', what: 'Screens a payment address for risk' },
  { name: 'Web page reader', kind: 'web', what: 'Reads public web pages' },
];

const found = [
  { entityId: SAMPLE_AGENT_A, name: 'Companies House Lookup', what: 'Confirms a UK company and its status', priceUsd: '0.02' },
  { entityId: SAMPLE_AGENT_B, name: 'Registry Watch', what: 'Tracks filings for a company', priceUsd: '0.04' },
];
const search: NetCall = { id: 'Find agents#0', kind: 'search', tool: 'Find agents', state: 'calling', query: 'UK company registry' };
const hire: NetCall = { id: 'Hire an agent#0', kind: 'hire', tool: 'Hire an agent', state: 'calling', agentId: SAMPLE_AGENT_A, name: 'Companies House Lookup', priceUsd: '0.02' };
const screen: NetCall = { id: 'Wallet Risk Screener#0', kind: 'helper', tool: 'Wallet Risk Screener', state: 'calling', name: 'Wallet Risk Screener', priceUsd: '0.03' };

/** A scripted run for preview mode: it searches, finds two agents, hires one, then uses its own helper. `at` is ms from the start. */
export const SAMPLE_RUN: { at: number; calls: NetCall[] }[] = [
  { at: 900, calls: [search] },
  { at: 2300, calls: [{ ...search, state: 'done', found }] },
  { at: 3000, calls: [{ ...search, state: 'done', found }, hire] },
  { at: 5200, calls: [{ ...search, state: 'done', found }, { ...hire, state: 'done', paidUsd: '0.020000' }] },
  { at: 5900, calls: [{ ...search, state: 'done', found }, { ...hire, state: 'done', paidUsd: '0.020000' }, screen] },
  { at: 7600, calls: [{ ...search, state: 'done', found }, { ...hire, state: 'done', paidUsd: '0.020000' }, { ...screen, state: 'done', paidUsd: '0.030000' }] },
];

export const SAMPLE_CHAT: ChatTurn[] = [
  { role: 'user', text: 'Check Johnson Matthey PLC and the wallet 0xd8dA…6045 before I pay their invoice.' },
  {
    role: 'agent',
    text:
      'Johnson Matthey PLC is a registered UK company (number 00033774) and looks active. The wallet has no history with sanctioned services or mixers, so the payment looks low risk.\n\nI would go ahead, and keep the receipt for your records.',
    used: { helpers: 2, costUsd: '0.05' },
    details: ['Companies House Lookup · $0.02 · found on the network', 'Wallet Risk Screener · $0.03'],
    net: [
      { kind: 'hire', tool: 'Hire an agent', ok: true, agentId: SAMPLE_AGENT_A, name: 'Companies House Lookup', priceUsd: '0.02', paidUsd: '0.020000' },
      { kind: 'helper', tool: 'Wallet Risk Screener', ok: true, name: 'Wallet Risk Screener', priceUsd: '0.03', paidUsd: '0.030000' },
    ],
  },
];

export const SAMPLE_ACTIVITY: ActivityItem[] = [
  { id: 'a1', kind: 'other', at: ago(12), ok: true, amountUsd: '0.15', title: 'Checked a supplier' },
  { id: 'a2', kind: 'you', at: ago(95), ok: true, amountUsd: '0.08', title: 'Check Johnson Matthey PLC and its wallet' },
  { id: 'a3', kind: 'other', at: ago(60 * 7), ok: true, amountUsd: '0.15', title: 'Checked a supplier' },
  { id: 'a4', kind: 'other', at: ago(60 * 26), ok: false, amountUsd: '0', title: 'Checked a supplier' },
  { id: 'a5', kind: 'you', at: ago(60 * 30), ok: true, amountUsd: '0.08', title: 'Is this address risky? 0x7a25…88D' },
];

/** What the scripted builder says in preview mode, in order. */
export const SAMPLE_BUILD = {
  idea: 'Check a new supplier before I pay them',
  reply: 'Got it. I will look up the company and screen the payment address. Two quick questions: do you usually pay in crypto, and do you want a short verdict or a full report?',
  followUp: 'Short verdict, and yes, mostly crypto.',
  plan: 'Perfect. I found two helpers that fit. Building your assistant now.',
  agent: {
    name: 'Supplier Check',
    does: 'Checks a new supplier and its payment address before you pay them, and gives a short verdict.',
    costUsd: '0.08',
    helpers: SAMPLE_HELPERS,
  },
} as const;

/** What the scripted edit says in preview mode (the Make changes tab). */
export const SAMPLE_EDIT = {
  suggestion: 'Also check sanctions lists',
  reply: 'Done. I added a sanctions check to your assistant and tried it on a sample supplier: it came back clean. Your live assistant now uses the change.',
} as const;

// --- S5.3: the scripted build and change, as the same events a real build sends, so preview mode shows the same
// picture filling in. Each entry waits `ms`, then applies the event.
type Scripted = [ms: number, event: BuildEvent];

const sampleParts = (state: PartState, tools: Part[] = [], main: PartState = state): Part[] => [
  { id: 'network', kind: 'network', state: main === 'used' || main === 'testing' ? 'ready' : main },
  { id: 'chat', kind: 'chat', state: main },
  { id: 'request', kind: 'request', state: main },
  { id: 'brain', kind: 'brain', state: main },
  ...tools,
  { id: 'answer', kind: 'answer', state: main },
];
const sampleTools = (state: PartState, cost = false): Part[] =>
  SAMPLE_HELPERS.map((h) => ({ id: `tool:${h.name}`, kind: 'helper', label: h.name, detail: h.what, priceUsd: h.priceUsd, state, ...(cost ? { costUsd: h.priceUsd } : {}) }));
const act = (id: string, label: string, state: Activity['state'] = 'running'): BuildEvent => ({ type: 'activity', activity: { id, label, state } });

/** The first message: the builder asks two questions and names the agent. */
export const SAMPLE_BUILD_ASK: Scripted[] = [
  [700, { type: 'text', delta: SAMPLE_BUILD.reply }],
  [200, { type: 'done' }],
];

/** The follow-up: find helpers, plan, build, try it, ready. */
export function sampleBuildScript(): Scripted[] {
  const b = copy.build;
  const preview = { name: SAMPLE_BUILD.agent.name, does: SAMPLE_BUILD.agent.does, helpers: [...SAMPLE_HELPERS], costUsd: SAMPLE_BUILD.agent.costUsd, suggestedPriceUsd: '0.15' };
  return [
    [500, { type: 'progress', step: 'finding' }],
    [0, act('s1', b.searching('company registry check'))],
    [900, act('s1', b.found('3'), 'done')],
    [200, act('s2', b.searching('crypto address risk'))],
    [900, act('s2', b.found('2'), 'done')],
    [300, { type: 'text', delta: SAMPLE_BUILD.plan }],
    [300, { type: 'preview', preview }],
    [0, { type: 'blueprint', parts: sampleParts('planned', sampleTools('planned')) }],
    [0, act('s3', b.planned(SAMPLE_BUILD.agent.name), 'done')],
    [600, { type: 'progress', step: 'building' }],
    [0, act('s4', b.saving)],
    [0, { type: 'blueprint', parts: sampleParts('building', sampleTools('building')) }],
    [1400, { type: 'blueprint', parts: sampleParts('ready', sampleTools('ready')) }],
    [0, act('s4', b.saved, 'done')],
    [500, { type: 'progress', step: 'testing' }],
    [0, act('s5', b.trying('Check Acme Trading Ltd, paying to 0x52…a1'))],
    [0, { type: 'blueprint', parts: sampleParts('testing', sampleTools('testing')) }],
    [1800, act('s6', b.helperUsed('Counterparty Check', '$0.05'), 'done')],
    [600, act('s7', b.helperUsed('Wallet Risk Screener', '$0.03'), 'done')],
    [400, { type: 'blueprint', parts: sampleParts('ready', sampleTools('used', true), 'used') }],
    [0, act('s5', b.answered('Check Acme Trading Ltd, paying to 0x52…a1', '7'), 'done')],
    [500, { type: 'progress', step: 'ready' }],
    [0, act('s8', b.ready, 'done')],
    [0, { type: 'text', delta: `\n\n${copy.create.ready}` }],
    [100, { type: 'done' }],
  ];
}

/** Preview mode: a ready-made assistant being set up, as the same events the server sends (lib/builder/recipe.ts). */
export function sampleRecipeScript(recipe: Recipe): Scripted[] {
  const b = copy.build;
  const r = copy.recipe;
  const tools = (state: PartState): Part[] => recipe.helpers.map((h) => ({ id: `tool:${h.name}`, kind: 'helper', label: h.name, detail: h.what, priceUsd: h.priceUsd, state }));
  const preview = { name: recipe.name, does: recipe.summary, helpers: recipe.helpers.map((h) => ({ ...h })), costUsd: recipeCostUsd(recipe.helpers), suggestedPriceUsd: recipe.priceUsd, reads: recipe.reads, rule: recipe.rule, asksBefore: recipe.asksBefore };
  return [
    [300, { type: 'text', delta: r.intro(recipe.name) }],
    [300, { type: 'progress', step: 'finding' }],
    ...recipe.helpers.flatMap((h, i): Scripted[] => [
      [0, act(`f${i}`, b.searching(h.name))],
      [650, act(`f${i}`, r.found(h.name), 'done')],
    ]),
    [200, { type: 'preview', preview }],
    [0, { type: 'blueprint', parts: sampleParts('planned', tools('planned')) }],
    [0, act('p', b.planned(recipe.name), 'done')],
    [500, { type: 'progress', step: 'building' }],
    [0, act('s', r.saving)],
    [0, { type: 'blueprint', parts: sampleParts('building', tools('building')) }],
    [1200, { type: 'blueprint', parts: sampleParts('ready', tools('ready')) }],
    [0, act('s', b.saved, 'done')],
    [400, { type: 'progress', step: 'testing' }],
    [0, act('c', r.checking)],
    [700, act('c', r.checked, 'done')],
    [400, { type: 'progress', step: 'ready' }],
    [0, act('d', b.ready, 'done')],
    [0, { type: 'text', delta: `\n\n${r.ready(recipe.name)}` }],
    [100, { type: 'done' }],
  ];
}

/** The Make changes tab: read the agent, add a sanctions helper, try it, and the change goes live. */
export function sampleEditScript(): Scripted[] {
  const b = copy.build;
  const sanctions: Part = { id: 'tool:Sanctions Screen', kind: 'helper', label: 'Sanctions Screen', detail: 'Checks a name against sanctions lists', priceUsd: '0.02', state: 'ready' };
  return [
    [400, { type: 'progress', step: 'building' }],
    [0, act('e1', b.reading)],
    [700, { type: 'blueprint', parts: sampleParts('ready', sampleTools('ready')) }],
    [0, act('e1', b.reading, 'done')],
    [300, act('e2', b.searching('sanctions list check'))],
    [800, act('e2', b.found('1'), 'done')],
    [200, act('e3', b.changing)],
    [0, { type: 'blueprint', parts: sampleParts('ready', [...sampleTools('ready'), { ...sanctions, state: 'building' }]) }],
    [1100, { type: 'blueprint', parts: sampleParts('ready', [...sampleTools('ready'), sanctions]) }],
    [0, act('e3', b.changed, 'done')],
    [400, { type: 'progress', step: 'testing' }],
    [0, act('e4', b.trying('Check Acme Trading Ltd'))],
    [0, { type: 'blueprint', parts: sampleParts('testing', [...sampleTools('testing'), { ...sanctions, state: 'testing' }]) }],
    [1600, act('e5', b.helperUsed('Sanctions Screen', '$0.02'), 'done')],
    [300, { type: 'blueprint', parts: sampleParts('ready', [...sampleTools('ready'), { ...sanctions, state: 'used', costUsd: '0.02' }], 'used') }],
    [0, act('e4', b.answered('Check Acme Trading Ltd', '5'), 'done')],
    [400, { type: 'progress', step: 'ready' }],
    [0, act('e6', b.ready, 'done')],
    [0, { type: 'text', delta: SAMPLE_EDIT.reply }],
    [100, { type: 'done' }],
  ];
}

// --- Home, the review inbox and the chat page in preview mode (STUDIO_PREVIEW=1): sample data, never real. ---

/** What the sample Flight Watch reads, its rule and what it asks before (kept in the preview store). */
export const SAMPLE_PURPOSE = { reads: 'Flight status from AirnodeHub', rule: 'Flag a delay over 30 minutes or a cancellation', asksBefore: 'Sending an update to a client' } as const;

const SAMPLE_DRAFT =
  'BA 117 (London Heathrow \u2192 New York JFK) on 7 July is delayed: now leaving 15:25 instead of 14:40 local time.\n\n' +
  'Draft update: "Hi Sam, a quick heads-up: your BA 117 flight today is running about 45 minutes late and now departs at 15:25. ' +
  "No action needed. I'll keep an eye on it and let you know if anything changes.\"";

const sampleReceipt = (over: Partial<import('./contracts').SourceReceipt> = {}): import('./contracts').SourceReceipt => ({
  source: 'Flight status', provider: 'AirnodeHub', operation: 'flightStatusOnDate', verified: true,
  signedAt: ago(40), dataUpdatedAt: ago(47), checkedAt: ago(40), amountUsd: '0.050000', paidBy: 'assistant', paymentRecorded: true, freshness: 'current', ...over,
});

/** The preview inbox: one draft waiting, one answer held (stale), two already handled. */
export function sampleInbox(): Omit<import('./contracts').InboxItem, 'id' | 'createdAt' | 'resolvedAt' | 'approvedBy' | 'signed'>[] {
  const base = { assistantId: SAMPLE_FLIGHT_WATCH_ID, assistantName: 'Flight Watch' };
  return [
    { ...base, runId: 'sample-1', kind: 'review', state: 'open', title: 'BA 117 on 7 Jul', reason: 'asks_before', draft: SAMPLE_DRAFT, receipts: [sampleReceipt()] },
    { ...base, runId: 'sample-2', kind: 'held', state: 'open', title: 'LH 400 on 8 Jul', reason: 'stale_source', draft: 'The flight data is older than we like, so this answer is held until it is checked again.', receipts: [sampleReceipt({ dataUpdatedAt: ago(60 * 9), freshness: 'stale' })] },
    { ...base, runId: 'sample-3', kind: 'review', state: 'approved', title: 'AF 22 on 6 Jul', reason: 'asks_before', draft: SAMPLE_DRAFT, receipts: [sampleReceipt()] },
    { ...base, runId: 'sample-4', kind: 'review', state: 'dismissed', title: 'EK 5 on 5 Jul', reason: 'asks_before', draft: SAMPLE_DRAFT, receipts: [sampleReceipt()] },
  ];
}

/** R7: the labelled sample of reliability. Real assistants with no history say "still building" instead. */
export const SAMPLE_RELIABILITY = { percent: '97', onTime: '29', total: '30' } as const;

/**
 * R7: an illustrative purchase and how it splits. PLACEHOLDER figures: marketing supplies the real ones (PRD §11).
 * They never touch a balance, the inbox, activity or a verified state.
 */
export const SAMPLE_EARNINGS = { buyerUsd: '0.15', specialistUsd: '0.05', platformUsd: '0.01', creatorUsd: '0.09' } as const;


// ------------------------------------------------------------------------------------------------ Explore (preview)

const sampleCard = (id: string, name: string, summary: string, priceUsd: string, over: Partial<import('./contracts').ExploreCard> = {}): import('./contracts').ExploreCard => ({
  entityId: `zns:${id.padEnd(32, '0')}`,
  name,
  summary,
  category: 'compliance',
  priceUsd,
  maker: null,
  studio: false,
  mine: false,
  hires: null,
  trust: null,
  ...over,
});

export const SAMPLE_EXPLORE: import('./contracts').ExploreCard[] = [
  sampleCard('aaaa', 'Supplier Shield', 'Checks a supplier and its payment address, and says Clear, Hold or Stop.', '0.25', { studio: true, maker: 'priya-sample', hires: 12, trust: trustScore({ identity: { passed: 5, total: 5 }, ownerVerified: true, track: { answered: 38, finished: 40, timedOut: 1, factsTotal: 20, factsSealed: 18, disputes: 0, days: 60, source: 'network' } }, { demo: true }) }),
  sampleCard('bbbb', 'Counterparty Check', 'Looks up a company and its registration.', '0.05'),
  sampleCard('cccc', 'Wallet Risk Screener', 'Screens a payment address for risk.', '0.03'),
];

/** The preview's Explore: the three showcase assistants, then the example listings (the same ones the real Explore shows). */
export function sampleExplore(q: string, kind: import('./contracts').ExploreKind = 'agent', limit = 48): import('./contracts').ExploreResult {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const all = [...SAMPLE_EXPLORE, ...fakeListings({})].filter((c) => words.every((w) => `${c.name} ${c.summary} ${c.category}`.toLowerCase().includes(w)));
  const of = (k: import('./contracts').ExploreKind) => all.filter((c) => (c.kind ?? 'agent') === k);
  const list = of(kind);
  return { cards: list.slice(0, limit), total: list.length, counts: { agent: of('agent').length, service: of('service').length } };
}

export function sampleExploreProfile(id: string): import('./contracts').ExploreProfile {
  const card = [...SAMPLE_EXPLORE, ...fakeListings({})].find((c) => c.entityId === id) ?? (SAMPLE_EXPLORE[0] as import('./contracts').ExploreCard);
  return {
    ...card,
    purpose: card.studio ? { reads: 'Company and wallet checks', rule: 'Holds when the sources disagree', asksBefore: null } : null,
    belowRule: null,
    helpers: card.studio ? [{ entityId: SAMPLE_EXPLORE[1]?.entityId ?? '', name: 'Counterparty Check', hires: 9 }, { entityId: SAMPLE_EXPLORE[2]?.entityId ?? '', name: 'Wallet Risk Screener', hires: 7 }] : [],
  };
}


// ------------------------------------------------------------------------------------------------ Today and the timeline (preview)

/** Preview's "Today" strip: made up, and the strip says so. */
export function sampleToday(): import('./contracts').TodayView {
  return { inUsd: '0.500000', outUsd: '0.160000', working: 1, waiting: 2, note: { text: 'Never pay a new supplier on the day I first hear of them.', page: 'rules', demo: true } };
}

/** Preview's timeline: one of each kind of row, newest first. Made up, and the timeline says so. */
export function sampleFeed(): import('./contracts').ActivityItemView[] {
  const row = (id: string, minutesAgo: number, v: Omit<import('./contracts').ActivityItemView, 'id' | 'at' | 'source'> & { source?: 'you' | 'other' }): import('./contracts').ActivityItemView => ({ id, at: ago(minutesAgo), source: 'you', ...v });
  return [
    row('s1', 4, { kind: 'run', title: 'Supplier Shield answered', assistantName: 'Supplier Shield', meta: '$0.35', tone: 'neutral', stamp: 'sealed' }),
    row('s2', 5, { kind: 'hire', title: 'Supplier Shield hired Counterparty Check', assistantName: 'Supplier Shield', meta: '$0.05', tone: 'neutral' }),
    row('s3', 30, { kind: 'approval', title: 'Update approved and signed, not sent', assistantName: 'Supplier Shield', tone: 'ok', stamp: 'signed' }),
    row('s4', 55, { kind: 'memory', title: 'Saved to your notebook: Suppliers', tone: 'ok' }),
    row('s5', 90, { kind: 'incoming', title: 'Used by another business', assistantName: 'Supplier Shield', meta: '$0.25', tone: 'ok', source: 'other' }),
    row('s6', 24 * 60 + 15, { kind: 'identity', title: "Supplier Shield's passport was checked", assistantName: 'Supplier Shield', meta: 'Verified', tone: 'ok', stamp: 'checked' }),
  ];
}
