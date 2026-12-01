// The story of a run (C3): the same events the network picture gets, turned into plain lines. Every line maps to one real
// event (a search, a hire, a helper, a source or a web read, each calling, done or failed). Nothing is invented: a price
// or a name appears only if the event carried it. Pure, so it is tested with recorded events.
import { copy } from './copy';
import { formatUsd } from './format';
import { toMicros, type CallKind, type CallState, type NetCall, type Refusal, type SavedCall } from './network';

export interface StoryLine {
  /** The event's id (live) or its position (saved): stable while the run goes on. */
  id: string;
  kind: CallKind;
  state: CallState;
  /** The line, in plain words. */
  text: string;
  /** Who it was about, when it was a hire or a helper: the picture on the passport thumbnail is drawn from `seed`. */
  who?: { name: string; seed: string };
  /** What was paid for this step, "$0.25", only when something was. */
  paid?: string;
  /** The passport check of a hired assistant (C14), when it has been read. */
  passport?: 'checked' | 'unchecked';
  /** The hire was refused before anything was sent or paid (C20). */
  refused?: Refusal;
}

/** "counterparty_check" -> "counterparty check": tool names are written for machines. A name with spaces or capitals is left alone. */
export function plainName(raw: string | undefined, fallback = 'an assistant'): string {
  const text = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;
  return /^[a-z0-9]+([_-][a-z0-9]+)+$/i.test(text) ? text.replace(/[_-]+/g, ' ') : text;
}

const amount = (paidUsd: string | undefined): string | undefined => (toMicros(paidUsd) > 0 ? formatUsd(paidUsd) : undefined);

function lineFor(c: { kind: CallKind; state: CallState; name?: string; tool: string; agentId?: string; paidUsd?: string; query?: string; found?: { name: string }[]; refused?: Refusal }, id: string): StoryLine {
  const s = copy.story;
  const name = plainName(c.name ?? c.tool);
  const base = { id, kind: c.kind, state: c.state };

  if (c.kind === 'search') {
    if (c.state === 'calling') return { ...base, text: c.query ? s.searching(c.query) : s.searchingPlain };
    if (c.state === 'failed') return { ...base, text: s.foundNone };
    const found = c.found ?? [];
    if (found.length === 0) return { ...base, text: s.foundNone };
    return { ...base, text: s.found(String(found.length), found.slice(0, 3).map((f) => plainName(f.name)).join(', ')) };
  }

  const who = c.kind === 'hire' || c.kind === 'helper' ? { name, seed: c.agentId ?? c.tool } : undefined;
  const paid = c.state === 'done' ? amount(c.paidUsd) : undefined;
  const common = { ...base, ...(who ? { who } : {}), ...(paid ? { paid } : {}) };
  if (c.kind === 'web') return { ...common, text: c.state === 'calling' ? s.web : c.state === 'done' ? s.webDone : s.noAnswer('The web') };
  if (c.kind === 'source') return { ...common, text: c.state === 'calling' ? s.checking(name) : c.state === 'done' ? s.checked(name) : s.noAnswer(name) };
  // A hire the network refused before paying: said first, because it is the one line that shows nothing was spent.
  if (c.state === 'failed' && c.refused) {
    const named = c.name && !/^hire an agent$/i.test(c.name) ? name : null;
    const describe = {
      passport: s.skipped,
      unchecked: s.skippedUnchecked,
      trust: s.skippedTrust,
      'trust-unavailable': s.skippedTrustUnavailable,
    };
    return { ...common, refused: c.refused, text: describe[c.refused](named) };
  }
  return { ...common, text: c.state === 'calling' ? s.asking(name) : c.state === 'done' ? s.answered(name) : s.noAnswer(name) };
}

/** The lines of a run that is going on or has just finished, from its events, in the order they started. */
export function storyLines(calls: readonly NetCall[]): StoryLine[] {
  return calls.map((c) => lineFor(c, c.id));
}

/** The lines of an earlier answer, rebuilt after a reload from what the chat kept. Searches are not kept, so they have no line. */
export function savedStoryLines(saved: readonly SavedCall[]): StoryLine[] {
  return saved.map((c, i) => lineFor({ ...c, state: c.ok ? 'done' : 'failed' }, `saved:${i}:${c.tool}`));
}

/** Adds what a passport check found to the hire it is about (C14). */
export function withPassports(lines: readonly StoryLine[], checked: Readonly<Record<string, boolean | undefined>>): StoryLine[] {
  return lines.map((l) => {
    const seed = l.who?.seed;
    const known = seed !== undefined ? checked[seed] : undefined;
    return known === undefined ? l : { ...l, passport: known ? 'checked' : 'unchecked' };
  });
}
