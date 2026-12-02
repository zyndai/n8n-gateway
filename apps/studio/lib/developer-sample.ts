// The sample developer the portal shows in preview mode (STUDIO_PREVIEW): fixed values, so the look can be checked
// without a server. Every page that shows these says so.
import type { DevKeyView, N8nAccessView, UsageView } from './developer-contracts';
import type { ListingView, TaskView, WalletView } from './gateway/client';

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const iso = (daysAgo: number, hours = 0) => new Date(NOW - daysAgo * 86_400_000 - hours * 3_600_000).toISOString();

export const SAMPLE_N8N: N8nAccessView = { state: 'ready', url: 'https://n8n-gateway.zynd.ai', email: 'ada@example.com', failedStep: null, busy: false, hasCredential: true, passwordSetAt: iso(12) };
export const SAMPLE_PASSWORD = 'Kq7mTz4Wd9HxNc2Rv5Bp';

export const SAMPLE_KEYS: DevKeyView[] = [
  { id: 'key_n8n', name: 'n8n', keyPrefix: 'zk_4f2a91', permissions: ['search', 'call', 'complete'], spendCapUsd: '5', spentUsd: '0.42', expiresAt: null, revokedAt: null, lastUsedAt: iso(0, 2), createdAt: iso(12), usedByN8n: true },
  { id: 'key_ci', name: 'CI pipeline', keyPrefix: 'zk_c81d07', permissions: ['search', 'call'], spendCapUsd: '2', spentUsd: '1.86', expiresAt: null, revokedAt: null, lastUsedAt: iso(1), createdAt: iso(30), usedByN8n: false },
  { id: 'key_laptop', name: 'My laptop', keyPrefix: 'zk_9b30e5', permissions: ['search'], spendCapUsd: null, spentUsd: '0', expiresAt: iso(-2), revokedAt: null, lastUsedAt: null, createdAt: iso(45), usedByN8n: false },
  { id: 'key_old', name: 'Old test key', keyPrefix: 'zk_17aa42', permissions: ['search', 'call', 'complete'], spendCapUsd: null, spentUsd: '0.10', expiresAt: null, revokedAt: iso(20), lastUsedAt: iso(21), createdAt: iso(60), usedByN8n: false },
];

export const SAMPLE_AGENTS: ListingView[] = [
  { id: 'lst_flight', name: 'Flight status', summary: 'Live status of any flight by number and date.', category: 'general', tags: ['n8n'], entityId: 'zns:agent:7c1f2a9b3d4e5f60', workflowId: null, priceUsd: '0.03', status: 'ACTIVE', createdAt: iso(10), updatedAt: iso(1) },
  { id: 'lst_domain', name: 'Domain check', summary: 'Age, registrar and reputation of a domain name.', category: 'general', tags: ['n8n'], entityId: 'zns:agent:a93d0c71e2b4f586', workflowId: null, priceUsd: null, status: 'INACTIVE', createdAt: iso(21), updatedAt: iso(5) },
  { id: 'lst_draft', name: 'Invoice reader', summary: 'Reads a PDF invoice and returns its lines as data.', category: 'general', tags: ['n8n'], entityId: null, workflowId: null, priceUsd: '0', status: 'DRAFT', createdAt: iso(1), updatedAt: iso(1) },
];

export const SAMPLE_CALLS: TaskView[] = [
  { id: 'tsk_1', listingId: 'lst_flight', direction: 'INBOUND', callerId: 'zns:agent:51e8…b0c2', status: 'COMPLETED', paymentUsd: '0.03', error: null, createdAt: iso(0, 1), updatedAt: iso(0, 1) },
  { id: 'tsk_2', listingId: 'lst_flight', direction: 'INBOUND', callerId: 'zns:agent:0a7d…91fe', status: 'COMPLETED', paymentUsd: '0.03', error: null, createdAt: iso(0, 3), updatedAt: iso(0, 3) },
  { id: 'tsk_3', listingId: null, direction: 'OUTBOUND', callerId: 'zns:agent:d4c2…77a1', status: 'COMPLETED', paymentUsd: '0.05', error: null, createdAt: iso(0, 5), updatedAt: iso(0, 5) },
  { id: 'tsk_4', listingId: 'lst_flight', direction: 'INBOUND', callerId: 'zns:agent:51e8…b0c2', status: 'FAILED', paymentUsd: null, error: 'The workflow did not answer in time.', createdAt: iso(1, 2), updatedAt: iso(1, 2) },
  { id: 'tsk_5', listingId: 'lst_domain', direction: 'INBOUND', callerId: 'zns:agent:3b90…e216', status: 'COMPLETED', paymentUsd: '0.02', error: null, createdAt: iso(2), updatedAt: iso(2) },
  { id: 'tsk_6', listingId: null, direction: 'OUTBOUND', callerId: 'zns:agent:d4c2…77a1', status: 'WORKING', paymentUsd: null, error: null, createdAt: iso(2, 4), updatedAt: iso(2, 4) },
];

export const SAMPLE_WALLET: WalletView = {
  payer: '0x90eba483ad984DeC6F0416e23fe68F138a015583',
  payerBalanceUsd: '3.42',
  listings: [
    { listingId: 'lst_flight', name: 'Flight status', address: '0x5Ac1d0e8b7F24c91A6a03b5e19d7C48f02bE6311', balanceUsd: '0.27' },
    { listingId: 'lst_domain', name: 'Domain check', address: '0x1C9e47fA0b3D58e2c6A7d91B04f5e8a3C2d70B94', balanceUsd: '0.04' },
    { listingId: 'lst_draft', name: 'Invoice reader', address: '0xE02b6a91D5c38F47b1A9e60c3d82F7a45B190cD2', balanceUsd: null },
  ],
};

/** Calls per day for the range, a gentle wave: the same every time. */
export function sampleUsage(days: number): UsageView {
  const series = Array.from({ length: days }, (_, i) => {
    const day = new Date(NOW - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const base = 6 + Math.round(5 * Math.sin(i / 2.3)) + (i % 5 === 0 ? 3 : 0);
    const failed = i % 6 === 0 ? 2 : i % 4 === 0 ? 1 : 0;
    const completed = Math.max(0, base - failed);
    return { day, calls: completed + failed, completed, failed, revenueUsd: (completed * 0.03).toFixed(2) };
  });
  const sum = (k: 'calls' | 'completed' | 'failed') => series.reduce((a, d) => a + d[k], 0);
  const split = (share: number) => ({ calls: Math.round(sum('calls') * share), completed: Math.round(sum('completed') * share), failed: Math.round(sum('failed') * share) });
  const flight = split(0.7);
  const domain = split(0.3);
  const money = (n: number) => (n * 0.03).toFixed(2);
  return {
    days,
    series,
    keys: [
      { keyId: 'key_n8n', requests: days * 9, errors: Math.round(days / 6), rateLimited: 0 },
      { keyId: 'key_ci', requests: days * 4, errors: Math.round(days / 3), rateLimited: Math.round(days / 10) },
      { keyId: 'key_laptop', requests: Math.round(days / 3), errors: 0, rateLimited: 0 },
    ],
    totals: [
      { listingId: 'lst_flight', ...flight, errorRate: flight.failed / Math.max(1, flight.completed + flight.failed), revenueUsd: money(flight.completed) },
      { listingId: 'lst_domain', ...domain, errorRate: domain.failed / Math.max(1, domain.completed + domain.failed), revenueUsd: money(domain.completed) },
    ],
  };
}
