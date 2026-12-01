# Studio demo, Phase 2: credibility

1 Dec 2026 · Status: **C10 to C18 built and tested in code (the Phase 1 live exit gate has not been run); live rehearsal of Flows B, C and E not run** · Overview: [README.md](README.md)

## Goal

The demo holds up when someone asks "how do I know?". Assistants carry a trust score with reasons, Sam sets what Supplier Shield may do and spend, Sam's notebook shapes answers and only grows when Sam says so, and seals and passport checks reach the helpers Supplier Shield hires. This phase also adds the moments and polish for Flows B, C and E.

- **Flow B (the impostor):** a cheap agent with a failed passport and trust 12 can't be used from Explore. Supplier Shield hires the verified one, and a sanctioned wallet gets Stop.
- **Flow C (it remembers):** a week later, the notebook spots a changed wallet, and the re-check costs $0.03 instead of $0.25. Revoking the mandate cuts notebook access at once.
- **Flow E (maker gets paid):** Priya sees the cost, the suggested price and the earnings, and the trust score rises as jobs finish.

## Exit gate

- [ ] Flows B, C and E each run twice on the live server without touching n8n or a terminal — **not done**
- [ ] Trust scores, seeded notes and the impostor card always show the Demo data badge
- [ ] Studio and Gateway tests, lint, typecheck and builds pass; new components have Storybook stories

## Where it stands

| Step | State |
| --- | --- |
| C10 trust, C11 mandate, C12 notebook | Built, with tests and stories. Trust factors other than identity come from staged rows (Demo data) and appear only if the seed is run (D3) |
| C13 seals, C14 passport check | Gateway routes and Studio's side built and tested. **Finding:** the showcase helpers return a summary of their sources, not the signed answers, so their facts cannot be sealed until they return the signed answers (see README, Build notes) |
| C15 moments, C16 cost and price, C17 how it's built, C18 doors | Built, with tests and stories |
| Rehearse Flows B, C and E | **Not run.** Paid; waits for D7 |

## Not done in Phase 2

- **Live rehearsal of Flows B, C and E**: not run (paid, need D7).
- **C10**: trust does not show on Story lines. Factors other than identity are staged and exist only after `demo:seed`.
- **C11**: the allowance counts a run's cost when it is first read finished, so a run still in flight is not counted against the day.
- **C12**: not tried live (recall, the "Remember:" proposal and Forget need a real run).
- **C13**: **no seals on the showcase helpers' facts**: they return a summary of their sources, not the signed answers. The Gateway route is built but not deployed.
- **C14**: needs the deployed Gateway route. Refusing before paying is C20 (Phase 3).
- **C15, C16, C17, C18**: built and checked in Storybook and tests only, not seen live. C17 reuses the existing read of an assistant's steps instead of a new n8n REST call.

## Order

| Step | Changes | Note |
| --- | --- | --- |
| 1 | C10, C11, C12 | Migration v3 (the three tables) lands with the first of them |
| 2 | C13, C14 | The two Gateway routes; can be built in parallel with step 1 |
| 3 | C15, C16, C17, C18 | Moments and polish; reuse C1 and C2 |
| 4 | Rehearse Flows B, C and E | Paid (D7) |

---

## C10 Trust score

**Size** M · **Staged factors, real identity factor** · **Gated by** D2, D3

**Change**

- `lib/trust.ts`: the score is the sum of capped factor points. The caps are identity checks 25, owner verified 10, jobs completed 20, answered on time 15, share of sealed facts 10, disputes 10 and days on the network 10.
- Tiers: New (0–39), Building (40–69), Trusted (70–89), Proven (90–100).
- For now the factors come from `trust_seed` (Demo data). Only the identity factor comes from real checks. C19 replaces the seed with real data.
- `TrustRing` and `TrustChip` appear on the passport back, Explore cards, the profile and Story lines. Tapping a score opens its reasons.
- A Settings rule: "Only use assistants with trust 70 or more". It's enforced where Studio decides (Explore and Use it). Refusing at hire time is C20.

