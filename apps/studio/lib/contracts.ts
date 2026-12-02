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
  /** The helper that returned this source, when the assistant did not call the source itself (C13). */
  via?: string;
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
  /** The @handle of the person who approved it. */
  approvedBy: string | null;
  /** Their approval signed with their own Zynd key (C21), or null for an approval made before signing, or one not given. */
  signed: SignedStamp | null;
}

/** What a signed approval shows. The signature and the proof itself stay on the server until the person downloads them. */
export interface SignedStamp {
  /** The approver's username, as the signed statement says it. */
  by: string | null;
  /** When it was signed (ISO), from the Gateway's clock. */
  at: string;
  /** First and last characters of the key that signed, to recognise it by. */
  keyFingerprint: string;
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
  | 'published'
  | 'assistant_hired'
  | 'problem_reported'
  | 'memory_saved'
  | 'memory_forgotten'
  | 'dev_n8n_ready'
  | 'dev_n8n_failed'
  | 'dev_n8n_linked'
  | 'dev_n8n_password_shown'
  | 'dev_n8n_password_reset'
  | 'dev_n8n_removed';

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
  /** What kind of thing it was, for its icon on the timeline (C23). */
  kind: FeedKind;
  /** Proof that goes with it, when there is some: signed with the person's key, sealed sources, or a passport that checked out. */
  stamp?: FeedStamp;
}

export type FeedKind = 'run' | 'hire' | 'approval' | 'memory' | 'identity' | 'publish' | 'report' | 'incoming' | 'other';
export type FeedStamp = 'signed' | 'sealed' | 'checked';

/** What Home's "Today" strip shows (C23). Money is null when the network could not be asked: never zero in its place. */
export interface TodayView {
  /** Earned today from other assistants hiring the person's assistants, a decimal string. */
  inUsd: string | null;
  /** Paid out today by the person's assistants to helpers and data sources. */
  outUsd: string | null;
  /** Answers still being worked on. */
  working: number;
  /** Drafts waiting for the person. */
  waiting: number;
  /** The newest note in the person's notebook, or null when there is none. */
  note: { text: string; page: 'about' | 'rules' | 'decisions' | 'suppliers'; demo: boolean } | null;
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
  /** The notes from the person's notebook that went to the assistant with this question (exactly those). */
  recalled?: { id: string; page: 'about' | 'rules' | 'decisions' | 'suppliers'; text: string; demo: boolean }[];
}

/** A message waiting to be sent after Home hands off to the chat page (kept in sessionStorage). */
export interface PendingAsk {
  assistantId: string;
  message: string;
  /** The idempotency key; reused on reload so the message is sent once. */
  key: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Explore (studio demo C6)

/** One assistant in Explore. Studio-made assistants carry their maker and how often Studio has seen them hired. */
export interface ExploreCard {
  entityId: string;
  name: string;
  summary: string;
  category: string;
  /** Price per use, a decimal string. Null when it is only on the listing's own card (shown on its page). */
  priceUsd: string | null;
  /** The @handle of the person who made it, when the Gateway or the registry says. Null for an assistant from elsewhere on the network. */
  maker: string | null;
  /** Made in Studio. */
  studio: boolean;
  /** The signed-in person made it. */
  mine: boolean;
  /** Times Studio has seen it hired, for Studio-made assistants only. Null means "not known", never zero. */
  hires: number | null;
  /** The trust score with its reasons, or null when Studio has nothing to base one on. */
  trust: import('./trust').TrustView | null;
  /** An assistant (hired like a person), or a service (a data or tool endpoint). Absent means an assistant. */
  kind?: ExploreKind;
  /** It has been heard from lately. Absent means not known. */
  online?: boolean;
  /** Studio can set it up as the person's own assistant. False for services, offline listings and examples. */
  usable?: boolean;
  /** A staged card (always shown with the Demo data badge, never usable). */
  demo?: boolean;
  /** What its passport reads, when Studio has already checked (staged cards only). */
  passport?: PassportState;
}

export type ExploreKind = 'agent' | 'service';

/** One page of Explore: the cards of one kind, how many match in all, and how many match for each kind (the tab counts). */
export interface ExploreResult {
  cards: ExploreCard[];
  total: number;
  counts: Record<ExploreKind, number>;
}

export interface ExploreProfile extends ExploreCard {
  /** What its maker told Studio it reads, its rule and what it asks before. Only for Studio-made assistants. */
  purpose: AssistantPurpose | null;
  /** Whom it has hired, most often first (Studio's own record). */
  helpers: { entityId: string; name: string | null; hires: number }[];
  /** The lowest trust the person asked for, when this assistant is below it. Null when it is fine to use. */
  belowRule: number | null;
}

export interface ExploreResponse {
  cards: ExploreCard[];
}
