// Starting and reading an assistant's run, with the safety and the review that surround it (docs/studio/DESIGN.md
// §8.3, §9). Takes the store and the agent service as dependencies, so it is tested against fakes.
//
//  - A message is started once: the client's Idempotency-Key is claimed in the store before anything is charged, so a
//    retry, a double click or a reload returns the same run. Reading a run never starts one (polling never pays).
//  - When a run is first seen finished, it may add one item to the owner's inbox: Held when a receipt is stale or
//    unverified, otherwise Needs you when the assistant asks before acting. One per run, however often it is read.
import type { InboxItem, InboxReason, SourceReceipt, StartRunResponse } from './contracts';
import { mandateGate, startOfUtcDay } from './mandate';
import { pickNotes, noteLines, stripRemember } from './memory';
import { AgentError, type AgentService, type ChatTurnIn } from './agents/service';
import type { RunView } from './n8n/runs';
import { toMicros, type NetCall } from './network';
import { plainName } from './story';
import type { Store } from './store';

export interface RunsDeps {
  store: Store;
  agents: Pick<AgentService, 'startChat' | 'readChatServer' | 'load'>;
  now?: () => number;
  /** Another agent's passport check (C14), cached by the caller. Without it nothing is checked. */
  checkPassport?: (entityId: string) => Promise<import('./contracts').IdentityResult | null>;
}

/** A browser-made key per message: letters, digits, dashes and underscores (a UUID fits). */
const KEY = /^[A-Za-z0-9_-]{8,100}$/;

/** What the run reader answers (DESIGN §4.3). Never raw execution data. */
export interface RunResponse {
  status: RunView['status'];
  answer?: string;
  helpers: RunView['helpers'];
  costUsd: string;
  calls: NetCall[];
  receipts: SourceReceipt[];
  inboxItemId?: string;
  /** Hired agents whose passport was checked: true when it verified, false when it did not or could not be checked (C14). */
  passports?: Record<string, boolean>;
  /** The assistant suggested remembering something: nothing is saved until the person says so. */
  proposal?: { id: string; page: 'about' | 'rules' | 'decisions' | 'suppliers'; text: string };
  errorKind?: RunView['errorKind'];
}

const inFlight = new Map<string, Promise<StartRunResponse>>();

/** Starts one run for one message, once per key. */
export function startRun(deps: RunsDeps, userId: string, listingId: string, key: string | null | undefined, message: string, history: ChatTurnIn[] = []): Promise<StartRunResponse> {
  if (!key || !KEY.test(key)) return Promise.reject(new AgentError('bad-input', 'A message needs its own key'));
  const flight = `${userId}|${key}`;
  // The same request twice at once in this process: the second waits for the first and gets its run.
  const running = inFlight.get(flight);
  if (running) return running.then((r) => ({ ...r, reused: true }));
  const p = begin(deps, userId, listingId, key, message, history).finally(() => inFlight.delete(flight));
  inFlight.set(flight, p);
  return p;
}

async function begin(deps: RunsDeps, userId: string, listingId: string, key: string, message: string, history: ChatTurnIn[]): Promise<StartRunResponse> {
  const { store, agents } = deps;
  // Ownership first, so a key is never claimed for an assistant the person does not have.
  await agents.load(listingId);
  const claim = store.runRequests.begin(userId, key, listingId);
  if (claim.state === 'existing') {
    // The key belongs to a message for another assistant: it must not be used to reach this one.
    if (claim.listingId !== listingId) throw new AgentError('bad-input', 'That key was used for another assistant');
    return { runId: claim.runId, reused: true };
  }
  if (claim.state === 'pending') throw new AgentError('busy', 'This message is already being sent');
  try {
    // The person's own limits come before anything is paid: a paused or revoked mandate, or a day that has used its allowance.
    const now = (deps.now ?? Date.now)();
    const mandate = store.mandates.get(userId, listingId);
    const refused = mandateGate(mandate, store.runRequests.spentSince(userId, listingId, startOfUtcDay(now)));
    if (refused) throw new AgentError(refused, refused === 'over-cap' ? 'The daily allowance is used up' : 'The mandate is paused or revoked');
    // Notes go along only if the mandate allows their page, and only saved ones.
    const recalled = pickNotes(store.memory.list(userId, ['saved']), mandate);
    const { executionId } = await agents.startChat(listingId, message, history, noteLines(recalled));
    store.runRequests.complete(userId, key, executionId);
    return { runId: executionId, reused: false, ...(recalled.length ? { recalled } : {}) };
  } catch (err) {
    // Nothing was started, so nothing was charged: the same key may be tried again.
    store.runRequests.abandon(userId, key);
    throw err;
  }
}

