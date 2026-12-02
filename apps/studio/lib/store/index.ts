// Studio's own store (docs/studio/DESIGN.md §3): the state Studio keeps for itself, apart from the shared database.
import { Accounts } from './accounts';
import { ActivityLog } from './activity';
import { Assistants } from './assistants';
import { DeveloperN8n } from './developerN8n';
import { openDb, type Db } from './db';
import { IdentityChecks } from './identity';
import { Inbox } from './inbox';
import { Mandates } from './mandates';
import { Memory } from './memory';
import { RunRequests } from './runRequests';
import { TrustLedger } from './trustLedger';

export interface Store {
  db: Db;
  accounts: Accounts;
  /** A developer's n8n account (docs/DEVELOPER_PORTAL_PLAN.md). */
  developerN8n: DeveloperN8n;
  identity: IdentityChecks;
  assistants: Assistants;
  inbox: Inbox;
  activity: ActivityLog;
  runRequests: RunRequests;
  mandates: Mandates;
  memory: Memory;
  /** What Studio has seen agents do, and the problems people reported (C19). */
  ledger: TrustLedger;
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
    developerN8n: new DeveloperN8n(db, now),
    identity: new IdentityChecks(db),
    assistants: new Assistants(db, now),
    inbox: new Inbox(db, now),
    activity: new ActivityLog(db, now, opts.log),
    runRequests,
    mandates: new Mandates(db, now),
    memory: new Memory(db, now),
    ledger: new TrustLedger(db, now),
    close: () => db.close(),
  };
}

export type { AccountRow } from './accounts';
export { toProfile } from './accounts';
export type { DeveloperN8nRow, DeveloperN8nState, DeveloperN8nStep } from './developerN8n';
