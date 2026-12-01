// The notebook in a run (C12): which notes go to an assistant with a question, how they are written into the request, and the
// "Remember:" line an assistant may end an answer with. Nothing is saved because an assistant said so: a proposal is only a
// proposal until the person clicks.
import type { Mandate, NotebookPage } from './store/mandates';
import { NOTEBOOK_PAGES } from './store/mandates';
import type { Store } from './store';
import type { MemoryFact } from './store/memory';

export const MAX_NOTES_PER_QUESTION = 8;
export const MAX_NOTES_CHARS = 1_200;

export interface RecalledNote {
  id: string;
  page: NotebookPage;
  text: string;
  demo: boolean;
}

/**
 * The notes an assistant may see: saved only (never proposed or forgotten), on a page its mandate allows, newest first, and
 * short. A revoked or paused mandate lets through nothing.
 */
export function pickNotes(facts: readonly MemoryFact[], mandate: Pick<Mandate, 'state' | 'pages'> | null): RecalledNote[] {
  if (!mandate || mandate.state !== 'active') return [];
  const out: RecalledNote[] = [];
  let chars = 0;
  for (const f of facts) {
    if (f.state !== 'saved' || !mandate.pages.includes(f.page)) continue;
    if (out.length >= MAX_NOTES_PER_QUESTION || chars + f.text.length > MAX_NOTES_CHARS) break;
    chars += f.text.length;
    out.push({ id: f.id, page: f.page, text: f.text, demo: f.demo });
  }
  return out;
}

/** The notes as lines for the request. */
export const noteLines = (notes: readonly RecalledNote[]): string[] => notes.map((n) => `- ${n.text}`);

/** Matches an assistant's closing line: "Remember: …" or "Remember (suppliers): …". */
const REMEMBER = /^[ \t>*_-]*remember(?:\s*\(\s*([a-z]+)\s*\))?\s*:\s*(.+?)\s*$/im;

export interface RememberLine {
  /** The answer with the line taken out. */
  text: string;
  /** What the assistant proposes to remember, one sentence, or null. */
  proposal: { page: NotebookPage; text: string } | null;
}

/** Takes the "Remember:" line out of an answer, so it never shows in it. */
export function stripRemember(answer: string): RememberLine {
  const m = REMEMBER.exec(answer);
  if (!m) return { text: answer, proposal: null };
  const page = (NOTEBOOK_PAGES as readonly string[]).includes((m[1] ?? '').toLowerCase()) ? ((m[1] as string).toLowerCase() as NotebookPage) : 'decisions';
  const text = answer.replace(m[0], '').replace(/\n{3,}/g, '\n\n').trim();
  return { text, proposal: { page, text: m[2] as string } };
}

// ---- The three things a person does to their notebook, each leaving one line in the timeline (C23) -------------------------

type Notes = Pick<Store, 'memory' | 'activity'>;

/** Adds a note the person wrote. */
export function addNote(store: Notes, userId: string, page: NotebookPage, text: string): MemoryFact {
  const note = store.memory.add(userId, { page, text, source: 'you', state: 'saved' });
  store.activity.add(userId, 'memory_saved', null, { page: note.page, by: 'you' });
  return note;
}

/** Saves a proposal the person said yes to. Counted once: only the call that turned a proposal into a note leaves a line. */
export function saveNote(store: Notes, userId: string, id: string): MemoryFact | null {
  const before = store.memory.get(userId, id);
  const note = store.memory.save(userId, id);
  if (before?.state === 'proposed' && note?.state === 'saved') store.activity.add(userId, 'memory_saved', null, { page: note.page, by: 'assistant' });
  return note;
}

/** Forgets a note, or turns a proposal down. Only a note that was really kept is a note forgotten: a proposal declined leaves no line. */
export function forgetNote(store: Notes, userId: string, id: string): MemoryFact | null {
  const before = store.memory.get(userId, id);
  const note = store.memory.forget(userId, id);
  if (before?.state === 'saved' && note?.state === 'forgotten') store.activity.add(userId, 'memory_forgotten', null, { page: note.page });
  return note;
}

// ---- Taking the notebook with you (C22) ---------------------------------------------------------------------------------------

export const NOTEBOOK_FORMAT = 'zynd-notebook';

/** What leaves Studio: the notes the person kept, and nothing else. */
export interface NotebookExport {
  format: typeof NOTEBOOK_FORMAT;
  version: 1;
  exportedAt: string;
  notes: { page: NotebookPage; text: string; savedAt: string; by: 'you' | 'an assistant' }[];
}

/**
 * The person's kept notes as a file they can take anywhere: this is also the one shape a later move of the notebook onto the
 * person's own Zynd identity would read (C22). Proposals nobody agreed to, forgotten notes and staged demo notes are not
 * theirs to take, so they are left out. Oldest first, so reading it top to bottom is reading the notebook as it grew.
 */
export function exportNotebook(facts: readonly MemoryFact[], now: Date = new Date()): NotebookExport {
  const kept = facts.filter((f) => f.state === 'saved' && !f.demo).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return {
    format: NOTEBOOK_FORMAT,
    version: 1,
    exportedAt: now.toISOString(),
    notes: kept.map((f) => ({ page: f.page, text: f.text, savedAt: f.updatedAt, by: f.source === 'you' ? 'you' : 'an assistant' })),
  };
}
