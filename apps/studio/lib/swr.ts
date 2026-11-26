// A small "answer from the old copy while it is re-read" cache (docs/STUDIO_UX_PLAN.md, step 3a, server side).
//
// A read is kept for `ttlMs`. After that the old copy is still returned straight away, for up to `staleMaxMs`, while one
// quiet re-read replaces it. So a slow read (the chain, 365 days of analytics) is waited for once, not every time the
// short timer runs out. A failed re-read keeps the old copy until `staleMaxMs`; a failed first read is never kept.

interface Entry<T> {
  /** When the copy in `value` was read (or, before the first read ends, when it was started). */
  at: number;
  value?: T;
  /** The read that is going on now, if any. */
  reading?: Promise<T>;
}

export class SwrCache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly now: () => number;

  constructor(
    private readonly opts: { ttlMs: number; staleMaxMs: number; now?: () => number },
  ) {
    this.now = opts.now ?? Date.now;
  }

  /** The copy for `key`: fresh, or old but quietly being replaced, or a new read when there is nothing usable. */
  get(key: string, read: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit?.value !== undefined) {
      const age = this.now() - hit.at;
      if (age < this.opts.ttlMs) return Promise.resolve(hit.value);
      if (age < this.opts.staleMaxMs) {
        this.refresh(key, hit, read);
        return Promise.resolve(hit.value);
      }
    }
    if (hit?.reading && hit.value === undefined) return hit.reading;
    return this.start(key, read);
  }

  /** Drops the copy: call it after anything that changes what was read, so nobody sees the old answer. */
  forget(key: string): void {
    this.entries.delete(key);
  }

  private start(key: string, read: () => Promise<T>): Promise<T> {
    const entry: Entry<T> = { at: this.now() };
    const reading = read().then(
      (value) => {
        // `forget` may have run meanwhile: then this answer is already out of date and is not kept.
        if (this.entries.get(key) === entry) {
          entry.value = value;
          entry.at = this.now();
          entry.reading = undefined;
        }
        return value;
      },
      (err: unknown) => {
        if (this.entries.get(key) === entry) this.entries.delete(key);
        throw err;
      },
    );
    entry.reading = reading;
    this.entries.set(key, entry);
    return reading;
  }

  private refresh(key: string, entry: Entry<T>, read: () => Promise<T>): void {
    if (entry.reading) return;
    const reading = read().then(
      (value) => {
        if (this.entries.get(key) === entry) {
          entry.value = value;
          entry.at = this.now();
        }
        return value;
      },
      () => undefined as never,
    );
    entry.reading = reading;
    void reading.finally(() => {
      if (entry.reading === reading) entry.reading = undefined;
    });
  }
}
