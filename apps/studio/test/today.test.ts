// C23: Home's "Today" strip: money (never zero when it could not be read), answers at work, drafts waiting, and one note.
import { afterEach, describe, expect, it } from 'vitest';
import { buildToday, noteOfToday } from '../lib/today';
import { addNote, forgetNote, saveNote } from '../lib/memory';
import { createStore, type Store } from '../lib/store';
import type { MemoryFact } from '../lib/store/memory';

let open: Store | undefined;
afterEach(() => {
  open?.close();
  open = undefined;
});
const fresh = (now?: () => string) => (open = createStore(':memory:', { log: { info: () => {} }, ...(now ? { now } : {}) }));

const fact = (over: Partial<MemoryFact> = {}): MemoryFact => ({ id: 'n1', userId: 'u', page: 'rules', text: 'Never pay a new supplier on day one.', source: 'you', state: 'saved', demo: false, createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z', ...over });

describe('buildToday', () => {
  it('keeps money that could not be read as nothing known, not as zero', () => {
    const t = buildToday({ inUsd: null, outUsd: '0.000000', working: 0, waiting: 0, notes: [] });
    expect(t.inUsd).toBeNull();
    expect(t.outUsd).toBe('0.000000');
  });
  it('never shows a negative count', () => {
    expect(buildToday({ inUsd: '0', outUsd: '0', working: -2, waiting: 3.9, notes: [] })).toMatchObject({ working: 0, waiting: 3 });
  });
});

describe('noteOfToday', () => {
  it('is the newest note kept, never a forgotten one or a proposal nobody agreed to', () => {
    const note = noteOfToday([fact({ id: 'a', text: 'older', updatedAt: '2026-11-01T00:00:00.000Z' }), fact({ id: 'b', text: 'newest kept', updatedAt: '2026-12-01T00:00:00.000Z' }), fact({ id: 'c', text: 'forgotten', state: 'forgotten', updatedAt: '2026-12-02T00:00:00.000Z' }), fact({ id: 'd', text: 'proposed', state: 'proposed', updatedAt: '2026-12-03T00:00:00.000Z' })]);
    expect(note?.text).toBe('newest kept');
  });
  it('is null with nothing kept, carries the Demo data flag, and is cut short', () => {
    expect(noteOfToday([])).toBeNull();
    expect(noteOfToday([fact({ state: 'proposed' })])).toBeNull();
    expect(noteOfToday([fact({ demo: true })])?.demo).toBe(true);
    const long = noteOfToday([fact({ text: 'word '.repeat(80) })])?.text ?? '';
    expect(long.length).toBeLessThanOrEqual(140);
    expect(long.endsWith('…')).toBe(true);
  });
});

describe('answers at work', () => {
  const T0 = Date.parse('2026-12-01T12:00:00.000Z');
  const at = (minutesAgo: number) => new Date(T0 - minutesAgo * 60_000).toISOString();

  it('counts runs that started and were not yet seen finished, for this person only', () => {
    const s = fresh(() => at(1));
    s.runRequests.put('u', 'k1', 'l1', '201');
    s.runRequests.put('u', 'k2', 'l1', '202');
    s.runRequests.put('other', 'k3', 'l1', '203');
    s.runRequests.markFinished('u', '202');
    expect(s.runRequests.working('u', T0)).toBe(1);
    expect(s.runRequests.working('other', T0)).toBe(1);
    expect(s.runRequests.working('nobody', T0)).toBe(0);
  });
  it('does not count a run nobody has read for ten minutes, or a start that never began', () => {
    const s = fresh(() => at(11));
    s.runRequests.put('u', 'old', 'l1', '201');
    expect(s.runRequests.working('u', T0)).toBe(0);
    const t = fresh(() => at(1));
    t.runRequests.begin('u', 'pending', 'l1');
    expect(t.runRequests.working('u', T0)).toBe(0);
  });
  it('does not count the keys of "use it", which share the table with a network id as their listing', () => {
    const s = fresh(() => at(1));
    s.runRequests.put('u', 'use-abc12345', 'zns:aaaa1111222233334444555566667777', 'new-assistant-id');
    expect(s.runRequests.working('u', T0)).toBe(0);
  });
});

describe('what a person does to their notebook leaves one line each (C23)', () => {
  it('adding, saving a proposal and forgetting a note each leave a line, with the page and never the words', () => {
    const s = fresh();
    const a = addNote(s, 'u', 'suppliers', 'Acme pays from 0xabc');
    const p = s.memory.proposeOnce('u', { page: 'rules', text: 'Hold anything new', source: 'assistant:l1' }).fact;
    saveNote(s, 'u', p.id);
    forgetNote(s, 'u', a.id);
    const lines = s.activity.recent('u').map((e) => [e.type, e.props?.page]);
    expect(lines.reverse()).toEqual([['memory_saved', 'suppliers'], ['memory_saved', 'rules'], ['memory_forgotten', 'suppliers']]);
    expect(JSON.stringify(s.activity.recent('u'))).not.toMatch(/Acme|Hold anything/);
  });
  it('repeating a save or a forget leaves nothing more, and turning a proposal down leaves nothing at all', () => {
    const s = fresh();
    const p = s.memory.proposeOnce('u', { page: 'rules', text: 'Hold anything new', source: 'assistant:l1' }).fact;
    saveNote(s, 'u', p.id);
    saveNote(s, 'u', p.id);
    forgetNote(s, 'u', p.id);
    forgetNote(s, 'u', p.id);
    expect(s.activity.count('u', 'memory_saved')).toBe(1);
    expect(s.activity.count('u', 'memory_forgotten')).toBe(1);
    const q = s.memory.proposeOnce('u', { page: 'about', text: 'Not this', source: 'assistant:l1' }).fact;
    forgetNote(s, 'u', q.id);
    expect(s.activity.count('u', 'memory_forgotten')).toBe(1);
  });
  it('someone else\'s note is nobody\'s business', () => {
    const s = fresh();
    const n = addNote(s, 'u', 'about', 'Mine');
    expect(forgetNote(s, 'intruder', n.id)).toBeNull();
    expect(s.activity.count('intruder', 'memory_forgotten')).toBe(0);
  });
});