/**
 * What a finished run shows about the agents in it, written to the ledger for the trust score (C19): which agents were hired
 * and whether each answered, and how many of the facts they showed carried a seal. A hire the network refused is not a job
 * the agent was given, so it is left out. Written once per run: the ledger ignores a second write.
 */
export function recordSeen(store: Pick<Store, 'ledger' | 'assistants'>, userId: string, listingId: string, runId: string, calls: readonly NetCall[], receipts: readonly SourceReceipt[]): void {
  const hired = new Map<string, { ok: boolean; names: string[] }>();
  for (const c of calls) {
    if ((c.kind !== 'hire' && c.kind !== 'helper') || !c.agentId || c.refused || c.state === 'calling') continue;
    const seen = hired.get(c.agentId) ?? { ok: false, names: [] };
    seen.ok = seen.ok || c.state === 'done';
    for (const n of [c.name, c.tool]) if (n) seen.names.push(plainName(n).toLowerCase());
    hired.set(c.agentId, seen);
  }
  // A helper's facts belong to the helper named on them, or to the only agent hired when the name does not say.
  const viaOf = (via: string): string | undefined => {
    const wanted = plainName(via).toLowerCase();
    // Every runtime hire shares one step name, so a name that fits several agents says nothing: those facts go to nobody.
    const named = [...hired].filter(([, h]) => h.names.includes(wanted));
    if (named.length === 1) return named[0]?.[0];
    return named.length === 0 && hired.size === 1 ? [...hired.keys()][0] : undefined;
  };
  const facts = new Map<string, { total: number; sealed: number }>();
  for (const r of receipts) {
    const owner = r.via ? viaOf(r.via) : undefined;
    if (!owner) continue;
    const f = facts.get(owner) ?? { total: 0, sealed: 0 };
    f.total += 1;
    if (r.verified) f.sealed += 1;
    facts.set(owner, f);
  }
  for (const [entityId, h] of hired) {
    const f = facts.get(entityId);
    store.ledger.add({ entityId, role: 'hired', userId, runId, ok: h.ok, ...(f ? { factsTotal: f.total, factsSealed: f.sealed } : {}) });
  }
  // The assistant that answered, when it is on the network: the facts it fetched itself (no helper named on them).
  const own = receipts.filter((r) => !r.via);
  const self = store.assistants.entityOf(listingId);
  if (self && own.length > 0) store.ledger.add({ entityId: self, role: 'ran', userId, runId, ok: true, factsTotal: own.length, factsSealed: own.filter((r) => r.verified).length });
}

/**
 * A person says there was a problem with an answer (C19). It counts against the agent that answered: the assistant itself when
 * it is on the network, or else the one assistant a "use it" assistant was made to pass requests to. Only a run the person
 * started themselves can be reported, and the same person reporting the same run again changes nothing.
 */
export async function reportProblem(deps: Pick<RunsDeps, 'store' | 'agents'>, userId: string, listingId: string, runId: string): Promise<{ counted: boolean }> {
  if (!/^\d{1,12}$/.test(runId)) throw new AgentError('bad-input', 'Not a run id');
  await deps.agents.load(listingId);
  const { store } = deps;
  if (!store.runRequests.startedBy(userId, listingId, runId)) throw new AgentError('not-found', 'No such answer');
  const entityId = store.assistants.entityOf(listingId) ?? store.mandates.get(userId, listingId)?.targetEntity ?? null;
  if (!entityId) return { counted: false };
  const first = store.ledger.report(entityId, userId, runId);
  if (first) store.activity.add(userId, 'problem_reported', listingId);
  return { counted: true };
}

/**
 * The short title of an inbox item: the person's question cut to one line. (The chat never sends the @mention chip as
 * text: it only picks where the message goes.)
 */
export function titleFromQuestion(question: string | undefined): string {
  const q = (question ?? '').replace(/\s+/g, ' ').trim();
  if (!q) return 'Update to review';
  return q.length > 60 ? `${q.slice(0, 57).trimEnd()}…` : q;
}

