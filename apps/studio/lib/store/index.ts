// Studio's own store (docs/studio/DESIGN.md §3): the state Studio keeps for itself, apart from the shared database.
import { Accounts } from './accounts';
import { ActivityLog } from './activity';
import { Assistants } from './assistants';
import { openDb, type Db } from './db';
import { IdentityChecks } from './identity';
import { Inbox } from './inbox';
import { RunRequests } from './runRequests';

export interface Store {
  db: Db;
  accounts: Accounts;
  identity: IdentityChecks;
  assistants: Assistants;
  inbox: Inbox;
  activity: ActivityLog;
  runRequests: RunRequests;
  close(): void;
}

export interface StoreOptions {
  now?: () => string;
  log?: Pick<Console, 'info'>;
}

export function createStore(file: string, opts: StoreOptions = {}): Store {
  const db = openDb(file);
  const now = opts.now ?? (() => new Date().toISOString());
  const runRequests = new RunRequests(db, now);
  runRequests.prune();
  return {
    db,
    accounts: new Accounts(db, now),
    identity: new IdentityChecks(db),
    assistants: new Assistants(db, now),
    inbox: new Inbox(db, now),
    activity: new ActivityLog(db, now, opts.log),
    runRequests,
    close: () => db.close(),
  };
}

export type { AccountRow } from './accounts';
export { toProfile } from './accounts';
