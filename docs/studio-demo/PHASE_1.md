# Studio demo, Phase 1: on stage

1 Dec 2026 · Status: **C1 to C9 built and tested in code; R1 and R2 (paid, live) not run; gated by decisions D1, D3, D7** · Overview: [README.md](README.md)

## Goal

Flow A runs live from two accounts. Priya builds and publishes Supplier Shield. Sam finds it in Explore, uses it, watches the assistants talk in plain words, gets a verdict with its reasons, approves it by holding a button, and both screens show where the money went.

Everything in this phase is live except the seeded rows in C9 and the impostor card in C6. Both are marked Demo data.

## Exit gate

- [ ] Flow A runs start to finish twice in a row on the live server, from two accounts, without touching n8n or a terminal (R2) — **not done**
- [ ] Every staged value on screen carries the Demo data badge
- [ ] Studio tests, lint, typecheck and `next build` pass; every new component has Storybook stories
- [ ] The rehearsal log in `docs/STUDIO_DEMO.md` is filled in for both runs — **not done** (the log is ready, empty)

## Where it stands

| Step | State |
| --- | --- |
| R1 | **Not run.** Paid; waits for D7. The log in `docs/STUDIO_DEMO.md` is ready to fill in |
| C1, C2, C3, C4, C5, C6, C7, C8 | Built, with tests and Storybook stories. Not yet seen on the live server. C3's fixtures are written by hand from the event shape, to be replaced by events recorded in R2 |
| C9 | Seed and reset scripts, `lib/demo.ts` and the rewritten `docs/STUDIO_DEMO.md` are done. Building Supplier Shield is paid and waits for D1 and D7 |
| R2 | **Not run.** Paid; waits for D7 |

## Not done in Phase 1

- **R1** and **R2**: not run (paid, need D7).
- **C3**: the fixtures in `test/fixtures/net-calls.ts` are written by hand, not recorded from a real run. "Passport checked" lines come from C14.
- **C6**: not tried against the live registry, so "within the delay R1 measured" and 390 px wide are unchecked. The impostor card exists only with `STUDIO_DEMO_SEED=1`.
- **C7**: the paid test hire was never made. Not exercised against n8n, only with fakes.
- **C8**: the "coin appears within 10 s of a settled hire" check needs a real hire. Priya's side is her day's totals, not a per-hire split.
- **C9**: Supplier Shield is not built and published. `demo:seed` was run only on a scratch database. No staged earnings total.

## Order

| Step | Changes | Why this order |
| --- | --- | --- |
| 1 | R1 | If the two-account hire fails, C6 and C7 change shape |
| 2 | C1, C2 | No dependencies; C6 and C15 reuse them |
| 3 | C3 | Uses the events the network graph already gets |
| 4 | C4, C5 | C4 needs a markdown renderer (UX plan step 6, or build it here) |
| 5 | C6, C7 | Shaped by what R1 showed |
| 6 | C8 | Needs run data from C7 |
| 7 | C9, then R2 | Seed, build Supplier Shield, rehearse twice |

## R1: two-account hire rehearsal

**Paid** (test dollars) · **Gated by** D7

Before any code: on the live server, one account's assistant hires another account's published assistant. This is Act 6 of `docs/STUDIO_DEMO.md`, which has never run end to end.

- [ ] Account A publishes an assistant
- [ ] Note how long the registry takes before account B's search finds it
- [ ] Account B's assistant hires it and gets an answer
- [ ] Account A sees the earning
- [ ] Write the findings into the rehearsal log in `docs/STUDIO_DEMO.md`

---

## C1 Passport v2

**Size** M · **Live** · **Gated by** D5 (foil seal; without it the seal is flat)

**Today.** `OwnerIdentityCard` shows initials in a square. `PassportCard` is a title, a status chip and a folded list of IDs.

**Change**

