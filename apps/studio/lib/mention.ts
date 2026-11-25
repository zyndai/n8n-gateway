// The @ picker's logic, kept pure so it is easy to test (P1; used by ChatComposer on Home and on the chat page).
import type { MentionOption, Readiness } from './contracts';

export interface MentionSource {
  id: string;
  name: string;
  readiness: Readiness;
  /** Plain reason it cannot be picked (paused / unfinished). */
  reason?: string;
}

/** Characters that may follow `@` while the person is still typing a name. */
const QUERY_CHAR = /[\p{L}\p{N}_.\-' ]/u;

/**
 * The @-query the caret is in, if any: `@` at the start or after whitespace, then up to 40 characters of a name
 * (spaces allowed, since names have them), ending at the caret. `null` when the caret is not in one.
 */
export function mentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const end = Math.max(0, Math.min(caret, text.length));
  for (let i = end - 1; i >= 0 && end - i <= 41; i--) {
    const ch = text[i] ?? '';
    if (ch === '@') {
      if (i > 0 && !/\s/.test(text[i - 1] ?? '')) return null;
      const query = text.slice(i + 1, end);
      if (query.startsWith(' ') || query.includes('  ')) return null;
      return { start: i, query };
    }
    if (ch === '\n' || !QUERY_CHAR.test(ch)) return null;
  }
  return null;
}

/** Removes the `@query` the caret was in, so picking an assistant leaves only the message. */
export function removeMention(text: string, start: number, caret: number): { text: string; caret: number } {
  const before = text.slice(0, start).replace(/[ \t]+$/, start > 0 ? ' ' : '');
  const after = text.slice(caret).replace(/^[ \t]+/, '');
  const joined = before.length > 0 && after.length > 0 && !before.endsWith(' ') ? `${before} ${after}` : `${before}${after}`;
  return { text: joined, caret: before.length };
}

/** Builds the picker's rows. Duplicate names get a short id so they can be told apart. Ready ones come first. */
export function mentionOptions(list: MentionSource[]): MentionOption[] {
  const counts = new Map<string, number>();
  for (const a of list) counts.set(a.name.trim().toLowerCase(), (counts.get(a.name.trim().toLowerCase()) ?? 0) + 1);
  const rank: Record<Readiness, number> = { ready: 0, paused: 1, unfinished: 2 };
  return list
    .map((a) => ({
      id: a.id,
      name: a.name.trim(),
      shortId: (counts.get(a.name.trim().toLowerCase()) ?? 0) > 1 ? shortIdOf(a.id) : '',
      readiness: a.readiness,
      ...(a.reason ? { reason: a.reason } : {}),
    }))
    .sort((x, y) => rank[x.readiness] - rank[y.readiness] || x.name.localeCompare(y.name));
}

/** First four letters or digits of an id, e.g. "6b1f". */
export function shortIdOf(id: string): string {
  return id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toLowerCase();
}

/** Options whose name (or short id) contains every word of the query, case-insensitively. Order is kept. */
export function filterOptions(options: MentionOption[], query: string): MentionOption[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return options;
  return options.filter((o) => {
    const hay = `${o.name} ${o.shortId}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** What the chip reads: "@Flight Watch", or "@Flight Watch · 6b1f" when the name is shared. */
export function chipLabel(o: Pick<MentionOption, 'name' | 'shortId'>): string {
  return o.shortId ? `@${o.name} · ${o.shortId}` : `@${o.name}`;
}

/** The first option that can be picked, starting from `from` and moving by `step` (wraps). */
export function nextPickable(options: MentionOption[], from: number, step: 1 | -1): number {
  if (options.length === 0) return -1;
  for (let n = 1; n <= options.length; n++) {
    const i = (((from + step * n) % options.length) + options.length) % options.length;
    if (options[i]?.readiness === 'ready') return i;
  }
  return -1;
}
