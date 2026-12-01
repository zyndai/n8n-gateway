# Studio demo changes

1 Dec 2026 · **Phases 1 and 2 are built and tested locally. The live steps (R1, R2, building Supplier Shield, and staging the demo notes) still wait on decisions D1, D3 and D7.**

## What this is

The build list for the non-technical Studio demo. Two accounts take part: Priya publishes **Supplier Shield**, an assistant that hires other assistants and compares what they say, and Sam finds it, trusts it, pays for it and lets it remember.

The work is split into three phases, one file each:

| Phase | Goal | Changes | Size (rough) | File |
| --- | --- | --- | --- | --- |
| 1. On stage | Flow A (maker and buyer, about 9 min) runs live from two accounts | C1–C9, plus rehearsals R1 and R2 | 16–23 working days | [PHASE_1.md](PHASE_1.md) |
| 2. Credibility | Flows B (impostor), C (it remembers) and E (maker gets paid) hold up to questions | C10–C18 | 14–19 working days | [PHASE_2.md](PHASE_2.md) |
| 3. After the demo | Staged parts become real | C19–C23 | each needs its own plan | [PHASE_3.md](PHASE_3.md) |

Sizes are one person's effort, added up from rough guesses (S under a day, M two to three days, L more than a week). They are not measured.

