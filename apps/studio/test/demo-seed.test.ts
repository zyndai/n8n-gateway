// C9: the seed writes only for two named accounts, labels everything, runs twice cleanly, and the reset removes only its own rows.
import { afterEach, describe, expect, it } from 'vitest';
import { SAM_NOTES, resetDemo, seedDemo, type DemoPair } from '../lib/demo-seed';
import { createStore, type Store } from '../lib/store';

let open: Store | undefined;
afterEach(() => {
  open?.close();
  open = undefined;
});
const ON = { STUDIO_DEMO_SEED: '1' };
const pair: DemoPair = { priyaUserId: 'priya', samUserId: 'sam' };
const fresh = () => (open = createStore(':memory:', { log: { info: () => {} } }));

describe('seedDemo', () => {
  it('refuses unless the demo seed is switched on', () => {
    expect(() => seedDemo(fresh(), pair, {})).toThrow(/STUDIO_DEMO_SEED/);
    expect(open!.memory.list('sam')).toEqual([]);
  });
  it('refuses a missing or identical pair', () => {
    const s = fresh();
    expect(() => seedDemo(s, { ...pair, samUserId: 'priya' }, ON)).toThrow();
    expect(() => seedDemo(s, { ...pair, samUserId: '' }, ON)).toThrow();
  });
  it('writes only staged rows, for the two accounts', () => {
    const s = fresh();
    s.memory.add('someone-else', { page: 'about', text: 'not part of the demo', source: 'you', state: 'saved' });
    expect(seedDemo(s, pair, ON)).toEqual({ notes: SAM_NOTES.length + 1 });
    expect(s.memory.list('sam').every((n) => n.demo)).toBe(true);
    expect(s.memory.list('sam').map((n) => n.text).sort()).toEqual(SAM_NOTES.map((n) => n.text).sort());
    expect(s.memory.list('someone-else')).toHaveLength(1);
    expect(s.memory.list('someone-else')[0]?.demo).toBe(false);
  });
  it('seeding twice leaves the same rows as seeding once', () => {
    const s = fresh();
    seedDemo(s, pair, ON);
    seedDemo(s, pair, ON);
    expect(s.memory.list('sam')).toHaveLength(SAM_NOTES.length);
    expect(s.memory.list('priya')).toHaveLength(1);
  });
  it('stages no trust: scores come from real checks and counts', () => {
    const s = fresh();
    seedDemo(s, pair, ON);
    expect(s.db.prepare("SELECT name FROM sqlite_master WHERE name = 'trust_record'").get()).toBeDefined();
    expect(s.db.prepare('SELECT COUNT(*) AS n FROM trust_record').get()).toEqual({ n: 0 });
    expect(s.db.prepare('SELECT COUNT(*) AS n FROM trust_seed').get()).toEqual({ n: 0 });
  });
});

describe('resetDemo', () => {
  it('removes exactly the staged rows and keeps real notes, and can run twice', () => {
    const s = fresh();
    seedDemo(s, pair, ON);
    const real = s.memory.add('sam', { page: 'rules', text: 'A rule Sam wrote', source: 'you', state: 'saved' });
    expect(resetDemo(s, pair)).toEqual({ notes: SAM_NOTES.length + 1 });
    expect(s.memory.list('sam').map((n) => n.id)).toEqual([real.id]);
    expect(resetDemo(s, pair)).toEqual({ notes: 0 });
  });
});
