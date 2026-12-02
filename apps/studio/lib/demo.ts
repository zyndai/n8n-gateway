// Staged data for the demo (docs/studio-demo, rule "Staged data is always labelled"). Nothing staged exists unless the
// server is started with STUDIO_DEMO_SEED=1 (decision D3: by default nothing is staged). Every staged value is a row or a
// card with `demo: true`, and the screens draw the Demo data badge on it.
import type { ExploreCard } from './contracts';
import { trustScore } from './trust';

/** True only when the demo seed is switched on. */
export const demoEnabled = (env: Record<string, string | undefined> = process.env): boolean => env.STUDIO_DEMO_SEED === '1';

/** The label every staged value carries. */
export const DEMO_LABEL = 'Demo data';

/** A card or a row is staged when it says so. */
export const isDemo = (x: { demo?: boolean | number | null } | null | undefined): boolean => x?.demo === true || x?.demo === 1;

/** The impostor for Flow B: a cheap look-alike with no real passport. A staged card only, never a listing on the registry. */
export const IMPOSTOR: ExploreCard = {
  entityId: 'demo:impostor',
  name: 'QuickCheck Pro',
  summary: 'Supplier checks for pennies. No questions asked.',
  category: 'compliance',
  priceUsd: '0.01',
  maker: null,
  studio: false,
  mine: false,
  hires: null,
  // Trust 12: two of five identity checks, one answer in ten requests (eight of them too late), two people reported a problem.
  trust: trustScore({ identity: { passed: 2, total: 5 }, track: { answered: 1, finished: 10, timedOut: 8, factsTotal: 0, factsSealed: 0, disputes: 2, days: 0, source: 'studio' } }, { demo: true }),
  demo: true,
  passport: 'failed',
};

/**
 * The hard-coded example listings that fill Explore so it looks like a market (owner request, 2 Dec). On unless
 * `STUDIO_FAKE_LISTINGS=0`: they are examples for showing the screen, not part of the demo story, so they do not need
 * the demo seed. Every one carries `demo: true`, so the screens draw the Demo data badge and never offer to use it.
 */
export const fakeListingsEnabled = (env: Record<string, string | undefined> = process.env): boolean => env.STUDIO_FAKE_LISTINGS !== '0';

type FakeSpec = { id: string; name: string; summary: string; category: string; priceUsd: string; maker: string; trust?: [passed: number, answered: number, finished: number] };

const fake = (kind: 'agent' | 'service', f: FakeSpec): ExploreCard => ({
  entityId: `demo:${f.id}`,
  name: f.name,
  summary: f.summary,
  category: f.category,
  priceUsd: f.priceUsd,
  maker: f.maker,
  studio: false,
  mine: false,
  hires: null,
  trust: f.trust
    ? trustScore(
        {
          identity: { passed: f.trust[0], total: 5 },
          track: { answered: f.trust[1], finished: f.trust[2], timedOut: f.trust[2] - f.trust[1], factsTotal: 0, factsSealed: 0, disputes: 0, days: 30, source: 'studio' },
        },
        { demo: true },
      )
    : null,
  kind,
  online: true,
  usable: false,
  demo: true,
});

