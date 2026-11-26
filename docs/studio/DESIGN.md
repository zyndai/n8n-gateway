# Zynd Studio — Guided experience technical design

26 November 2026 · implements [PRD.md](PRD.md) · look and components in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)
Shared types: `apps/studio/lib/contracts.ts` · fixtures: `apps/studio/test/fixtures/contracts/`

---

## 1. Architecture

```
Browser ── Google (zynd.ai Supabase, sign-in only)
  │
  ▼
apps/studio (Next.js 16, one container)
  ├─ Studio store ─────────► SQLite file  (/data/studio.db, node:sqlite)     ← NEW, Studio-only state
  ├─ Onboarding ──────────► Gateway /internal/v1/provision (service token)   GET lookup NEW
  ├─ Passports ───────────► Gateway /internal/v1/identity/verify,
  │                         /internal/v1/listings/:id/identity/verify (session JWT)   NEW
  │                           └─► AgentDNS registry: GET developers / handles / entities
  ├─ Balances ────────────► Gateway /internal/v1/wallet (session JWT)        existing
  ├─ Builder, chat runs ──► n8n (REST + MCP, guarded)                        existing
  │                           └─► Gateway /n8n/v1/airnode/call ─► AirnodeHub (AeroDataBox)   path URLs NEW
  └─ Publish ─────────────► Gateway listings activate → registry             existing
```

**Rules**

- **No writes to the shared database.** The Gateway's Postgres is the shared Supabase database. Nothing new is written there and there are no migrations. Every new Gateway route only reads (`developer_keys`, `n8n_listing`, `n8n_agent_wallet`) or calls the registry or AirnodeHub.
- **Studio-only state goes in Studio's SQLite**: experience, onboarding stage, typed name, identity-check history, assistant purpose, review inbox, activity and idempotency keys.
- **Unchanged:** Supabase stays sign-in only. Chats stay in the browser (`studio.chat.<listingId>`).

## 2. Sign-in and onboarding

### 2.1 State machine (per Supabase user id, in `account`)

```
          (no row)
             │ first visit after Google
             ▼
          choose ──── Developer ──► experience=developer, stage=done ──► /developer (preview only, never provisioned)
             │
          Guided
             │  Gateway lookup (GET /internal/v1/provision/:userId)
             ├── existing developer with handle ──► stage=done (name, handle copied) ─► prepare workspace ─► /home
             ▼
           name ──Continue(name)──► claiming ──provision ok──► claimed ──key+credential ok──► done ─► /home
             ▲                         │                          │
             └──── registry outage ────┘            credential failure: stays claimed, "Finishing setup… Try again"
```

| Stage | Meaning | Route on sign-in or `/auth/setup` |
| --- | --- | --- |
| `choose` | Signed in, no experience yet | `/welcome` |
| `name` | Guided, name not submitted, or the last claim failed before provisioning | `/welcome/name` |
| `claiming` | Name submitted, provisioning in flight or interrupted | `/welcome/name` (resumes the claim automatically) |
| `claimed` | Handle claimed; API key or n8n credential not ready | `/welcome/name` (resumes "Getting your workspace ready") |
| `done` | Ready | Guided: run `setupUser` (idempotent), seal the cookie, go to `next` or `/home`. Developer: `/developer` |

**Invariant:** `gateway.provision` is never called while the experience is null or `developer`. Provisioning happens only from `POST /api/onboarding/name`, or as the idempotent recovery for `guided` at `claimed` or `done`.

### 2.2 Idempotency and recovery

- **The Gateway** reuses a developer by Supabase user id (`ProvisionService`, with per-user chaining). The handle is claimed once (`setUsername` only sets it while it is NULL).
- **Studio** dedupes concurrent setup per user (`setup.ts` in-flight map). It also writes the stage before and after each step, so a reload, double click or process restart resumes at the stored stage.
- **`setupUser` is split** into:
  - `claimIdentity(deps, user)`, which provisions and returns the developer and handle;
  - `prepareWorkspace(deps, session)`, which handles the API key and n8n credential, and is itself idempotent by credential name.
  
  `setupUser` stays as `claimIdentity` then `prepareWorkspace`, for recovery.
