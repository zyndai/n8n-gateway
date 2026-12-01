// The staged rows for the demo (docs/studio-demo C9). Only for the two named accounts, only when the server is started for it
// (STUDIO_DEMO_SEED=1), and every row is marked demo, so the screens label it and a reset removes exactly it. Seeding twice
// leaves the same rows as seeding once. Trust is no longer staged (C19): it comes from real checks and counts.
import { demoEnabled } from './demo';
import type { NotebookPage } from './store/mandates';
import type { Store } from './store';

export interface DemoPair {
  /** The maker's and the buyer's own user IDs (the two accounts of decision D4). */
  priyaUserId: string;
  samUserId: string;
}

export const SAM_NOTES: { page: NotebookPage; text: string }[] = [
  { page: 'about', text: 'I buy catalyst materials for a small import business.' },
  { page: 'rules', text: 'Never pay a new supplier on the day I first hear of them.' },
  { page: 'decisions', text: 'Approved Johnson Matthey PLC on 12 Nov after a clean check.' },
  { page: 'suppliers', text: 'Acme Metals pays from the wallet 0xd8dA…6045.' },
];

export const PRIYA_NOTES: { page: NotebookPage; text: string }[] = [{ page: 'about', text: 'I make assistants that check suppliers.' }];

/** Takes the staged rows of these two accounts away. Nothing else is touched. */
export function resetDemo(store: Pick<Store, 'memory'>, pair: DemoPair): { notes: number } {
  return { notes: store.memory.removeDemo([pair.priyaUserId, pair.samUserId]) };
}

/** Writes the staged rows. Refuses unless the demo seed is switched on, and refuses an empty or identical pair. */
export function seedDemo(store: Pick<Store, 'memory'>, pair: DemoPair, env: Record<string, string | undefined> = process.env): { notes: number } {
  if (!demoEnabled(env)) throw new Error('Staged data is off: start with STUDIO_DEMO_SEED=1');
  if (!pair.priyaUserId || !pair.samUserId || pair.priyaUserId === pair.samUserId) throw new Error('The demo needs two different accounts');
  resetDemo(store, pair);
  let notes = 0;
  for (const n of SAM_NOTES) {
    store.memory.add(pair.samUserId, { ...n, source: 'you', state: 'saved', demo: true });
    notes++;
  }
  for (const n of PRIYA_NOTES) {
    store.memory.add(pair.priyaUserId, { ...n, source: 'you', state: 'saved', demo: true });
    notes++;
  }
  return { notes };
}