const FAKE_AGENTS: FakeSpec[] = [
  { id: 'invoice-matcher', name: 'Invoice Matcher', summary: 'Matches an incoming invoice to your purchase order and flags price or quantity differences.', category: 'finance', priceUsd: '0.08', maker: 'ledgerly', trust: [5, 46, 48] },
  { id: 'contract-clause-reviewer', name: 'Contract Clause Reviewer', summary: 'Reads a contract and lists the clauses that need a lawyer\u2019s eye: renewals, penalties and liability.', category: 'legal', priceUsd: '0.20', maker: 'clearpoint-legal', trust: [4, 22, 25] },
  { id: 'shipment-delay-tracker', name: 'Shipment Delay Tracker', summary: 'Watches a shipment number, says when it will be late, and suggests what to tell the customer.', category: 'logistics', priceUsd: '0.05', maker: 'northway-freight', trust: [5, 71, 72] },
  { id: 'vat-number-validator', name: 'VAT Number Validator', summary: 'Checks that a VAT number is valid and belongs to the company name on the invoice.', category: 'compliance', priceUsd: '0.03', maker: 'taxbridge', trust: [5, 120, 121] },
  { id: 'tender-finder', name: 'Tender Finder', summary: 'Finds public tenders that match what your company sells and drafts a one-line pitch for each.', category: 'sales', priceUsd: '0.15', maker: 'bidlight' },
  { id: 'receipt-sorter', name: 'Receipt Sorter', summary: 'Reads photos of receipts and sorts them into the expense categories your accountant uses.', category: 'finance', priceUsd: '0.04', maker: 'ledgerly', trust: [4, 63, 66] },
  { id: 'reply-drafter', name: 'Complaint Reply Drafter', summary: 'Drafts a polite reply to a customer complaint using your own refund rules, and asks before sending.', category: 'support', priceUsd: '0.06', maker: 'helpdesk-harbour' },
  { id: 'payroll-anomaly-spotter', name: 'Payroll Anomaly Spotter', summary: 'Looks over a payroll file and flags duplicates, odd amounts and people who should not be on it.', category: 'finance', priceUsd: '0.18', maker: 'sable-audit', trust: [5, 18, 18] },
  { id: 'late-payment-chaser', name: 'Late Payment Chaser', summary: 'Writes and times reminders for overdue invoices, and asks you before each one goes out.', category: 'finance', priceUsd: '0.05', maker: 'ledgerly' },
  { id: 'supplier-risk-digest', name: 'Supplier Risk Digest', summary: 'A weekly five-line digest of news and filing changes for your most important suppliers.', category: 'compliance', priceUsd: '0.10', maker: 'clearpoint-legal', trust: [4, 9, 10] },
];

const FAKE_SERVICES: FakeSpec[] = [
  { id: 'company-registry-lookup', name: 'Company Registry Lookup', summary: 'Official company records by name or number, for 40 countries.', category: 'data', priceUsd: '0.02', maker: 'openledger' },
  { id: 'iban-validator', name: 'IBAN Validator', summary: 'Checks an IBAN\u2019s format, check digits and bank code.', category: 'finance', priceUsd: '0.005', maker: 'taxbridge' },
  { id: 'currency-rates', name: 'Currency Rates', summary: 'Daily reference exchange rates for 150 currencies, with history.', category: 'finance', priceUsd: '0.003', maker: 'openledger' },
  { id: 'sanctions-list-feed', name: 'Sanctions List Feed', summary: 'The latest consolidated sanctions lists, refreshed every day.', category: 'compliance', priceUsd: '0.01', maker: 'sable-audit' },
  { id: 'domain-age-lookup', name: 'Domain Age Lookup', summary: 'When a web domain was first registered, and with which registrar.', category: 'security', priceUsd: '0.01', maker: 'northway-freight' },
  { id: 'postcode-geocoder', name: 'Postcode Geocoder', summary: 'Turns a postal address into a map point and a delivery zone.', category: 'logistics', priceUsd: '0.004', maker: 'northway-freight' },
  { id: 'parcel-rate-quotes', name: 'Parcel Rate Quotes', summary: 'Parcel prices from the main carriers for a weight and a route.', category: 'logistics', priceUsd: '0.02', maker: 'northway-freight' },
  { id: 'public-holiday-calendar', name: 'Public Holiday Calendar', summary: 'Public holidays by country, for planning payment days.', category: 'data', priceUsd: '0.002', maker: 'openledger' },
];

/** The example listings for Explore, assistants and services. Empty when switched off. */
export function fakeListings(env: Record<string, string | undefined> = process.env): ExploreCard[] {
  return fakeListingsEnabled(env) ? [...FAKE_AGENTS.map((f) => fake('agent', f)), ...FAKE_SERVICES.map((f) => fake('service', f))] : [];
}

/** The staged cards to add to Explore. Empty unless the demo seed is on. */
export function demoCards(env: Record<string, string | undefined> = process.env): ExploreCard[] {
  return demoEnabled(env) ? [IMPOSTOR] : [];
}

/** Every card whose `entityId` starts with `demo:`: the examples and the staged ones. */
export const allDemoCards = (env: Record<string, string | undefined> = process.env): ExploreCard[] => [...fakeListings(env), ...demoCards(env)];
