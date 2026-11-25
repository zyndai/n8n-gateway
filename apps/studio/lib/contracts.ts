// Guided experience contracts (P0). Types only: no runtime code, safe for both server and browser.
// The shapes the later phases (P1-P11) build against, so each phase can be built with fakes before the
// others exist. The design behind them is in docs/studio/DESIGN.md; section numbers below point there.

// ---------------------------------------------------------------------------------------------------------------
// Onboarding (DESIGN §2)

/** What the person chose on "How would you like to get started?". Not the app-wide `BuilderMode` (lib/mode.ts). */
export type Experience = 'guided' | 'developer';

/** Where an account is in onboarding. Kept in Studio's own store, never in the shared database. */
export type OnboardingStage = 'choose' | 'name' | 'claiming' | 'claimed' | 'done';

export interface AccountProfile {
  experience: Experience | null;
  stage: OnboardingStage;
  /** The name the person typed (or Google's, or the Gateway's stored name for an existing developer). */
  displayName: string | null;
  /** Set once the username is claimed. */
  handle: string | null;
  /** True when the account already had a Zynd identity before choosing (it skips the name step). */
  returning: boolean;
}

export interface ChooseExperienceBody {
  experience: Experience;
}

export interface SubmitNameBody {
  /** 1-100 characters after trimming. */
  name: string;
}

export interface OnboardingResponse {
  profile: AccountProfile;
  /** Where the screen goes next. */
  next: '/welcome/name' | '/home' | '/developer';
}

/** Error codes the onboarding routes answer with, besides the common ones. */
export type OnboardingError = 'already_chosen' | 'wrong_stage' | 'registry' | 'workspace' | 'name_invalid';

// ---------------------------------------------------------------------------------------------------------------
// Identity (DESIGN §5)

export type IdentityStatus = 'verified' | 'failed' | 'unavailable';

export type IdentityReason =
  | 'not_published'
  | 'not_registered'
  | 'registry_key_mismatch'
  | 'handle_mismatch'
  | 'stored_key_mismatch'
  | 'signature_invalid'
  | 'card_signature_invalid'
  | 'owner_proof_invalid'
  | 'registry_owner_mismatch'
  | 'registry_unavailable';

export interface IdentityCheck {
  /** e.g. registry_key_binds_id, handle_resolves, stored_key_matches, live_signature, card_signature. */
  name: string;
  ok: boolean;
}

export interface IdentitySubject {
  type: 'owner' | 'agent';
  /** Developer id (owner) or listing id (agent). */
  id: string;
  handle?: string;
  /** Agent not yet published: its draft id (the listing id). */
  draftId?: string;
  /** Agent published: its network id. */
  networkId?: string;
  /** First and last 6 characters of the public key, for the evidence list. */
  keyFingerprint?: string;
}

export interface IdentityResult {
  subject: IdentitySubject;
  status: IdentityStatus;
  reason?: IdentityReason;
  checks: IdentityCheck[];
  /** ISO time of the check. */
  checkedAt: string;
}

/** What a passport shows. `claimed`/`ready`/`draft` are before any check; the rest follow an IdentityResult. */
export type PassportState = 'claimed' | 'ready' | 'draft' | 'checking' | 'verified' | 'failed' | 'unavailable';

export interface IdentityOverview {
  owner: IdentityResult | null;
  agents: Record<string, IdentityResult>;
}

// ---------------------------------------------------------------------------------------------------------------
// Balances (DESIGN §6)

export interface BalanceAmount {
  /** Dollars as a decimal string ("12.500000"), or null when it could not be read. */
  usd: string | null;
  /** ok: read; unavailable: the read failed; none: no balance exists yet (e.g. a brand-new assistant). */
  state: 'ok' | 'unavailable' | 'none';
  /** ISO time of the read. */
  readAt: string;
}

export interface BalanceView {
  /** The owner's own balance. */
  you: BalanceAmount;
  /** Each assistant's own balance, by assistant (listing) id. */
  byAssistant: Record<string, BalanceAmount>;
}

// ---------------------------------------------------------------------------------------------------------------
// Assistants (DESIGN §10)

/** Whether an assistant can be asked something now. */
export type Readiness = 'ready' | 'paused' | 'unfinished';

