import 'server-only';
import { isPreview } from '../env';
import { SAMPLE_FLIGHT_WATCH_ID, SAMPLE_PURPOSE, sampleInbox } from '../sample';
import { createStore, type Store } from './index';

let opened: Store | undefined;

/**
 * The one Studio store of this process, opened on first use at `STUDIO_DB_PATH` (default `./data/studio.db`).
 * In preview mode (sample data only) it is an in-memory store with a few sample items, so nothing is written to disk.
 */
export function getStore(env: Record<string, string | undefined> = process.env): Store {
  if (opened) return opened;
  if (isPreview(env)) {
    const store = createStore(':memory:', { log: { info: () => {} } });
    seedPreview(store);
    return (opened = store);
  }
  return (opened = createStore(env.STUDIO_DB_PATH?.trim() || './data/studio.db'));
}

/** The sample person's account and inbox. (Their identity checks are made live in the preview, from a button.) */
export function seedPreview(store: Store, userId = 'preview-user'): void {
  store.accounts.ensure(userId);
  store.accounts.chooseGuided(userId, 'Ada Lovelace');
  store.accounts.claimed(userId, { developerId: 'zns:dev:preview', handle: 'ada-lovelace-x7k2' });
  store.accounts.done(userId);
  store.assistants.save(userId, SAMPLE_FLIGHT_WATCH_ID, SAMPLE_PURPOSE);
  for (const item of sampleInbox()) {
    const { item: made } = store.inbox.insertOnce(userId, item);
    if (item.state !== 'open') store.inbox.resolve(userId, made.id, item.state);
  }
  store.activity.add(userId, 'assistant_created', SAMPLE_FLIGHT_WATCH_ID);
  store.activity.add(userId, 'run_completed', SAMPLE_FLIGHT_WATCH_ID, { costUsd: '0.050000', held: false });
}