The concept mockups and the five demo flows are on the **Studio Demo Proposals** page (https://claude.ai/artifact/Eq1LAeGD4Ypi8oXDrUho21). The same change list, with a route map and filters, is on **Studio Demo Changes** (https://claude.ai/artifact/E3MLMK6cuARro13XKCoNZg). Both pages are private until the owner shares them.

## Build notes (1 Dec 2026)

Phase 1 (C1 to C9) and Phase 2 (C10 to C18) are written, with tests, and pass: Studio 761 tests, typecheck, lint and `next build`; Gateway 484 tests and typecheck; 75 Storybook stories with the accessibility check. Nothing was run against the live server, and no paid step was taken. What differs from the plan, and what the code showed:

- **Migrations.** v2 also adds `assistant.entity_id` (so Explore can say who made an assistant). v3 also adds `account.min_trust` (the "trust 70 or more" rule).
- **C13: the showcase helpers cannot be re-checked yet.** Their recorded output (`n8n/procurement-desk/preview/fixture-approve.json`) lists each source with its label, signer and the helper's own verdict, but not the signed answer (no signature, timestamp or data) and not the listing address or parameters. Studio cannot re-check what it cannot see, so those facts read "from Counterparty Check" with no seal. The Gateway route and Studio's side are built and tested for a helper that returns each source as `{ label, listingUrl, operation, parameters, attestation }`; a tampered one fails and holds the draft.
- **C14.** The Gateway route takes `{ entityId, card }`: Studio fetches the public card with its existing limits and the Gateway ties it back to the registry. An outage reads "couldn't check", never "failed". The Story shows "Passport checked" after the run; refusing before paying is still C20.
- **C6.** The profile shows the maker's own "what it looks at / its rule / asks before" instead of a labelled sample. "Hired N times" is Studio's own record of hires it saw, labelled that way.
- **C7.** The first question is the test, and the mandate (C11) is signed before it rather than after, so the daily allowance covers it. A trust rule is checked before anything is made.
- **C8.** Sam's map is per answer. Priya's side is her day: what came in (Gateway analytics) and what she paid on (her outbound tasks), not a per-hire split.
- **C10.** Trust shows on Explore cards, the profile and the passport back. Story lines do not show it yet.
- **C16.** Studio now works the suggested price out itself; the model's own number is ignored.
- **C17.** "How it's built" reuses the read Studio already makes of an assistant's steps, not a new n8n REST call.
- **C18.** The developer door is named "Build in n8n", so the plain-words test has one named exception for that title.
- **Not built:** staged "earnings total" (the coin reads real figures), C19 to C23 (Phase 3).

## Not done (as of 1 Dec 2026)

Mark each off here when it happens.

- [ ] **Deploy the Gateway** with `POST /internal/v1/identity/verify-entity` and `POST /internal/v1/attestations/verify`. Until then, passport checks of other assistants and seals on helpers' facts have nothing to call.
- [ ] **R1** two-account hire rehearsal (paid, needs D7). Registry delay and what the helpers return are still unmeasured.
- [ ] **Build Supplier Shield** by chat and publish it (paid, needs D1 and D7).
- [ ] **R2** Flow A rehearsals, twice in a row (paid, needs D7). The rehearsal log in `docs/STUDIO_DEMO.md` is empty.
- [ ] **Rehearse Flows B, C and E** (paid, needs D7).
- [ ] **Run `demo:seed`** on the real database if D3 and D4 are approved. It takes the two account handles.
- [ ] **Look at it live**: nothing has been seen in a real browser signed in to the live server (the Storybook check covers components only), including 390 px wide.
- [ ] **Replace the hand-written Story fixtures** (`apps/studio/test/fixtures/net-calls.ts`) with events recorded from a real run.
- [ ] **Seals on hired helpers' facts** need the showcase helpers to return each source's signed answer (see Build notes).
- [ ] **Trust on Story lines** (C10).
- [ ] **A staged "earnings total"** (C9): not built; the earnings figure is always the real one.
- **Phase 3 (C19 to C23)**: implementation and local verification are recorded in [Phase 3](PHASE_3.md). C22 Zynd Cards sync still needs a supported integration.

## Where Flow A needs changes

| # | Screen | Who | Phase 1 | Phase 2 | Phase 3 |
| --- | --- | --- | --- | --- | --- |
| 0 | Rehearse and seed | — | R1, C9 | | |
| 1 | Sign-up | Priya | C1, C2 | C15 | |
| 2 | Build by chat | Priya | | C16 | |
| 3 | Publish | Priya | C1 | C15 | |
| 4 | Explore (new screen) | Sam | C6 | C10 | |
| 5 | Use it | Sam | C7 | C11 | |
| 6 | Story | Sam | C3 | C14 | C20 |
| 7 | Answer | Sam | C4 | C12, C13 | |
| 8 | Approve | Sam | C5 | | C21 |
| 9 | Money | Both | C8 | | |

## What the code corrected in the proposal

Reading the code showed seven places where the proposal promised more than Studio can do yet. The phase files build the honest version.

| The proposal showed | The code says | So the change is |
| --- | --- | --- |
| A mandate that "asks before paying any helper more than $0.50" | The real limits are $0.25 per hire and 3 hires per question, written into each workflow (`apps/studio/lib/builder/network.ts`). Nothing asks mid-run. | The mandate states the real limits and adds a daily cap Studio enforces before a run starts (C11). |
| A Story line: "Skipped one with a failed passport" | The AI picks whom to hire inside n8n. The Gateway can refuse before sending the request. | C20 checks passports for updated workflows and enforces the Studio trust rule for Studio-managed keys. The Story shows skipped hires and what they cost. |
| A seal on every fact, including a hired helper's | Receipts exist only for AirnodeHub sources the assistant called itself (`apps/studio/lib/n8n/receipts.ts`). A helper's facts arrive as text. | C13 re-checks the signed sources helpers return, using the Gateway's existing `verifyAttestation`. Until then they read "from Counterparty Check", with no seal. |
| Sam's money map showing Priya's earnings | Sam's run sees one payment: $0.25 to Supplier Shield. What Shield pays on lives in Priya's run. | Sam's map stops at Supplier Shield. The full split is drawn on Priya's side (C8). |
| Memory as a staged effect | `startRun` already sends chat history with each question (`apps/studio/lib/runs.ts`). Sending saved notes the same way is cheap and real. | C12 makes recall real, with seeded content. The mandate must say that notes reach the hired assistant's owner. |
| "Use it" goes straight to the chat | An assistant is ready only after a test answers. For Sam that test hires Supplier Shield once ($0.25). | C7 runs the test and shows its cost before Sam confirms. |
| Explore cards with use counts and makers for every agent | Registry search returns name, summary, category and price (`apps/studio/lib/registry.ts`). Use counts come from Gateway analytics, which cover the developer's own listings. | Studio-built assistants show maker and uses. Other agents show "On the Zynd network" (C6). |

## All changes

Columns after Size show where the work lands.

| ID | Change | Phase | Size | Screens | Studio server | Store | Builder | Gateway |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1 | Passport v2 | 1 | M | ● | | | | |
| C2 | Verify sequence and stamp | 1 | S | ● | | | | |
| C3 | Story view | 1 | M | ● | ● | | | |
| C4 | Answer card: verdict, findings, why | 1 | M | ● | ● | | ● | |
| C5 | Hold to approve and approval stamp | 1 | S | ● | ● | ● | | |
| C6 | Explore and assistant profile | 1 | M | ● | ● | | | |
| C7 | Use it | 1 | M | ● | ● | | ● | |
| C8 | Money map and earnings coin | 1 | M | ● | ● | | | |
| C9 | Demo pair, seed and Supplier Shield | 1 | M | | ● | ● | ● | |
| C10 | Trust score | 2 | M | ● | ● | ● | | |
| C11 | Mandate and daily allowance | 2 | M | ● | ● | ● | | |
| C12 | Notebook (memory) | 2 | M | ● | ● | ● | ● | |
| C13 | Seals on hired helpers' facts | 2 | M | ● | ● | | | ● |
| C14 | Passport check of hired agents | 2 | M | ● | ● | | | ● |
| C15 | Issuance and publish moments | 2 | S | ● | | | | |
| C16 | Builder cost and suggested price | 2 | S | ● | | | ● | |
| C17 | Under the hood | 2 | S | ● | ● | | | |
| C18 | Welcome doors | 2 | S | ● | | | | |
| C19 | Real trust score | 3 | L | | ● | ● | | ● |
| C20 | Refuse before paying | 3 | L | | | | ● | ● |
| C21 | Signed approvals and proof pack | 3 | L | ● | ● | | | ● |
| C22 | Notebook on the Zynd identity | 3 | L | | ● | ● | | |
| C23 | Home "Today" strip and activity timeline | 3 | M | ● | ● | | | |

## Store migrations v2 and v3

Two entries appended to `apps/studio/lib/store/migrations.ts`, one per phase. Released entries are never edited. Everything stays in Studio's own SQLite, with no writes to the shared Supabase database.

- **v2 (Phase 1, with C5):** two columns.
- **v3 (Phase 2, with the first of C10–C12):** three tables.

```sql
-- v2 (Phase 1)
ALTER TABLE inbox_item  ADD COLUMN approved_by TEXT;
ALTER TABLE run_request ADD COLUMN cost_micros INTEGER;

-- v3 (Phase 2)
CREATE TABLE mandate (
  user_id          TEXT NOT NULL,
  listing_id       TEXT NOT NULL,  -- the user's own assistant
  target_entity    TEXT NOT NULL,  -- whom it hires (zns: id)
  daily_cap_micros INTEGER NOT NULL,
  pages            TEXT NOT NULL DEFAULT '[]',
  state            TEXT NOT NULL DEFAULT 'active'
    CHECK (state IN ('active','paused','revoked')),
  signed_at        TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  PRIMARY KEY (user_id, listing_id)
);

CREATE TABLE memory_fact (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  page       TEXT NOT NULL
    CHECK (page IN ('about','rules','decisions','suppliers')),
  text       TEXT NOT NULL,
  source     TEXT NOT NULL,        -- 'you' or 'assistant:<listing id>'
  state      TEXT NOT NULL
    CHECK (state IN ('proposed','saved','forgotten')),
  demo       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX memory_user ON memory_fact (user_id, state, page);

CREATE TABLE trust_seed (
  entity_id TEXT PRIMARY KEY,
  factors   TEXT NOT NULL,         -- JSON: jobs, onTime, sealedShare, disputes, days
  demo      INTEGER NOT NULL DEFAULT 1
);
```

## New routes

Studio routes check the session the same way today's do. The two Gateway routes sit under `/internal/v1` (`src/routes/dashboard.ts`) and only read.

| Route | For | Change |
| --- | --- | --- |
| `GET /api/explore` | Cards, with optional search | C6 |
| `GET /api/explore/[entityId]` | Profile: card, passport, trust | C6 |
| `POST /api/explore/[entityId]/use` | Create the one-helper assistant and run its test | C7 |
| `GET /api/earnings?days=1` | The earnings coin | C8 |
| `GET, PATCH /api/mandates/[listingId]` | Read, pause, revoke | C11 |
| `GET, POST /api/notebook` | List notes, add a note | C12 |
| `PATCH, DELETE /api/notebook/[id]` | Save a proposal, forget a note | C12 |
| `POST /internal/v1/attestations/verify` | Gateway: check a helper's signed source | C13 |
| `POST /internal/v1/identity/verify-entity` | Gateway: check any agent's passport | C14 |

The existing `POST /api/inbox/[id]/approve` also starts saving who approved (C5).

## Rules every change follows

- **Staged data is always labelled.** Every staged value comes from a row with `demo = 1` or from `apps/studio/lib/demo.ts`, and renders with the Demo data badge. A test renders each staged component and fails if the badge is missing.
- **Plain words.** New strings go in `apps/studio/lib/copy.ts`, and `test/copy.test.ts` (which bans technical words) covers them. The word stays "assistant".
- **One look.** Tokens only, Inter and JetBrains Mono, no new gradients. The passport foil is the one exception, if D5 is yes, and `test/restyle-guard.test.ts` allow-lists it.
- **Motion** settles in about a second. Reduced motion shows final states, and no animation runs ahead of the data it shows.
- **Data.** No writes to the shared Supabase or dashboard database. Gateway changes are code only and read only.
- **Stories.** Every new component gets a Storybook story for each of its states.
- **Paid steps** (R1, R2, the C7 test, building Supplier Shield) wait for the owner's go-ahead.
- **Don't build Studio while its dev server runs.** `npm run build:studio` breaks a running `next dev`. Check first.

## Decision gates

The decisions are the ones on the proposal page. Only D1, D3 and D7 block Phase 1.

| ID | Decision | Holds up | If no answer, we build |
| --- | --- | --- | --- |
| D1 | Hero assistant: Supplier Shield or Trip Guardian | C9 | Supplier Shield |
| D2 | Trust: 0 to 100 with tiers, or a badge only | C10 | 0 to 100 with tiers |
| D3 | Staged notes, trust factors, earnings total and impostor card | C6, C9, C10, C12 | Nothing staged; those parts stay empty |
| D4 | Fictional Priya and Sam, or team members' accounts | C9 | Fictional names on two team Google accounts |
| D5 | Holographic foil on passports | C1 | A flat seal |
| D6 | Show "Under the hood" in the non-technical demo | C17 | Flow E only |
| D7 | Spend for rehearsals and test hires | R1, R2, C7, C9 | Nothing paid runs |

## Sources

Studio on branch `studio-mvp` at commit `18dc379` and the Gateway source in the same repository, read on 1 Dec 2026, plus the Zynd × AirnodeHub demo deck and showcase brief (Nov 2026). File paths are from the repository root.