**Files**

- `apps/studio/lib/trust.ts` (new)
- `apps/studio/components/ds/trust.tsx` (new)
- `apps/studio/lib/store/migrations.ts` (`trust_seed`)
- `apps/studio/components/settings-panel.tsx`
- `apps/studio/components/explore-card.tsx`
- `apps/studio/components/ds/passport.tsx` (back side)
- `apps/studio/test/trust.test.ts` (new)

**Done when**

- [ ] Tests cover the tier edges: 39/40, 69/70 and 89/90
- [ ] Every factor has a plain reason line
- [ ] Seeded scores always carry the Demo data badge

---

## C11 Mandate and daily allowance

**Size** M · **Live**

**Today.** Each workflow caps a hire at $0.25 and a question at 3 hires (`apps/studio/lib/builder/network.ts`). There's no daily cap and no per-person pause.

**Change**

- A `mandate` table, a dialog when someone starts using an assistant (opened by Use it, C7), and a card on the assistant Overview with Pause and Revoke.
- `startRun` refuses with a plain sentence when the day's spend reaches the cap, or when the mandate is paused or revoked. Each run's spend is saved as `run_request.cost_micros` when `readRun` sees it finish.
- The card states the real limits: up to $2 a day (Sam's choice), never more than $0.25 per helper, and at most 3 helpers per question. It never promises a mid-run "ask first".
- It also lists which notebook pages the assistant may read (C12), with the line "Supplier Shield will see these notes when you ask it something".

**Files**

- `apps/studio/lib/store/migrations.ts` (`mandate`)
- `apps/studio/lib/store/mandates.ts` (new)
- `apps/studio/components/mandate-card.tsx` (new)
- `apps/studio/app/api/mandates/[listingId]/route.ts` (new)
- `apps/studio/lib/runs.ts`
- `apps/studio/components/use-dialog.tsx`
- `apps/studio/components/assistant-overview.tsx`
- `apps/studio/lib/copy.ts`
- `apps/studio/test/runs.test.ts`, `apps/studio/test/store.test.ts`

**Done when**

- [ ] Over-cap, paused and revoked requests are refused before any payment
- [ ] A test covers the cap at its exact boundary
- [ ] Revoking greys out notebook access at once

---

## C12 Notebook (memory)

**Size** M · **Live store, seeded notes**

**Change**

- A `memory_fact` table, and a Notebook page (About me, My rules, Past decisions, Suppliers) with a Forget button on each note. A sidebar item opens it.
- Recall: `startRun` adds the saved notes the mandate allows to the question as a short notes block, capped in length. Recall chips list exactly those notes, so they're true by construction.
- Proposals: assistants are told to end with "Remember: <one sentence>" when the person confirms a lasting fact. Studio strips that line and shows "Remember this?". Nothing is saved without a click.
- Seeded notes for the demo pair (C9) are marked Demo data.

**Files**

- `apps/studio/lib/store/migrations.ts` (`memory_fact`)
- `apps/studio/lib/store/memory.ts` (new)
- `apps/studio/lib/memory.ts` (new): pick notes, strip the Remember line
- `apps/studio/app/(app)/notebook/page.tsx` (new)
- `apps/studio/app/api/notebook/route.ts`, `apps/studio/app/api/notebook/[id]/route.ts` (new)
- `apps/studio/components/notebook.tsx`, `apps/studio/components/remember-toast.tsx` (new)
- `apps/studio/lib/runs.ts`
- `apps/studio/lib/builder/instructions.ts`
- `apps/studio/components/app-sidebar.tsx`
- `apps/studio/test/memory.test.ts` (new)

**Done when**

- [ ] A forgotten note never reaches a question
- [ ] The "Remember:" line never shows in an answer
- [ ] Notes go only to assistants whose mandate allows that page

---

## C13 Seals on hired helpers' facts

**Size** M · **Live** · **Gateway**

**Today.** Receipts come only from AirnodeHub sources the assistant called itself (`apps/studio/lib/n8n/receipts.ts`). A hired helper's facts arrive as text.

**Change**

- A read-only Gateway route, `POST /internal/v1/attestations/verify`, that checks an AirnodeHub attestation with the existing `verifyAttestation` (`src/services/AirnodeClient.ts`).
- After a run, Studio looks for attestations in each hire's answer and adds receipts marked "via Counterparty Check".
- First, confirm which fields Counterparty Check and Wallet Risk Screener return with their sources.

**Files**

- `src/routes/dashboard.ts` (Gateway)
- `test/dashboard.routes.test.ts` (Gateway)
- `apps/studio/lib/agents/service.ts`
- `apps/studio/lib/gateway/client.ts`
- `apps/studio/lib/contracts.ts` (`SourceReceipt.via`)
- `apps/studio/components/receipt-details.tsx`

**Done when**

- [ ] A tampered attestation fails
- [ ] A helper with no attestations shows "from <helper>" with no seal

---

## C14 Passport check of hired agents

**Size** M · **Live** · **Gateway**

**Today.** Studio can verify only its own person and their listings (the two identity routes in `src/routes/dashboard.ts`).

**Change**

- A read-only Gateway route, `POST /internal/v1/identity/verify-entity`. It verifies any agent by its public card: the card signature plus the derivation proof, using `verifyDerivationProof` (`src/services/IdentityService.ts`).
- Studio checks each hired agent after the run and caches the result for 10 minutes. The Story line says "Passport checked" or "Couldn't check its passport".
- This reports after the fact. Refusing before paying is C20.

**Files**

- `src/routes/dashboard.ts` (Gateway)
- `src/services/IdentityService.ts` (Gateway)
- `test/identity.test.ts`, `test/dashboard.routes.test.ts` (Gateway)
- `apps/studio/lib/gateway/client.ts`
- `apps/studio/lib/story.ts`
- `apps/studio/components/story-view.tsx`

**Done when**

- [ ] A card signed by another key fails
- [ ] The route is rate-limited like the existing verify (10 a minute per developer)

---

## C15 Issuance and publish moments

**Size** S · **Live**

**Change**

- After naming, the person's passport assembles field by field and gets stamped.
- After Publish, the assistant's passport is stamped "On the network" and the share preview opens, replacing today's toast.

**Files**

- `apps/studio/components/name-form.tsx`
- `apps/studio/components/publish-dialog.tsx`
- `apps/studio/components/share-preview.tsx`

**Done when**

- [ ] Both moments work with reduced motion
- [ ] A failed publish shows no stamp

---

## C16 Builder cost and suggested price

**Size** S · **Live**

**Change**

- The blueprint shows helpers as passport thumbnails, with the cost per use: the sum of the helpers' card prices.
- A suggested price of about 2.5 times the cost, rounded up to $0.05, with "you earn about". The Publish dialog is prefilled with it.

**Files**

- `apps/studio/components/agent-blueprint.tsx`
- `apps/studio/components/publish-dialog.tsx`
- `apps/studio/lib/builder/events.ts`

**Done when**

- [ ] The numbers match the helpers' card prices
- [ ] The person can change the suggestion

---

## C17 Under the hood

**Size** S · **Live** · **Gated by** D6

**Change**

- A "How it's built" view on the assistant page draws the workflow's steps as simple blocks, read from n8n REST (read only). It links to the template for builders and bridges to the technical flow.

**Files**

- `apps/studio/lib/n8n/rest.ts`
- `apps/studio/components/under-the-hood.tsx` (new)
- `apps/studio/components/agent-tabs.tsx`

**Done when**

- [ ] It shows no credentials, no IDs and no raw JSON

---

## C18 Welcome doors

**Size** S

**Change**

- The Guided or Developer choice becomes two illustrated doors, "Use and make assistants" and "Build in n8n". The behaviour doesn't change.

**Files**

- `apps/studio/components/welcome-choice.tsx`
- `apps/studio/lib/copy.ts`

**Done when**

- [ ] Both doors lead where they do today, and `test/onboarding.test.ts` still passes