- **An existing user** (a Gateway row with a handle) who chooses Guided gets `display_name = dev.name` and goes straight to `done`. Their stored Gateway name is never changed.

### 2.3 Session

- The Studio cookie stays `{uid, did, handle, name, email}`. It is sealed only at stage `done` for guided accounts. `name` is the account's `display_name`.
- `requireSession()` behaves as today: a Supabase user without a valid cookie is sent to `/auth/setup`, which now routes by stage (table above).
- Pages outside `(app)` (`/welcome*`, `/developer`) need only a Supabase user, through `requireUser()`.

### 2.4 Mode gate

`apiSession()` (`lib/api.ts`) reads `account` for `session.uid`. Unless `experience === 'guided' && stage === 'done'`, it answers **403 `{ "error": "mode" }`**.

- Every route under `/api/agents/**`, `/api/inbox/**`, `/api/identity/**` and `/api/balances` goes through it.
- `(app)/layout.tsx` does the same check for pages and redirects to `/auth/setup`.

The experience is a preference. Ownership is still checked separately on every resource (`AgentService.load`, Gateway scoping by developer id).

## 3. Studio store (SQLite)

- **Engine.** Node's built-in `node:sqlite` (`DatabaseSync`), so there is no native dependency. The Studio image needs Node ≥ 22.13 (`node:22-alpine` qualifies).
- **File.** `STUDIO_DB_PATH`, default `./data/studio.db`; `/data/studio.db` in the container on the `studio-data` volume; `:memory:` in tests. `PRAGMA journal_mode=WAL; foreign_keys=ON; busy_timeout=3000`.
- **Migrations.** Ordered SQL strings in `lib/store/migrations.ts`, applied in one transaction each, with the version in `PRAGMA user_version`.
- **Single process.** Studio runs as one container. Writes are synchronous and small.
- **Backup.** The runbook adds a nightly `sqlite3 /data/studio.db ".backup …"`. Losing the file only loses Studio-side history: identities, agents and balances live in the Gateway and on the chain.

```sql
-- v1
CREATE TABLE account (
  user_id       TEXT PRIMARY KEY,                 -- Supabase user id
  experience    TEXT CHECK (experience IN ('guided','developer')),
  stage         TEXT NOT NULL DEFAULT 'choose' CHECK (stage IN ('choose','name','claiming','claimed','done')),
  display_name  TEXT,
  developer_id  TEXT,                             -- zns:dev:… once claimed
  handle        TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE identity_check (
  user_id       TEXT NOT NULL,
  subject_type  TEXT NOT NULL CHECK (subject_type IN ('owner','agent')),
  subject_id    TEXT NOT NULL,                    -- developer id or listing id
  status        TEXT NOT NULL CHECK (status IN ('verified','failed','unavailable')),
  reason        TEXT,                             -- e.g. not_published, key_mismatch
  checks        TEXT NOT NULL,                    -- JSON [{name, ok}]
  checked_at    TEXT NOT NULL,
  PRIMARY KEY (user_id, subject_type, subject_id) -- last result only
);

CREATE TABLE assistant (
  listing_id    TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  reads         TEXT,                             -- "Flight status from AirnodeHub"
  rule          TEXT,                             -- "Flag a delay over 30 minutes or a cancellation"
  asks_before   TEXT,                             -- "Sending an update to a client"; NULL = no approval step
  updated_at    TEXT NOT NULL
);

CREATE TABLE inbox_item (
  id            TEXT PRIMARY KEY,                 -- uuid
  user_id       TEXT NOT NULL,
  listing_id    TEXT NOT NULL,
  run_id        TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('review','held')),
  state         TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','approved','dismissed')),
  title         TEXT NOT NULL,                    -- short, from the question ("BA 117 on 7 Jul")
  reason        TEXT NOT NULL,                    -- plain reason code (see §8.3)
  draft         TEXT NOT NULL,                    -- the assistant's answer / draft update
  receipts      TEXT NOT NULL,                    -- JSON SourceReceipt[]
  created_at    TEXT NOT NULL,
  resolved_at   TEXT,
  UNIQUE (user_id, run_id)
);
CREATE INDEX inbox_open ON inbox_item (user_id, state, created_at DESC);

CREATE TABLE activity (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       TEXT NOT NULL,
  type          TEXT NOT NULL,                    -- ActivityType (contracts.ts)
  listing_id    TEXT,
  at            TEXT NOT NULL,
  props         TEXT NOT NULL DEFAULT '{}'        -- JSON, never names / prompts / traveller data
);
CREATE INDEX activity_recent ON activity (user_id, at DESC);

CREATE TABLE run_request (
  user_id       TEXT NOT NULL,
  idem_key      TEXT NOT NULL,                    -- client uuid per message
  listing_id    TEXT NOT NULL,
  run_id        TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  PRIMARY KEY (user_id, idem_key)
);
```