/** What the builder told the owner about an assistant (kept in Studio's store). */
export interface AssistantPurpose {
  /** "Flight status from AirnodeHub". */
  reads: string | null;
  /** "Flag a delay over 30 minutes or a cancellation". */
  rule: string | null;
  /** "Sending an update to a client"; null means no approval step. */
  asksBefore: string | null;
}

/** One row of the @ picker. */
export interface MentionOption {
  id: string;
  name: string;
  /** Short id to tell apart assistants with the same name. */
  shortId: string;
  readiness: Readiness;
  /** Why it cannot be picked (paused / unfinished), plain words. */
  reason?: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Receipts (DESIGN §8)

export type Freshness = 'current' | 'stale' | 'unverified';

/** An allow-listed summary of one partner-data call. Raw payloads, addresses and hashes never reach the browser. */
export interface SourceReceipt {
  /** Studio's name for the source, e.g. "Flight status". */
  source: string;
  provider: 'AirnodeHub';
  operation: string;
  /** Signature checked and the signer is the operator it claims to be, for this exact question. */
  verified: boolean;
  /** When the operator signed the answer (ISO), if known. */
  signedAt: string | null;
  /** When the provider last updated the data (ISO), if the data says. */
  dataUpdatedAt: string | null;
  /** When the assistant asked (ISO). */
  checkedAt: string | null;
  /** Cost in dollars, or null when free. */
  amountUsd: string | null;
  /** Whose balance paid. */
  paidBy: 'assistant' | 'you' | 'unknown';
  /** A payment was recorded on the network (the record itself stays on the server). */
  paymentRecorded: boolean;
  freshness: Freshness;
}

// ---------------------------------------------------------------------------------------------------------------
// Review inbox (DESIGN §8.3)

export type InboxKind = 'review' | 'held';
export type InboxState = 'open' | 'approved' | 'dismissed';
export type InboxReason = 'asks_before' | 'stale_source' | 'unverified_source';

export interface InboxItem {
  id: string;
  assistantId: string;
  assistantName: string;
  runId: string;
  kind: InboxKind;
  state: InboxState;
  /** Short, from the question ("BA 117 on 7 Jul"). */
  title: string;
  reason: InboxReason;
  /** The assistant's answer, with the draft update. */
  draft: string;
  receipts: SourceReceipt[];
  createdAt: string;
  resolvedAt: string | null;
}

// ---------------------------------------------------------------------------------------------------------------
// Activity and metrics (DESIGN §11)

export type ActivityType =
  | 'experience_selected'
  | 'claim_succeeded'
  | 'claim_failed'
  | 'workspace_ready'
  | 'owner_verify'
  | 'agent_verify'
  | 'assistant_created'
  | 'build_completed'
  | 'run_completed'
  | 'first_run'
  | 'receipt_opened'
  | 'review_created'
  | 'review_approved'
  | 'review_dismissed'
  | 'published';

/** Stored activity. `props` holds ids, statuses and amounts only: never names, prompts or traveller data. */
export interface ActivityEvent {
  type: ActivityType;
  assistantId?: string;
  at: string;
  props?: Record<string, string | number | boolean>;
}

/** One row of Recent activity on Home: our own events merged with uses by other businesses. */
export interface ActivityItemView {
  id: string;
  /** Plain title, e.g. "Flight check completed". */
  title: string;
  assistantName?: string;
  at: string;
  /** Right-hand meta: an amount ("$0.05") or a short state ("Verified", "Held"). */
  meta?: string;
  tone?: 'ok' | 'held' | 'failed' | 'neutral';
  /** Who did it: the person, or another business using a published assistant. */
  source: 'you' | 'other';
}

// ---------------------------------------------------------------------------------------------------------------
// Runs (DESIGN §9)

export interface StartRunBody {
  message: string;
  history?: { role: 'user' | 'agent'; text: string }[];
}

/** Response of POST /api/agents/[id]/runs. `reused` is true when the Idempotency-Key was seen before. */
export interface StartRunResponse {
  runId: string;
  reused: boolean;
}

/** A message waiting to be sent after Home hands off to the chat page (kept in sessionStorage). */
export interface PendingAsk {
  assistantId: string;
  message: string;
  /** The idempotency key; reused on reload so the message is sent once. */
  key: string;
  createdAt: string;
}