- One new `Passport` component in four sizes (full, mini, thumbnail, chip), all from one data shape.
- An identicon drawn from the key fingerprint (`IdentityResult.subject.keyFingerprint`). It falls back to the Zynd ID or draft ID, so the same key draws the same picture everywhere.
- Fields: name, kind, owner, issued, network ID, and a machine-strip line from a pure `mrz()`. Issue date: the account's `created_at` for people, and the listing's creation time for assistants.
- Back side: the checks, trust (after C10) and today's "Show proof" list.
- Drafts carry a DRAFT watermark and "Not on the network yet".
- Swap it into the passport dialog, the assistant Overview and the sidebar profile.

**Files**

- `apps/studio/components/ds/identity.tsx`
- `apps/studio/components/ds/passport.tsx` (new)
- `apps/studio/components/ds/identicon.tsx` (new)
- `apps/studio/lib/passport.ts`
- `apps/studio/components/passport-provider.tsx`
- `apps/studio/components/assistant-overview.tsx`
- `apps/studio/components/ds/shell.tsx`
- `apps/studio/components/ds/stories/identity.stories.tsx`
- `apps/studio/lib/copy.ts`
- `apps/studio/test/passport.test.ts`

**Done when**

- [ ] The same key draws the same picture on all four screens
- [ ] A draft never shows a network ID or a stamp
- [ ] Stories cover claimed, draft, checking, verified, failed and unavailable
- [ ] `test/restyle-guard.test.ts` passes; the foil seal is its only gradient exception

---

## C2 Verify sequence and stamp

**Size** S · **Live**

**Today.** The Verify button spins, then the chip changes (`run()` in `passport-provider.tsx`). The checks stay folded away.

**Change**

- A `useVerifySequence` hook. The first check spins while the request is out. When the answer arrives, the returned checks tick 350 ms apart. The stamp lands only on `status: verified`.
- A failed check stops the sequence on that line, in pink, with the plain sentence from `passportExplanation()`.
- The animation never runs ahead of the answer. With reduced motion, the final state shows at once.

**Files**

- `apps/studio/components/ds/verify-sequence.tsx` (new)
- `apps/studio/components/passport-provider.tsx`
- `apps/studio/lib/passport.ts`
- `apps/studio/test/verify-sequence.test.ts` (new)

**Done when**

- [ ] A fake-timer test checks the order, and that failed or unavailable results never stamp
- [ ] The sequence finishes within 3.5 s of the answer
- [ ] Reduced motion shows the final state with no ticking

---

## C3 Story view

**Size** M · **Live**

**Today.** The chat's side panel draws the network graph from run events (`network-controller.tsx`, `network-graph.tsx`). It has no words.

**Change**

- A pure `lib/story.ts` turns the same `NetCall` events into plain-words lines. The events are search, hire, helper and source, each calling, done or failed, carrying the query, who was found, name, price and amount paid. Every line maps to a real event. Nothing is invented.
- `StoryView` renders the lines with passport thumbnails (C1) and paid amounts.
- A Story or Map switch in the panel header. Story is the default for Guided users, and Map is today's graph.
- After a reload, the lines are rebuilt from `SavedCall`, the same way the graph is.
- "Passport checked" lines arrive later, with C14.

**Files**

- `apps/studio/lib/story.ts` (new)
- `apps/studio/components/story-view.tsx` (new)
- `apps/studio/components/network-controller.tsx`
- `apps/studio/lib/copy.ts`
- `apps/studio/test/story.test.ts` (new), with `NetCall` fixtures recorded from a real run in `test/fixtures/`

**Done when**

- [ ] The recorded fixtures produce the expected lines
- [ ] `test/copy.test.ts` passes (no technical words)
- [ ] The Story or Map choice is remembered in the browser

---

## C4 Answer card: verdict, findings, why

**Size** M · **Live** · **Needs** a markdown renderer

**Today.** The answer is plain text, with source receipts listed under it (`Thread` in `chat-view.tsx`). Markdown is step 6 of `docs/STUDIO_UX_PLAN.md`, which hasn't started.

**Change**

