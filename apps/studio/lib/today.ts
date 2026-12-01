// What Home's "Today" strip says (C23). Pure: the route reads the pieces and this puts them together, so the rules (what counts as
// the one note, what is shown when money could not be read) are tested without a server.
import type { TodayView } from './contracts';
import type { MemoryFact } from './store/memory';

const NOTE_SHOWN = 140;

/** The newest note the person has kept, cut short, or null. A forgotten note and a proposal nobody agreed to are never shown. */
export function noteOfToday(facts: readonly MemoryFact[]): TodayView['note'] {
  const newest = facts.filter((f) => f.state === 'saved').sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
  if (!newest) return null;
  const text = newest.text.length > NOTE_SHOWN ? `${newest.text.slice(0, NOTE_SHOWN - 1).trimEnd()}…` : newest.text;
  return { text, page: newest.page, demo: newest.demo };
}

export function buildToday(input: { inUsd: string | null; outUsd: string | null; working: number; waiting: number; notes: readonly MemoryFact[] }): TodayView {
  return { inUsd: input.inUsd, outUsd: input.outUsd, working: Math.max(0, Math.trunc(input.working)), waiting: Math.max(0, Math.trunc(input.waiting)), note: noteOfToday(input.notes) };
}
