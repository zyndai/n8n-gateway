// Two small things kept in the browser so a message is sent exactly once, even across a reload (DESIGN §9):
//  - the ASK Home hands to the chat page (assistant, message, key), until the run has an id;
//  - the RUN in flight for an assistant (its id and key), until its answer is in the thread.
// sessionStorage can be blocked or full: every read and write is guarded, and the page works without it.
import type { PendingAsk } from './contracts';

const ASK_KEY = 'studio.pending-ask';
const runKey = (assistantId: string) => `studio.run.${assistantId}`;

export interface ActiveRun {
  key: string;
  /** The chat it belongs to (the first chat when unset), so another chat never picks it up. */
  chatId?: string;
  /** Unset until the server has started the run. */
  runId?: string;
  /** The question, so a reload can show it again if the thread did not get to save it. */
  text: string;
  startedAt: string;
}

type StoreLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const store = (s?: StoreLike): StoreLike | null => {
  if (s) return s;
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
};

function read<T>(s: StoreLike | null, key: string): T | null {
  try {
    const raw = s?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(s: StoreLike | null, key: string, value: unknown): void {
  try {
    s?.setItem(key, JSON.stringify(value));
  } catch {
    /* blocked or full: the message is still sent, it just cannot be resumed after a reload */
  }
}

/** Home: remember the message to send on the chat page. */
export function savePendingAsk(ask: Omit<PendingAsk, 'createdAt'>, s?: StoreLike, now: () => Date = () => new Date()): PendingAsk {
  const full: PendingAsk = { ...ask, createdAt: now().toISOString() };
  write(store(s), ASK_KEY, full);
  return full;
}

/** The chat page: the message Home handed over for this assistant, if any (and not older than five minutes). */
export function readPendingAsk(assistantId: string, s?: StoreLike, now: () => Date = () => new Date()): PendingAsk | null {
  const ask = read<PendingAsk>(store(s), ASK_KEY);
  if (!ask || ask.assistantId !== assistantId || typeof ask.message !== 'string' || typeof ask.key !== 'string') return null;
  if (now().getTime() - Date.parse(ask.createdAt) > 5 * 60_000) return null;
  return ask;
}

/** The message waiting to be sent, whichever assistant it is for (the loader shows it while the chat page opens). */
export function peekPendingAsk(s?: StoreLike, now: () => Date = () => new Date()): PendingAsk | null {
  const ask = read<PendingAsk>(store(s), ASK_KEY);
  if (!ask || typeof ask.message !== 'string' || now().getTime() - Date.parse(ask.createdAt) > 5 * 60_000) return null;
  return ask;
}

export function clearPendingAsk(s?: StoreLike): void {
  try {
    store(s)?.removeItem(ASK_KEY);
  } catch {
    /* nothing to clear */
  }
}

export function saveActiveRun(assistantId: string, run: ActiveRun, s?: StoreLike): void {
  write(store(s), runKey(assistantId), run);
}

export function readActiveRun(assistantId: string, s?: StoreLike, now: () => Date = () => new Date()): ActiveRun | null {
  const run = read<ActiveRun>(store(s), runKey(assistantId));
  if (!run || typeof run.key !== 'string' || typeof run.text !== 'string') return null;
  // A run older than ten minutes is over, whatever happened to it.
  if (now().getTime() - Date.parse(run.startedAt) > 10 * 60_000) return null;
  return run;
}

export function clearActiveRun(assistantId: string, s?: StoreLike): void {
  try {
    store(s)?.removeItem(runKey(assistantId));
  } catch {
    /* nothing to clear */
  }
}
