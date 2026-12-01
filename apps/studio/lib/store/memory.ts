import { randomUUID } from 'node:crypto';
import { NOTEBOOK_PAGES, type NotebookPage } from './mandates';
import type { Db } from './db';

export type FactState = 'proposed' | 'saved' | 'forgotten';

export interface MemoryFact {
  id: string;
  userId: string;
  page: NotebookPage;
  text: string;
  /** "you", or "assistant:<assistant id>" for a note an assistant proposed. */
  source: string;
  state: FactState;
  /** A staged note for the demo (always shown with the Demo data badge). */
  demo: boolean;
  createdAt: string;
  updatedAt: string;
}

export const NOTE_MAX = 300;

type Raw = Record<string, string | number>;
const toFact = (r: Raw): MemoryFact => ({
  id: r.id as string,
  userId: r.user_id as string,
  page: r.page as NotebookPage,
  text: r.text as string,
  source: r.source as string,
  state: r.state as FactState,
  demo: Number(r.demo) === 1,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

/** What a person has asked their assistants to remember. Nothing is saved without the person saying so. */
export class Memory {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  add(userId: string, input: { page: NotebookPage; text: string; source: string; state: FactState; demo?: boolean }): MemoryFact {
    if (!(NOTEBOOK_PAGES as readonly string[]).includes(input.page)) throw new Error('Unknown notebook page');
    const text = input.text.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
    if (!text) throw new Error('A note needs words');
    const id = randomUUID();
    const t = this.now();
    this.db.prepare('INSERT INTO memory_fact (id, user_id, page, text, source, state, demo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, userId, input.page, text, input.source, input.state, input.demo ? 1 : 0, t, t);
    return this.get(userId, id) as MemoryFact;
  }

  /** An assistant's proposal. The same words proposed again while one is waiting (or already saved) change nothing. */
  proposeOnce(userId: string, input: { page: NotebookPage; text: string; source: string }): { fact: MemoryFact; created: boolean } {
    const text = input.text.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
    const had = this.db.prepare("SELECT * FROM memory_fact WHERE user_id = ? AND page = ? AND text = ? AND state IN ('proposed','saved') LIMIT 1").get(userId, input.page, text) as Raw | undefined;
    if (had) return { fact: toFact(had), created: false };
    return { fact: this.add(userId, { ...input, state: 'proposed' }), created: true };
  }

  get(userId: string, id: string): MemoryFact | null {
    const r = this.db.prepare('SELECT * FROM memory_fact WHERE user_id = ? AND id = ?').get(userId, id) as Raw | undefined;
    return r ? toFact(r) : null;
  }

  /** The person's notes that are not forgotten, newest first. */
  list(userId: string, states: readonly FactState[] = ['saved', 'proposed']): MemoryFact[] {
    const marks = states.map(() => '?').join(',');
    const rows = this.db.prepare(`SELECT * FROM memory_fact WHERE user_id = ? AND state IN (${marks}) ORDER BY created_at DESC, rowid DESC`).all(userId, ...states) as Raw[];
    return rows.map(toFact);
  }

  /** Only the person's own proposed note can be saved, and only once. */
  save(userId: string, id: string): MemoryFact | null {
    this.db.prepare("UPDATE memory_fact SET state = 'saved', updated_at = ? WHERE user_id = ? AND id = ? AND state = 'proposed'").run(this.now(), userId, id);
    return this.get(userId, id);
  }

  forget(userId: string, id: string): MemoryFact | null {
    this.db.prepare("UPDATE memory_fact SET state = 'forgotten', updated_at = ? WHERE user_id = ? AND id = ? AND state <> 'forgotten'").run(this.now(), userId, id);
    return this.get(userId, id);
  }

  /** Removes the staged notes of these people (the demo reset). Real notes are never touched. */
  removeDemo(userIds: readonly string[]): number {
    let n = 0;
    for (const id of userIds) n += Number(this.db.prepare('DELETE FROM memory_fact WHERE user_id = ? AND demo = 1').run(id).changes);
    return n;
  }
}