- A builder instruction for assistants that judge something. The answer opens with "Verdict: Clear, Hold or Stop" and one sentence. A "Why:" paragraph follows when sources disagree. Each finding ends with its source name in brackets.
- `lib/answer.ts` parses that shape and falls back to markdown when it's missing, so older assistants still read fine.
- `AnswerCard`: a verdict banner, findings with source chips, and the Why box. A chip shows a seal only when a verified receipt from that source exists: Studio's own sources now, helper facts after C13.

**Files**

- `apps/studio/lib/builder/instructions.ts`
- `apps/studio/lib/answer.ts` (new)
- `apps/studio/components/answer-card.tsx` (new)
- `apps/studio/components/chat-view.tsx`
- `apps/studio/lib/copy.ts`
- `apps/studio/test/answer.test.ts` (new)

**Done when**

- [ ] Parser tests cover the full shape, partial shapes and plain text
- [ ] No seal appears without a verified receipt
- [ ] Answers from existing assistants render unchanged

---

## C5 Hold to approve and approval stamp

**Size** S · **Live** · **Brings** migration v2

**Today.** Approve is a plain button in the review drawer. The store keeps the state and `resolved_at`, but not who approved.

**Change**

- A `HoldButton`: hold for one second to confirm, with a filling bar. Holding Space or Enter works too.
- An "Approved by @handle, time" stamp on the drawer, the inbox row and the answer card.
- The inbox item stores `approved_by`.
- The stamp records who and when, and claims no cryptographic signature. Signing with the person's key is C21.

**Files**

- `apps/studio/components/ds/hold-button.tsx` (new)
- `apps/studio/components/review-drawer.tsx`
- `apps/studio/components/review-card.tsx`
- `apps/studio/lib/store/inbox.ts`
- `apps/studio/lib/store/migrations.ts` (`inbox_item.approved_by`, `run_request.cost_micros`)
- `apps/studio/lib/contracts.ts` (`InboxItem.approvedBy`)
- `apps/studio/app/api/inbox/[id]/approve/route.ts`
- `apps/studio/test/store.test.ts`

**Done when**

- [ ] Letting go early cancels
- [ ] The stamp is still there after a reload
- [ ] A screen reader announces "Approved by …"

---

## C6 Explore and assistant profile

**Size** M · **Live, plus one staged card** · **Gated by** R1 (registry delay), D3 (impostor card)

**Today.** Other people's assistants can only be reached through the builder's search (`apps/studio/lib/registry.ts`). There's no page for them.

**Change**

