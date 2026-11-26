import { describe, expect, it } from 'vitest';
import { SwrCache } from '@/lib/swr';

const make = () => {
  let t = 0;
  const cache = new SwrCache<string>({ ttlMs: 1000, staleMaxMs: 10_000, now: () => t });
  return { cache, at: (ms: number) => void (t = ms) };
};
const deferred = <T>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
};

describe('SwrCache', () => {
  it('reads once while fresh', async () => {
    const { cache } = make();
    let reads = 0;
    const read = async () => `v${++reads}`;
    expect(await cache.get('a', read)).toBe('v1');
    expect(await cache.get('a', read)).toBe('v1');
    expect(reads).toBe(1);
  });
  it('shares one read between callers that arrive together', async () => {
    const { cache } = make();
    const d = deferred<string>();
    let reads = 0;
    const read = () => (reads++, d.promise);
    const a = cache.get('a', read);
    const b = cache.get('a', read);
    d.resolve('x');
    expect([await a, await b, reads]).toEqual(['x', 'x', 1]);
  });
  it('answers from the old copy after the timer while one quiet re-read replaces it', async () => {
    const { cache, at } = make();
    await cache.get('a', async () => 'old');
    at(2000);
    const d = deferred<string>();
    let reads = 0;
    const read = () => (reads++, d.promise);
    expect(await cache.get('a', read)).toBe('old'); // no waiting for the slow read
    expect(await cache.get('a', read)).toBe('old');
    expect(reads).toBe(1); // only one re-read at a time
    d.resolve('new');
    await d.promise;
    await Promise.resolve();
    expect(await cache.get('a', read)).toBe('new');
  });
  it('waits for a new read once the old copy is too old', async () => {
    const { cache, at } = make();
    await cache.get('a', async () => 'old');
    at(11_000);
    expect(await cache.get('a', async () => 'new')).toBe('new');
  });
  it('keeps the old copy when the quiet re-read fails, and never keeps a failed first read', async () => {
    const { cache, at } = make();
    await expect(cache.get('x', () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(await cache.get('x', async () => 'ok')).toBe('ok');
    at(2000);
    expect(await cache.get('x', () => Promise.reject(new Error('down')))).toBe('ok');
    await Promise.resolve();
    expect(await cache.get('x', () => Promise.reject(new Error('down')))).toBe('ok');
  });
  it('forget makes the next read wait for fresh data, and drops a read still in flight', async () => {
    const { cache } = make();
    await cache.get('a', async () => 'old');
    cache.forget('a');
    expect(await cache.get('a', async () => 'new')).toBe('new');
    const d = deferred<string>();
    const slow = cache.get('b', () => d.promise);
    cache.forget('b');
    d.resolve('stale');
    await slow;
    expect(await cache.get('b', async () => 'fresh')).toBe('fresh');
  });
});