/** Why an answer is held: the first receipt that is not current says which kind of trouble it is. */
export function heldReason(receipts: SourceReceipt[]): InboxReason | null {
  const bad = receipts.find((r) => r.freshness !== 'current');
  if (!bad) return null;
  return bad.freshness === 'unverified' ? 'unverified_source' : 'stale_source';
}

/**
 * Reads a run. The first time it is seen finished with an answer, it adds the review or held item (once) and counts
 * the run (once). Everything here is idempotent: reading again changes nothing.
 */
export async function readRun(deps: RunsDeps, userId: string, listingId: string, runId: string): Promise<RunResponse> {
  const { store, agents } = deps;
  const { view: run, proofSources } = await agents.readChatServer(listingId, runId);
  const out: RunResponse = {
    status: run.status,
    helpers: run.helpers,
    costUsd: run.costUsd,
    calls: run.calls ?? [],
    receipts: run.receipts ?? [],
    ...(run.answer ? { answer: run.answer } : {}),
    ...(run.errorKind ? { errorKind: run.errorKind } : {}),
  };
  // What Studio saw of the agents in this run goes to the ledger, whether or not it ended well: a hire that failed counts too.
  if (run.status !== 'running') recordSeen(store, userId, listingId, runId, out.calls, out.receipts);
  if (run.status !== 'success' || !run.answer) return out;

  // The "Remember:" line is never part of the answer. It becomes a proposal, and only if the person's mandate still allows it.
  const { text: answer, proposal } = stripRemember(run.answer);
  out.answer = answer;
  const mandate = store.mandates.get(userId, listingId);
  if (proposal && (!mandate || mandate.state === 'active')) {
    const { fact } = store.memory.proposeOnce(userId, { page: proposal.page, text: proposal.text, source: `assistant:${listingId}` });
    // Already saved: nothing to ask.
    if (fact.state === 'proposed') out.proposal = { id: fact.id, page: fact.page, text: fact.text };
  }

  // After the run: check the passport of each agent it hired, in parallel (kept for 10 minutes). This reports what was found;
  // it cannot undo a payment. Refusing before paying is a later step.
  const hired = [...new Set(out.calls.filter((c) => c.kind === 'hire' && c.state === 'done' && c.agentId).map((c) => c.agentId as string))].slice(0, 5);
  if (deps.checkPassport && hired.length) {
    const checked = await Promise.all(hired.map(async (id) => [id, (await deps.checkPassport?.(id).catch(() => null))?.status === 'verified'] as const));
    out.passports = Object.fromEntries(checked);
  }

  const held = heldReason(out.receipts);
  const purpose = store.assistants.getFor(userId, listingId);
  const reason: InboxReason | null = held ?? (purpose?.asksBefore ? 'asks_before' : null);
  if (reason) {
    const assistant = await agents.load(listingId);
    const { item, created } = store.inbox.insertOnce(userId, {
      assistantId: listingId,
      assistantName: assistant.name,
      runId,
      kind: held ? 'held' : 'review',
      title: titleFromQuestion(run.question),
      reason,
      draft: answer,
      receipts: out.receipts,
      ...(proofSources.length ? { proofSources } : {}),
    });
    out.inboxItemId = item.id;
    if (created) store.activity.add(userId, 'review_created', listingId, { kind: item.kind, reason });
  }
  // Counted once per run, for runs this person started through Studio.
  if (store.runRequests.markFinished(userId, runId)) {
    store.runRequests.setCost(userId, runId, toMicros(run.costUsd));
    store.activity.add(userId, 'run_completed', listingId, { costUsd: run.costUsd, receipts: out.receipts.length, held: held !== null });
    // Studio's own record of who was hired, for Explore ("hired N times") and the profile's helper list.
    for (const c of out.calls) if (c.kind === 'hire' && c.state === 'done' && c.agentId) store.activity.add(userId, 'assistant_hired', listingId, { hiredId: c.agentId, paidUsd: c.paidUsd ?? '0', ...(c.name ? { hiredName: plainName(c.name).slice(0, 60) } : {}) });
    if (!store.activity.has(userId, 'first_run')) store.activity.add(userId, 'first_run', listingId);
  }
  return out;
}

export type { InboxItem };