- A new Explore page and sidebar item. Studio-published assistants come first, then showcase agents from a registry search.
- Cards show a passport thumbnail, name, maker, price, and "hires N" for Studio assistants. Other agents show "On the Zynd network" and no use count. Trust arrives with C10.
- The profile page shows the passport, what you give it and what you get back (a labelled sample), the helpers it hires (Studio's own record), the price, and Use it.
- The Flow B impostor card is a demo row only, marked Demo data. It is never a real unsigned listing on the shared registry.

**Files**

- `apps/studio/app/(app)/explore/page.tsx` (new)
- `apps/studio/app/(app)/explore/[entityId]/page.tsx` (new)
- `apps/studio/app/(app)/explore/loading.tsx` (new)
- `apps/studio/app/api/explore/route.ts` (new)
- `apps/studio/app/api/explore/[entityId]/route.ts` (new)
- `apps/studio/components/explore-card.tsx` (new)
- `apps/studio/components/app-sidebar.tsx`
- `apps/studio/lib/registry.ts`
- `apps/studio/lib/copy.ts`
- `apps/studio/test/registry.test.ts`

**Done when**

- [ ] Sam's account finds Priya's assistant after publish, within the delay R1 measured
- [ ] Search, empty and error states all exist
- [ ] Works at 390 px wide

---

## C7 Use it

**Size** M · **Live, costs one test hire** · **Gated by** R1, D7

**Today.** The second person builds an agent by chat, names the helper, and hopes search finds it (Act 6 of `docs/STUDIO_DEMO.md`).

**Change**

- Use it creates Sam's own assistant from a template with one fixed helper, the chosen agent. Its instructions are to pass the request on and keep the sources. There's no builder chat.
- The workflow JSON comes from the existing `build_agent` render path. Then the one test Studio requires runs. That test hires the agent once ($0.25 for Supplier Shield), and the dialog says so before Sam confirms.
- After the test it opens the mandate (C11) if that's built, and otherwise the chat.

**Files**

- `apps/studio/lib/agents/service.ts` (a new `createFromHelper`)
- `apps/studio/lib/builder/template.ts`
- `apps/studio/lib/builder/workflow-json.ts`
- `apps/studio/app/api/explore/[entityId]/use/route.ts` (new)
- `apps/studio/components/use-dialog.tsx` (new)
- `apps/studio/lib/copy.ts`
- `apps/studio/test/service.test.ts`, `apps/studio/test/template.test.ts`

**Done when**

- [ ] Sam gets from the profile to a first answer without typing an instruction
- [ ] The test cost shows before confirming
- [ ] A double click doesn't create two assistants (idempotency key)

---

## C8 Money map and earnings coin

**Size** M · **Live**

**Today.** A "used N helpers · $X" line, receipts with amounts, and earnings from 365 days of Gateway analytics (`earnings()` in `apps/studio/lib/agents/service.ts`).

**Change**

- A pure `lib/money.ts` turns a run's calls (amount paid) and receipts (cost) into flows, and `MoneyMap` draws them.
- Sam's map: Sam to Supplier Shield, $0.25. Priya's map: the income from that hire, what Shield paid its helpers, and what's left.
- The earnings coin: while Priya's assistant page is open, it asks for a one-day earnings figure every 5 s and animates the difference. Otherwise the 60 s refresh stays.
- A network fee is shown only if the Gateway reports one.

**Files**

- `apps/studio/lib/money.ts` (new)
- `apps/studio/components/money-map.tsx` (new)
- `apps/studio/app/api/earnings/route.ts` (new)
- `apps/studio/lib/agents/service.ts` (a `days` parameter for `earnings()`)
- `apps/studio/lib/queries.ts`
- `apps/studio/components/chat-view.tsx`
- `apps/studio/app/(app)/agents/[id]/page.tsx`
- `apps/studio/test/money.test.ts` (new)

**Done when**

- [ ] Flows add up to the amount paid, to the micro-dollar
- [ ] A free source draws no band
- [ ] In R2 the coin appears within 10 s of a settled hire

---

## C9 Demo pair, seed and Supplier Shield

**Size** M · **Live, seeded rows, paid** · **Gated by** D1, D3, D4, D7

**Change**

- Two accounts (D4). A seed script writes Demo data rows (notebook, trust factors, the earnings total) for those two user IDs only, behind `STUDIO_DEMO_SEED=1`. A reset script removes them. Rows for Phase 2 tables are seeded once those tables exist.
- Priya builds Supplier Shield by chat: a company check (Counterparty Check), a wallet check (Wallet Risk Screener) and news, compared against each other, answering Hold when they disagree. It's published at $0.25.
- Live inputs: Johnson Matthey PLC with a wallet that isn't the company's gives Hold. The Tornado Cash Router gives Stop (used in Flow B).
- Rewrite `docs/STUDIO_DEMO.md` around Flow A, keeping the rehearsal log.

**Files**

- `apps/studio/scripts/demo-seed.ts` (new)
- `apps/studio/scripts/demo-reset.ts` (new)
- `apps/studio/lib/demo.ts` (new): `DemoBadge`, `isDemo`
- `apps/studio/package.json` (`demo:seed`, `demo:reset`)
- `docs/STUDIO_DEMO.md`

**Done when**

- [ ] Seed and reset each run twice cleanly
- [ ] Nothing is seeded outside the two accounts
- [ ] R2 passes

---

## R2: Flow A rehearsals

**Paid** (test dollars and OpenAI) · **Gated by** D7

Run Flow A from start to finish, twice in a row, on the live server, following the rewritten `docs/STUDIO_DEMO.md`. Fill in the rehearsal log: time per step, money spent, and anything a non-developer couldn't follow.
