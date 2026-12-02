// What the developer portal's routes and pages say to each other (docs/DEVELOPER_PORTAL_PLAN.md). Plain data: no secrets.
import type { ApiKeyView, ListingTotals, ListingView, TaskView, WalletView } from './gateway/client';

/** Where the person's n8n account stands. `off` = developer n8n accounts are not switched on on this server. */
export type N8nAccessState = 'off' | 'none' | 'pending' | 'ready' | 'failed' | 'linked_external';

export interface N8nAccessView {
  state: N8nAccessState;
  /** Where to open n8n. */
  url: string;
  /** The email the n8n account uses (the one they signed in with). */
  email: string;
  /** The step that failed, when `state` is `failed`. */
  failedStep: 'account' | 'key' | 'credential' | null;
  /** True when n8n only asked to wait a moment (the sign-in limit): trying again shortly will work. */
  busy: boolean;
  /** The "Zynd" credential is in their n8n. */
  hasCredential: boolean;
  /** When the password was last set. */
  passwordSetAt: string | null;
}

export interface RevealedPassword {
  password: string;
}

/** An API key as the portal lists it. */
export interface DevKeyView extends ApiKeyView {
  /** The key behind the "Zynd" credential in their n8n. */
  usedByN8n: boolean;
}

export interface KeyUsageView {
  keyId: string;
  requests: number;
  errors: number;
  rateLimited: number;
}

export interface UsageView {
  days: number;
  /** Requests per API key; absent when this Gateway does not count them. */
  keys?: KeyUsageView[];
  totals: ListingTotals[];
  /** Per day, newest last. */
  series: { day: string; calls: number; completed: number; failed: number; revenueUsd: string }[];
}

export type DevAgentView = ListingView;
export type DevCallView = TaskView;
export type DevWalletView = WalletView;

export type DevErrorCode = 'preview' | 'forbidden' | 'bad-input' | 'signed-out' | 'mode' | 'not-configured' | 'not-found' | 'rate-limited' | 'unavailable' | 'busy' | 'out-of-sync' | 'none' | 'off';
