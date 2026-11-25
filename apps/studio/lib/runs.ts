// Starting and reading an assistant's run, with the safety and the review that surround it (docs/studio/DESIGN.md
// §8.3, §9). Takes the store and the agent service as dependencies, so it is tested against fakes.
//
//  - A message is started once: the client's Idempotency-Key is claimed in the store before anything is charged, so a
//    retry, a double click or a reload returns the same run. Reading a run never starts one (polling never pays).
//  - When a run is first seen finished, it may add one item to the owner's inbox: Held when a receipt is stale or
//    unverified, otherwise Needs you when the assistant asks before acting. One per run, however often it is read.
import type { InboxItem, InboxReason, SourceReceipt, StartRunResponse } from './contracts';
import { AgentError, type AgentService, type ChatTurnIn } from './agents/service';
import type { RunView } from './n8n/runs';
import type { NetCall } from './network';
import type { Store } from './store';

export interface RunsDeps {
  store: Store;
  agents: Pick<AgentService, 'startChat' | 'readChat' | 'load'>;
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
    const { executionId } = await agents.startChat(listingId, message, history);
    store.runRequests.complete(userId, key, executionId);
    return { runId: executionId, reused: false };
  } catch (err) {
    // Nothing was started, so nothing was charged: the same key may be tried again.
    store.runRequests.abandon(userId, key);
    throw err;
  }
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
  const run = await agents.readChat(listingId, runId);
  const out: RunResponse = {
    status: run.status,
    helpers: run.helpers,
    costUsd: run.costUsd,
    calls: run.calls ?? [],
    receipts: run.receipts ?? [],
    ...(run.answer ? { answer: run.answer } : {}),
    ...(run.errorKind ? { errorKind: run.errorKind } : {}),
  };
  if (run.status !== 'success' || !run.answer) return out;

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
      draft: run.answer,
      receipts: out.receipts,
    });
    out.inboxItemId = item.id;
    if (created) store.activity.add(userId, 'review_created', listingId, { kind: item.kind, reason });
  }
  // Counted once per run, for runs this person started through Studio.
  if (store.runRequests.markFinished(userId, runId)) {
    store.activity.add(userId, 'run_completed', listingId, { costUsd: run.costUsd, receipts: out.receipts.length, held: held !== null });
    if (!store.activity.has(userId, 'first_run')) store.activity.add(userId, 'first_run', listingId);
  }
  return out;
}

export type { InboxItem };
