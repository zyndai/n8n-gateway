// A small in-memory limiter for Studio's own routes: at most `limit` hits per `windowMs` for each key. One process owns
// it (Studio runs as one container), so it needs no shared store. A restart forgets the counts, which is fine here:
// it is a brake on the password reveal and reset, not a security boundary on its own.
export class HitLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records a hit and says whether it is allowed. A refused hit is not counted. */
  take(key: string): boolean {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((at) => t - at < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(t);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) for (const k of [...this.hits.keys()].slice(0, 1000)) this.hits.delete(k);
    return true;
  }
}
