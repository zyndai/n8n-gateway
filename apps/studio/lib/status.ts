import type { Readiness } from './contracts';
import type { AgentStatus } from './types';

/** The Gateway listing statuses, in the words of the UI: Draft, Live or Paused. */
export function agentStatus(listingStatus: string): AgentStatus {
  switch (listingStatus) {
    case 'ACTIVE':
      return 'live';
    case 'INACTIVE':
    case 'ERROR':
      return 'paused';
    default:
      // DRAFT, and REGISTERING (on its way live) both read as a draft until it is live.
      return 'draft';
  }
}

/** Listings built by Studio carry this tag; it is how "my agents" is found without a database. */
export const STUDIO_TAG = 'zynd-studio';

/** Whether an assistant can be asked something now, and if not, why in plain words (the @ picker shows this). */
export function readinessOf(a: { status: AgentStatus; hasWorkflow: boolean }): { readiness: Readiness; reason?: string } {
  if (!a.hasWorkflow) return { readiness: 'unfinished', reason: 'Not finished yet. Open it to finish building.' };
  if (a.status === 'paused') return { readiness: 'paused', reason: 'Paused. Publish it again to use it.' };
  return { readiness: 'ready' };
}