Rows older than 30 days in `run_request` are pruned on start.

## 4. API contracts

All Studio routes:

- answer JSON;
- refuse a cross-origin or non-JSON write (`lib/api-guard.ts`);
- turn errors into `{ "error": <code> }` with a plain message through `apiMessage`.

Types are in `lib/contracts.ts`.

### 4.1 Studio: onboarding (Supabase user required; no Studio cookie yet)

| Method and path | Body | Response |
| --- | --- | --- |
| `GET /api/onboarding` | none | `200 AccountProfile` |
| `POST /api/onboarding/experience` | `{ experience: 'guided' \| 'developer' }` | `200 { profile: AccountProfile, next: '/welcome/name' \| '/home' \| '/developer' }`. Allowed only at stage `choose` (otherwise `409 already_chosen`). |
| `POST /api/onboarding/name` | `{ name: string }` (1–100 characters after trimming) | `200 { profile, next: '/home' }`. Errors: `409 wrong_stage`, `502 registry` (stage back to `name`, name kept), `502 workspace` (stage `claimed`, handle in the profile). |

### 4.2 Studio: identity (guided, done)

| Method and path | Response |
| --- | --- |
| `POST /api/identity/verify` | `200 IdentityResult` for the owner. Saved in `identity_check`. |
| `GET /api/identity` | `200 { owner: IdentityResult \| null, agents: Record<listingId, IdentityResult> }`, the last results |
| `POST /api/agents/[id]/identity` | `200 IdentityResult` for that assistant (`404` if not the person's) |

### 4.3 Studio: balances, inbox, runs

| Method and path | Body or query | Response |
| --- | --- | --- |
| `GET /api/balances` | `?fresh=1` skips Studio's cache | `200 BalanceView` |
| `GET /api/inbox` | `?state=open\|all` | `200 { items: InboxItem[] }` |
| `POST /api/inbox/[id]/approve` | none | `200 InboxItem` (state approved); writes the `review_approved` activity |
| `POST /api/inbox/[id]/dismiss` | none | `200 InboxItem` (state dismissed) |
| `GET /api/activity` | `?limit=20` | `200 { items: ActivityItemView[] }`. Merges `activity` rows and Gateway tasks. |
| `POST /api/agents/[id]/runs` | header `Idempotency-Key: <uuid>`; body `{ message, history? }` | `202 { runId, reused: boolean }`. The same key returns the same run. |
| `GET /api/agents/[id]/runs/[runId]` | none | `200 { status, answer?, helpers, costUsd, calls, receipts: SourceReceipt[], inboxItemId?, errorKind? }` |

### 4.4 Gateway: new routes (read-only against the database)

| Method and path | Auth | Response |
| --- | --- | --- |
| `GET /internal/v1/provision/:userId` | service token | `200 { developerId, handle, name }` or `404` |
| `POST /internal/v1/identity/verify` | session JWT (`sub` = developer) | `200 IdentityResult` (owner) |
| `POST /internal/v1/listings/:id/identity/verify` | session JWT, owned listing | `200 IdentityResult` (agent) |

The verify routes are rate-limited to 10 a minute per developer. Registry calls have a 5-second timeout.

## 5. Identity verification

The registry's `POST /v1/handles/{h}/verify` with method `github` records a claim without checking anything (`agent-dns` `handleVerifyHandle`). Its `verified` flag is **ignored**. Verification is done by the Gateway from cryptographic facts.

### 5.1 Owner (`IdentityProof.verifyOwner(developerId)`)

| # | Check | Source |
| --- | --- | --- |
| 1 | `registry_key_binds_id`: the registry developer record's `public_key` hashes to the id: `"zns:dev:" + hex(sha256(pub)[:16]) === developerId` | `GET /v1/developers/{id}` |
| 2 | `handle_resolves`: `GET /v1/handles/{username}` returns `developer_id === developerId`, and `username` is this account's handle | registry plus `developer_keys.username` |
| 3 | `stored_key_matches`: the decrypted developer key's public half equals `developer_keys.public_key` and the registry key | `IdentityService.loadDeveloperKeypair` |
| 4 | `live_signature`: sign a fresh 32-byte nonce, `"ZYND-OWNER-PROOF-v1\n" + nonce + "\n" + developerId + "\n" + iso_now`, with the developer key, then verify it with the **registry's** public key | `withDeveloperKeypair`, `ed25519.verify` from `@noble/curves` (already used by the Gateway) |

Outcomes:

- **verified**: all four pass.
- **failed**: any check fails. The `reason` is the first failing check.
- **unavailable**: the registry times out or returns 5xx. The check is not counted as failed.

### 5.2 Agent (`IdentityProof.verifyAgent(developerId, listingId)`)

1. `listing.developerId !== developerId` → `404`.
2. `listing.entityId == null` (a draft) → **failed, reason `not_published`**. The result carries `subject.draftId = listingId`.
3. Otherwise:

| # | Check |
| --- | --- |
| a | `registry_entity_key`: `GET /v1/entities/{entityId}` exists and its `public_key` equals the listing's derived public key |
| b | `id_derives_from_key`: `"zns:" + hex(sha256(pub)[:16]) === entityId` |
| c | `card_signature`: the card from `AgentCardService.build(entityId)` verifies. Recompute `protected + "." + JCS(card without signatures)`, Ed25519-verify it with the key in `kid`, and require `kid` to equal `x-zynd.publicKey`. |
| d | `owner_signed_agent`: the derivation proof verifies (`developer_signature` over `agentPub ‖ uint32be(entity_index)` with `developer_public_key`), and `developer_public_key` equals the owner's key |
| e | `registry_owner`: when the registry entity returns `developer_id`, it equals `developerId` (skipped if absent, never treated as passing by default) |

A shared `verifyDerivationProof` is ported from `agent-dns/internal/identity/identity.go`. Its test uses a vector generated by agent-dns.

### 5.3 Result shape

```ts
IdentityResult = {
  subject: { type: 'owner' | 'agent'; id: string; handle?: string; draftId?: string; networkId?: string };
  status: 'verified' | 'failed' | 'unavailable';
  reason?: 'not_published' | 'registry_key_mismatch' | 'handle_mismatch' | 'stored_key_mismatch'
         | 'signature_invalid' | 'card_signature_invalid' | 'owner_proof_invalid' | 'registry_owner_mismatch'
         | 'not_registered' | 'registry_unavailable';
  checks: { name: string; ok: boolean }[];
  checkedAt: string;   // ISO
}
```

The evidence the UI may show (collapsed): Zynd ID, network ID, key fingerprint (first and last 6 characters) and check names. Private keys, nonces and signatures never leave the Gateway.

## 6. Balances

- **Source.** `GET /internal/v1/wallet` returns `payer` and `payerBalanceUsd` (the owner) and `listings[] {listingId, address, balanceUsd}`. `null` means the chain could not be read.
- **Studio read model.** `readBalances(session)` returns `BalanceView`:
  - `you: BalanceAmount` and `byAssistant: Record<listingId, BalanceAmount>`;
  - each `BalanceAmount` is `{ usd: string | null, state: 'ok' | 'unavailable' | 'none', readAt }`.
  
  `state: 'none'` means the assistant has no wallet yet.
- **Caching.** Studio caches per owner for 15 s (existing `listAgents` memory). The Gateway's `UsdBalanceReader` caches per address for 10 s. `?fresh=1` skips Studio's cache only.
- **Formatting at the edge.** `formatUsd('0')` renders `$0.00`; amounts below $0.01 use 4 decimals; `null` renders the unavailable copy, **never** `$0.00`.
- **Token.** The Gateway reads balances in `X402_ASSET`. It must be aUSD (`0xbeA34973e5f67F18F656A2C6070C64326C791808`, 6 decimals, `eip155:84532`). `docker-compose.yml` currently defaults it to USDC; the default changes to aUSD, and the server `.env` is confirmed.
- **Who pays.** Studio assistants pay AirnodeHub and helpers **from their own balance** (`policy.ts` `checkPayment`). "Your balance" is the owner's, shown for information, and is not used by guided assistants in this delivery.

## 7. AirnodeHub flight source

### 7.1 Path-based listings

AirnodeHub now serves listings under one host, e.g. `https://airnodes.api3.org/aerodatabox/` (GET for documentation, POST to perform). Today three places accept only `https://airnode-*.fly.dev/`:

| Where | Change |
| --- | --- |
| Gateway `AirnodeClient.listingUrl()` | Accept `https://<host>/` for hosts matching `AIRNODE_HOST_PATTERN` **or** `https://airnodes.api3.org/<slug>/`, where `slug` matches `^[a-z0-9][a-z0-9-]{0,62}$` and nothing else follows (no query, fragment, port or user info). The canonical form keeps the path. `signerOf()` GETs that same URL; the POST goes to it too. |
| Gateway config | `AIRNODE_PATH_HOSTS` (default `airnodes.api3.org`), a comma-separated list of hosts that serve one-segment listings |
| n8n node `ZyndAirnode.node.ts` | `LISTING_URL` becomes `^https:\/\/[a-z0-9.-]+\/([a-z0-9][a-z0-9-]{0,62}\/)?$` |
| Studio `parseDataSources`, `policy.ts` | Keep `origin + pathname` (normalised to a trailing `/`); the policy compares full URLs |

### 7.2 Source entry (`AIRNODE_SOURCES` in `studio.env`)

```json
[{"name":"Flight status","listingUrl":"https://airnodes.api3.org/aerodatabox/","operation":"flightStatusOnDate",
  "what":"Live status of a flight on a given local date: scheduled, revised and actual times, status and when it was last updated.",
  "maxPriceUsd":"0.05","fields":"searchBy (use \"number\"), searchParam (flight number like BA117), dateLocal (YYYY-MM-DD)"}]
```

### 7.3 Response fields

The P6 spike replaces this section with a real recorded response. Known from the listing page:

- `attestation.timestamp` is the signing time, in Unix seconds;
- flight objects carry `lastUpdatedUtc`;
- status, and scheduled, revised and actual times, per leg.

Airports that AeroDataBox does not track live return scheduled times only. `airportFeedStatus` tells you this, and the receipt then says *Scheduled times only*.

## 8. Receipts and review

### 8.1 Receipt model (allow-list)

`lib/n8n/progress.ts` and `lib/n8n/runs.ts` read each `CUSTOM.zyndAirnodeTool` output and keep only:

```ts
SourceReceipt = {
  source: string;               // "Flight status" (our source name)
  provider: 'AirnodeHub';
  operation: string;            // flightStatusOnDate
  verified: boolean;            // verification.verified && requestHashMatches
  signedAt: string | null;      // attestation.timestamp → ISO
  dataUpdatedAt: string | null; // first lastUpdatedUtc found in data (depth ≤ 3), ISO
  checkedAt: string | null;     // n8n tool step startTime
  amountUsd: string | null;     // payment.amountUsd, null when free
  paidBy: 'assistant' | 'you' | 'unknown'; // payment.payer matched against /wallet addresses
  paymentRecorded: boolean;     // payment.transaction != null (hash itself never leaves the server)
  freshness: 'current' | 'stale' | 'unverified';
}
```

Raw `data`, parameters, signer addresses, transaction hashes and request hashes are never sent to the browser.

### 8.2 Freshness

| Result | When |
| --- | --- |
| `unverified` | `verified` is false |
| `stale` | `signedAt` is older than **30 min** at read time, or `dataUpdatedAt` is older than **`FLIGHT_STALE_MINUTES`** (default 180; set from the spike) |
| `current` | otherwise |

### 8.3 Inbox items

When `GET /runs/[runId]` first sees `status: success`:

1. If any receipt is `stale` or `unverified`, insert `kind: 'held'` with reason `stale_source` or `unverified_source`.
2. Otherwise, if `assistant.asks_before` is set, insert `kind: 'review'` with reason `asks_before`.
3. `UNIQUE (user_id, run_id)` makes repeated polls insert once. The response carries `inboxItemId`.

**Approve** sets `state: 'approved'`. The UI says *Approved — not sent. Sending isn't switched on.* **Dismiss** sets `state: 'dismissed'`. Both write an activity row.

## 9. Charge safety

- **One key per message.** The client makes a UUID per user message (Home composer or chat page) and sends it as `Idempotency-Key`.
- **Reuse.** `POST /runs` looks up `run_request (user_id, idem_key)`. If found, it returns `{ runId, reused: true }` without starting a new run.
- **Home hand-off.** The Home composer stores `{listingId, message, key}` in `sessionStorage`, then navigates. The chat page consumes it once; a reload reuses the same key.
- **Polling never pays.** Polling reads an n8n execution; only `POST /runs` starts one.
- **The composer** disables Send while a run for that thread is pending.
- **Remaining risk (accepted).** n8n's AI step can call the same tool twice within one run. This is bounded by the per-call cap ($0.05), the agent's own balance and the API key's spend cap.

## 10. Threads and @ routing

- **Storage.** One thread per assistant in `localStorage` `studio.chat.<listingId>` (unchanged), holding the last 30 turns. `ChatTurn` gains `receipts?` and `inboxItemId?`.
- **The picker** lists `listAgents(session)` with readiness:
  - `ready` when the agent has a workflow and is not paused;
  - `paused`;
  - `unfinished` when it has no workflow.
  
  Only `ready` can be picked.
- **Navigation.** `/chat/[id]` loads that assistant through `AgentService.load` (ownership); a 404 is shown as "not found". Picking another assistant navigates there.
- **Context.** History sent with a run comes only from that assistant's own thread: the last 4 turns, as today (`composeRequest`).

## 11. Activity and metrics

`activity.type` is one of:

- `experience_selected`
- `claim_succeeded`, `claim_failed`
- `workspace_ready`
- `owner_verify`
- `agent_verify`
- `assistant_created`
- `build_completed`
- `run_completed`
- `first_run`
- `receipt_opened`
- `review_created`, `review_approved`, `review_dismissed`
- `published`

`props` holds only ids, statuses and amounts.

Each write also logs one line: `{"event":"studio.activity","type":…,"at":…}`.

`npm run metrics -w apps/studio` reads the database and prints the funnel, with denominators:

- guided accounts;
- claimed;
- built;
- first run within one day;
- repeat run.

**Recent activity on Home** merges the `activity` rows (newest 20) with Gateway tasks (`listTasks()` across agents: *Used by another business*).

## 12. Failure modes

| Failure | Effect | What the person sees |
| --- | --- | --- |
| Registry down during the claim | Stage stays `name`, name kept | *We couldn't reach the network. Try again.* |
| Registry down during verify | `unavailable`, not stored as failed | *Couldn't check right now. Try again.* |
| n8n credential creation fails | Stage `claimed` | Handle shown; *Finishing setup… Try again* |
| Chain RPC down | Balance `unavailable` | *Couldn't load right now* plus **Refresh**; never $0.00 |
| AirnodeHub down or 5xx | Tool error; the AI may answer without data | No receipt; the answer states it could not check |
| AirnodeHub signature fails | `failIfUnverified` stops the tool | Run error, or a `held` item if the AI still answered |
| Stale data | Receipt `stale` | **Held** item; update held |
| OpenAI down | Builder or run error | Existing plain errors |
| SQLite file missing or corrupt | Studio refuses to start the store | Error page; the runbook restores from backup |

## 13. Security and privacy review

- **Gateway routes.** The new routes are scoped by the JWT `sub` (the developer) or the service token. The listing verify route checks ownership before any registry call.
- **Secrets stay in the Gateway.** No private key, nonce, signature, address or hash crosses to Studio, except the key fingerprint for display.
- **SQLite** holds no secrets. The display name and draft text are personal data, so the file is kept at mode 600 on its own volume and backed up with the same care.
- **Analytics props** exclude names, prompts and traveller data, and a unit test asserts this.
- **Developer mode** cannot reach any write or verify route (the mode gate).

## 14. Deployment changes

- `docker-compose.yml`:
  - the `studio` service gets volume `studio-data:/data` and `STUDIO_DB_PATH=/data/studio.db`;
  - `STUDIO_AIRNODE_SOURCES` gains the AeroDataBox entry;
  - the gateway's `X402_ASSET` default becomes aUSD, and `AIRNODE_PATH_HOSTS` is added.
- `Dockerfile`, `studio` stage: `RUN mkdir -p /data && chown node:node /data`.
- `apps/studio/package.json`: `engines.node` set to `>=22.13`.
- `.gitignore`: `apps/studio/data/`.
- `docs/RUNBOOK.md`: SQLite backup and restore.

## 15. As built (26 November 2026)

Where the build differs from, or adds to, the sections above:

- **Schema (§3).** `account` also holds `returning_user` (the person already had a username); `identity_check` keeps the whole result as JSON in `result`; `inbox_item` keeps `assistant_name`; `run_request` has `finished_at`, so a run is counted once. (`returning` is a reserved word in SQLite.)
- **Choosing again (§4.1).** Repeating the **same** choice returns where the person stands (a double click or reload is not an error); only a **different** choice answers `409 already_chosen`. A lookup that cannot reach the Gateway leaves the account at `choose` and answers `502 registry`.
- **Done accounts.** A repeat of the name request for a guided account that is done returns the stored owner and handle without calling the Gateway.
- **Gateway (§4.4, §5).** `GET /internal/v1/provision/:userId` answers 404 for a user with no developer **or no handle**. Verification limits: 10 a minute per developer (`RateLimiter`), registry calls 5 s. The derivation-proof check is tested against the SDK vectors in `test/fixtures/sdk-vectors.json` (byte-compatible with agent-dns, which could not be run here). Studio maps a 429 to `rate-limited`.
- **Runs (§4.3, §9).** `Idempotency-Key` is **required** (8 to 100 letters, digits, `-`, `_`). The key is claimed in the store before anything starts (`begin`), completed with the run id, and abandoned if the start fails, so two requests with one key cannot both start a run; a start left pending for over two minutes can be taken over. A new error code `busy` (409) is used when another request holds the key. A key used for one assistant cannot reach another. The browser keeps the run in flight in `sessionStorage` (`studio.run.<id>`) so a reload **resumes the same run** instead of asking again.
- **Receipts (§8).** `RunView.receipts` is built in the agent service (payer mapped to "assistant" or "you", then dropped); `lib/n8n/receipts.ts` is an allow-list. The stale window is `FLIGHT_STALE_MINUTES` (default 180); the response fixture is still the P0 illustration until the paid spike is run.
- **Inbox (§8.3).** Held items are offered **Dismiss** only. The creation of an item and the counting of a run happen the first time a finished run is read; reading again changes nothing.
- **Builder (R6).** `update_preview` takes `reads`, `rule` and `asks_before` (120 characters each, one plain line); they are kept per assistant in the store and shown on the preview card.
- **Routes (PRD §5).** Added `/review` (the whole inbox), `/activity` and `/settings`; `GET /api/activity` merges our events with Gateway tasks and `POST /api/activity` accepts only `receipt_opened`. The sidebar's "Settings" item and the profile menu both open `/settings`.
- **Words.** The guided screens say "assistant". "Preview listing" in PRD §5 reads **"See how it will look"** on screen, because "listing" is on the banned-word list (DESIGN_SYSTEM §5).
- **Share preview (R7).** The example answer is always the **labelled example**, never the last approved answer: an approved answer can hold a client's details, and the preview must show none (PRD R7 acceptance).
- **Preview mode.** `getStore()` is an in-memory store seeded with a sample Flight Watch and four inbox items; nothing is written to disk and no sample reaches a real store.
- **Compose and image.** `studio-data:/data` volume, `STUDIO_DB_PATH=/data/studio.db`, `FLIGHT_STALE_MINUTES`; the gateway's `X402_ASSET` default in `docker-compose.yml` and `.env.example` is aUSD, with the token's own EIP-712 name ("AirnodeHub USD") and version (1), read from the token on Base Sepolia. `deploy.sh` mounts the same volume.
- **Restyle (built, uncommitted).** Neutral look, top toolbar, Home Chat / Overview modes (one server render, view in `?view=overview`), sample analytics in Overview, `/activity` redirects to it, `lucide-react` replaced by Hugeicons. See [RESTYLE.md](RESTYLE.md).
