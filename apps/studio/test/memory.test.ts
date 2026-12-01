// C12 and C22: what reaches a question from the notebook, the "Remember:" line that never shows, and taking the notebook with you.
import { describe, expect, it } from 'vitest';
import { MAX_NOTES_PER_QUESTION, exportNotebook, noteLines, pickNotes, stripRemember } from '../lib/memory';
import type { Mandate } from '../lib/store/mandates';
import type { MemoryFact } from '../lib/store/memory';

const f = (over: Partial<MemoryFact> = {}): MemoryFact => ({ id: 'n', userId: 'u', page: 'rules', text: 'a note', source: 'you', state: 'saved', demo: false, createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z', ...over });
const mandate = (over: Partial<Pick<Mandate, 'state' | 'pages'>> = {}): Pick<Mandate, 'state' | 'pages'> => ({ state: 'active', pages: ['rules', 'suppliers'], ...over });

describe('pickNotes (C12)', () => {
  it('a forgotten note, or a proposal nobody agreed to, never reaches a question', () => {
    const notes = pickNotes([f({ id: 'a' }), f({ id: 'b', state: 'forgotten' }), f({ id: 'c', state: 'proposed' })], mandate());
    expect(notes.map((n) => n.id)).toEqual(['a']);
  });
  it('notes go only to an assistant whose mandate allows their page, and to nobody once it is paused or revoked', () => {
    const facts = [f({ id: 'r', page: 'rules' }), f({ id: 'a', page: 'about' }), f({ id: 's', page: 'suppliers' })];
    expect(pickNotes(facts, mandate()).map((n) => n.id)).toEqual(['r', 's']);
    expect(pickNotes(facts, mandate({ state: 'paused' }))).toEqual([]);
    expect(pickNotes(facts, mandate({ state: 'revoked' }))).toEqual([]);
    expect(pickNotes(facts, null)).toEqual([]);
  });
  it('is short: a few notes, and not too many words', () => {
    const many = Array.from({ length: 20 }, (_, i) => f({ id: `n${i}`, text: `note ${i}` }));
    expect(pickNotes(many, mandate())).toHaveLength(MAX_NOTES_PER_QUESTION);
    expect(pickNotes([f({ text: 'x'.repeat(1300) })], mandate())).toEqual([]);
    expect(noteLines(pickNotes([f({ text: 'hello' })], mandate()))).toEqual(['- hello']);
  });
});

describe('stripRemember (C12)', () => {
  it('takes the line out of the answer, so it never shows, and proposes it', () => {
    const r = stripRemember('Verdict: Clear.\n\nRemember (suppliers): Acme Metals pays from 0xabc.');
    expect(r.text).toBe('Verdict: Clear.');
    expect(r.proposal).toEqual({ page: 'suppliers', text: 'Acme Metals pays from 0xabc.' });
    expect(r.text).not.toMatch(/remember/i);
  });
  it('an answer with no such line is left as it is, and an unknown page falls back to decisions', () => {
    expect(stripRemember('All fine.')).toEqual({ text: 'All fine.', proposal: null });
    expect(stripRemember('Fine.\nRemember: Approved on 12 Nov.').proposal).toEqual({ page: 'decisions', text: 'Approved on 12 Nov.' });
  });
});

describe('exportNotebook (C22)', () => {
  it('holds the kept notes, oldest first, and says who wrote each', () => {
    const out = exportNotebook([f({ id: 'b', text: 'second', createdAt: '2026-12-02T09:00:00.000Z', source: 'assistant:l1' }), f({ id: 'a', text: 'first' })], new Date('2026-12-03T00:00:00.000Z'));
    expect(out).toEqual({
      format: 'zynd-notebook',
      version: 1,
      exportedAt: '2026-12-03T00:00:00.000Z',
      notes: [
        { page: 'rules', text: 'first', savedAt: '2026-12-01T09:00:00.000Z', by: 'you' },
        { page: 'rules', text: 'second', savedAt: '2026-12-01T09:00:00.000Z', by: 'an assistant' },
      ],
    });
  });
  it('leaves out what is not the person\'s to take: proposals, forgotten notes and staged demo notes; and is empty for no notes', () => {
    expect(exportNotebook([f({ state: 'proposed' }), f({ state: 'forgotten' }), f({ demo: true })]).notes).toEqual([]);
    expect(exportNotebook([]).notes).toEqual([]);
  });
  it('does not carry who it belongs to or any id', () => {
    expect(JSON.stringify(exportNotebook([f({ id: 'secret-id', userId: 'secret-user' })]))).not.toMatch(/secret/);
  });
});
