// Run events in the shape the chat's poll loop delivers them (NetCall), as a Supplier Shield question produces them: a
// search, a hire of Counterparty Check, a hire of Wallet Risk Screener, a data source and a failed hire.
// Written by hand from that shape. To be replaced with events recorded from a real run once R1/R2 are allowed to spend.
import type { NetCall, SavedCall } from '../../lib/network';

const found = [
  { entityId: 'zns:aaaa111122223333', name: 'Counterparty Check', what: 'Checks a company', priceUsd: '0.05' },
  { entityId: 'zns:bbbb111122223333', name: 'Wallet Risk Screener', what: 'Screens a wallet', priceUsd: '0.03' },
];

export const searchCalling: NetCall = { id: 'search:1', kind: 'search', tool: 'Search the network', state: 'calling', query: 'company and wallet checks' };
export const searchDone: NetCall = { ...searchCalling, state: 'done', found };
export const hireCalling: NetCall = { id: 'hire:1', kind: 'hire', tool: 'Hire an agent', state: 'calling', agentId: 'zns:aaaa111122223333', name: 'Counterparty Check', priceUsd: '0.05' };
export const hireDone: NetCall = { ...hireCalling, state: 'done', paidUsd: '0.050000' };
export const helperDone: NetCall = { id: 'helper:1', kind: 'helper', tool: 'wallet_risk_screener', state: 'done', name: 'Wallet Risk Screener', priceUsd: '0.03', paidUsd: '0.030000' };
export const sourceFree: NetCall = { id: 'source:1', kind: 'source', tool: 'Companies House', state: 'done', paidUsd: '0.000000' };
export const hireFailed: NetCall = { id: 'hire:2', kind: 'hire', tool: 'Hire an agent', state: 'failed', agentId: 'zns:cccc111122223333' };
export const hireRefused: NetCall = { id: 'hire:3', kind: 'hire', tool: 'Hire an agent', state: 'failed', agentId: 'zns:dddd111122223333', name: 'QuickCheck Pro', refused: 'passport' };
export const webDone: NetCall = { id: 'web:1', kind: 'web', tool: 'Read a web page', state: 'done' };

export const fullRun: NetCall[] = [searchDone, hireDone, helperDone, sourceFree, hireFailed, webDone];

export const savedRun: SavedCall[] = [
  { kind: 'hire', tool: 'Hire an agent', ok: true, agentId: 'zns:aaaa111122223333', name: 'Counterparty Check', priceUsd: '0.05', paidUsd: '0.050000' },
  { kind: 'helper', tool: 'wallet_risk_screener', ok: true, name: 'Wallet Risk Screener', paidUsd: '0.030000' },
  { kind: 'hire', tool: 'Hire an agent', ok: false, agentId: 'zns:cccc111122223333' },
];
