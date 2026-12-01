// Putting an agent's track record together (C19). Two sources, never mixed within one count:
//   - the Zynd network's own counts, for agents the network hosts (every call it was given, whoever made it), and
//   - what Studio saw itself: hires made through Studio, the facts those answers showed, and problems people reported.
// The requests count comes from the network when it has one, else from Studio. The facts and problems are always Studio's own,
// because only Studio sees what an answer said and whether the person was happy with it. Pure, so it is tested without a server.
import type { Seen } from './store/trustLedger';
import type { TrackFacts } from './trust';

/** The counts the Gateway keeps for an agent it hosts. */
export interface NetworkRecord {
  calls: number;
  completed: number;
  failed: number;
  timedOut: number;
  /** When it was listed (ISO). */
  since: string;
}

const DAY_MS = 86_400_000;
const daysSince = (iso: string | null, now: number): number | null => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / DAY_MS)) : null;
};

/** What is known about one agent's work, or null when nothing is. */
export function trackFor(input: { network?: NetworkRecord | null; seen: Seen; disputes: number; now: number }): TrackFacts | null {
  const { network, seen, disputes, now } = input;
  const facts = { factsTotal: seen.factsTotal, factsSealed: seen.factsSealed, disputes };
  if (network) {
    return { answered: network.completed, finished: network.completed + network.failed + network.timedOut, timedOut: network.timedOut, days: daysSince(network.since, now), source: 'network', ...facts };
  }
  const nothing = seen.hires === 0 && seen.factsTotal === 0 && seen.firstSeen === null && disputes === 0;
  if (nothing) return null;
  // Studio can only see that a hire answered or did not; it cannot tell a late answer from a failed one.
  return { answered: seen.answered, finished: seen.hires, timedOut: 0, days: daysSince(seen.firstSeen, now), source: 'studio', ...facts };
}
