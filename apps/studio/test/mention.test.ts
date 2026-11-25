import { describe, expect, it } from 'vitest';
import { chipLabel, filterOptions, mentionOptions, mentionQuery, nextPickable, removeMention, shortIdOf } from '@/lib/mention';

describe('mentionQuery', () => {
  it('finds an @ at the start or after a space', () => {
    expect(mentionQuery('@fli', 4)).toEqual({ start: 0, query: 'fli' });
    expect(mentionQuery('ask @Flight W', 13)).toEqual({ start: 4, query: 'Flight W' });
    expect(mentionQuery('@', 1)).toEqual({ start: 0, query: '' });
  });
  it('ignores an @ inside a word (an email) or on an earlier line', () => {
    expect(mentionQuery('maya@example', 12)).toBeNull();
    expect(mentionQuery('@fl\nhello', 9)).toBeNull();
  });
  it('is null when the caret is not in a mention', () => {
    expect(mentionQuery('hello there', 5)).toBeNull();
    expect(mentionQuery('@ x', 3)).toBeNull();
  });
});

describe('removeMention', () => {
  it('drops the @query and keeps the rest', () => {
    expect(removeMention('@fli is BA117 late?', 0, 4)).toEqual({ text: 'is BA117 late?', caret: 0 });
    expect(removeMention('is BA117 late? @fli', 15, 19)).toEqual({ text: 'is BA117 late? ', caret: 15 });
  });
});

describe('mentionOptions', () => {
  const list = [
    { id: '6b1f2c7e-0000', name: 'Flight Watch', readiness: 'ready' as const },
    { id: '9a8b7c6d-0000', name: 'Flight Watch', readiness: 'ready' as const },
    { id: 'aaaa0000', name: 'Supplier check', readiness: 'paused' as const, reason: 'Paused by you' },
    { id: 'bbbb0000', name: 'Notes', readiness: 'unfinished' as const, reason: 'Not finished' },
  ];
  it('tells duplicate names apart with a short id, ready ones first', () => {
    const opts = mentionOptions(list);
    expect(opts.map((o) => [o.name, o.shortId, o.readiness])).toEqual([
      ['Flight Watch', '6b1f', 'ready'],
      ['Flight Watch', '9a8b', 'ready'],
      ['Supplier check', '', 'paused'],
      ['Notes', '', 'unfinished'],
    ]);
    expect(opts[2]?.reason).toBe('Paused by you');
  });
  it('filters by every word, and labels the chip', () => {
    const opts = mentionOptions(list);
    expect(filterOptions(opts, 'flight 9a').map((o) => o.id)).toEqual(['9a8b7c6d-0000']);
    expect(filterOptions(opts, '')).toHaveLength(4);
    expect(chipLabel(opts[0]!)).toBe('@Flight Watch · 6b1f');
    expect(chipLabel(opts[2]!)).toBe('@Supplier check');
  });
  it('skips options that cannot be picked when moving', () => {
    const opts = mentionOptions(list);
    expect(nextPickable(opts, 1, 1)).toBe(0);
    expect(nextPickable(opts, 0, -1)).toBe(1);
    expect(nextPickable(opts.slice(2), 0, 1)).toBe(-1);
  });
  it('short ids are letters and digits only', () => expect(shortIdOf('zns:6B1F-2c')).toBe('zns6'));
});
