// The browser's side of a run (docs/studio/DESIGN.md §9, §10): start a message once, then poll until it ends. Shared
// by Home (which hands a message over) and the chat page. Pure of React, with fetch and the clock injected, so it is
// tested without a browser.
import { apiMessage, copy } from './copy';
import type { SourceReceipt, StartRunResponse } from './contracts';
import type { NetCall } from './network';

export interface RunReply {
  status: 'running' | 'success' | 'error' | 'canceled';
  answer?: string;
  helpers?: { name: string; costUsd: string; ok: boolean }[];
  costUsd?: string;
  errorKind?: string;
  error?: string;
  calls?: NetCall[];
  receipts?: SourceReceipt[];
  inboxItemId?: string;
  /** Hired agents whose passport was checked: true when it verified (C14). */
  passports?: Record<string, boolean>;
  /** The assistant suggested remembering something: it asks first. */
  proposal?: { id: string; page: string; text: string };
}

export type RunOutcome =
  | { kind: 'answer'; reply: RunReply & { answer: string }; runId: string }
  | { kind: 'error'; message: string; runId?: string }
  /** The browser stopped waiting (the page closed): nothing is wrong, and the run can be picked up again by its id. */
  | { kind: 'stopped'; runId?: string };

export interface RunClientOptions {
  agentId: string;
  /** One key per message: a retry, a double click or a reload with the same key never starts a second run. */
  key: string;
  history?: { role: 'user' | 'agent'; text: string }[];
  /** The run id of a run that already started (a reload): polling picks it up and nothing is started. */
  resume?: string;
  fetchImpl?: typeof fetch;
  wait?: (ms: number) => Promise<void>;
  now?: () => number;
  pollMs?: number;
  giveUpMs?: number;
  isActive?: () => boolean;
  /** Called once the run has an id (so a reload can resume it), with whether the key had been used before. */
  onStarted?: (run: StartRunResponse) => void;
  /** Called with the steps of the run so far (the picture of the network). */
  onCalls?: (calls: NetCall[]) => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** A new key for one message. */
export function newKey(): string {
  return globalThis.crypto.randomUUID();
}

/** Starts (or resumes) one message and follows it to its end. Never throws: every failure is a plain message. */
export async function runMessage(text: string, o: RunClientOptions): Promise<RunOutcome> {
  const f = o.fetchImpl ?? fetch;
  const wait = o.wait ?? sleep;
  const now = o.now ?? Date.now;
  const active = o.isActive ?? (() => true);
  const base = `/api/agents/${encodeURIComponent(o.agentId)}/runs`;
  let runId = o.resume;
  try {
    if (!runId) {
      const res = await f(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': o.key },
        body: JSON.stringify({ message: text, history: (o.history ?? []).slice(-6) }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<StartRunResponse> & { error?: string };
      if (!res.ok || !body.runId) return { kind: 'error', message: apiMessage(body.error) };
      runId = body.runId;
      o.onStarted?.({ runId, reused: body.reused === true, ...(body.recalled?.length ? { recalled: body.recalled } : {}) });
    }
    const until = now() + (o.giveUpMs ?? 300_000);
    while (now() < until) {
      if (!active()) return { kind: 'stopped', runId };
      await wait(o.pollMs ?? 1000);
      if (!active()) return { kind: 'stopped', runId };
      const res = await f(`${base}/${encodeURIComponent(runId)}`, { cache: 'no-store' });
      const run = (await res.json().catch(() => ({}))) as RunReply;
      if (!res.ok) return { kind: 'error', message: apiMessage(run.error), runId };
      if (run.calls?.length) o.onCalls?.(run.calls);
      if (run.status === 'running') continue;
      if (run.status === 'success' && run.answer) return { kind: 'answer', reply: run as RunReply & { answer: string }, runId };
      return { kind: 'error', message: apiMessage(undefined, run.errorKind), runId };
    }
    return { kind: 'error', message: apiMessage(undefined, 'timeout'), runId };
  } catch (err) {
    return { kind: 'error', message: err instanceof TypeError ? copy.errors.network : copy.errors.generic, ...(runId ? { runId } : {}) };
  }
}
