# Guided tour, chapter 2: build Supplier Shield from a ready-made recipe

Status: **plan, 2 Dec 2026. Nothing built.** Depends on [AGENT_BUILD_SPECS.md](AGENT_BUILD_SPECS.md) (B13) and [AGENT_STORY.md](AGENT_STORY.md).

## Built so far (2 Dec 2026): Suggestions on Create assistant

The recipe idea is built as **Suggestions** on the Create assistant screen, ahead of the tour (uncommitted):

- `apps/studio/lib/recipes.ts` holds five ready-made assistants that hire the specialists: **Supplier Shield** (the story's build prompt; Email Sender Check, Counterparty Check, Wallet Risk Screener; $0.25), Payment Email Guard, Crypto Payout Check, Supplier Onboarding Check and Partner Screening. Each has a fixed prompt, frozen instructions, its helpers by name, a price and a sample request.
- Picking a suggestion copies its prompt into the composer. Sending it **unchanged** runs `lib/builder/recipe.ts` instead of the builder AI: it finds each helper, writes the frozen spec through `relay.saveAgent` (the person's own listing, credentials and wallet; policy checked before and after), saves name, summary, price and purpose, and emits the usual build events. No OpenAI call, no credit spent. An edited prompt is an ordinary build. `/agents/new?recipe=<id>` preselects one (for the tour).
- **T-1:** spec, as recommended. **T-2:** fixed helpers. Each is found by exact name, or by pinned network ID (`STUDIO_RECIPE_HELPERS`). A helper that is not on the network yet is left out, and the assistant gets the Find/Hire steps plus a line telling it to hire that exact name at run time. **T-3:** no test run and no replay: the "Checking" step is Studio's policy check, and the screen says "Checking", not "Testing". **T-4:** nothing is published.
- Tests: `apps/studio/test/recipe.test.ts`.

Still open: the tour chapter itself, a live run on a real account once the specialists are listed, and pinning their network IDs.

## The idea in one paragraph

The first-run tour (chapter 1, built, `components/product-tour.tsx`) shows a new guided user around. Chapter 2 walks them through building an assistant. The tour types the Supplier Shield build prompt from the story into the builder for them. When they press Send, Studio does **not** ask the LLM to design the agent. Instead it deploys a **recipe**: the Supplier Shield we built once, tested and froze. Studio writes it into the user's own n8n workflow with their own ids, and plays the usual build screens (finding helpers, building, testing, Ready). Everyone gets the same working agent in seconds, with no builder OpenAI cost and no risk of a bad build. Any message after that is an ordinary builder edit on top of the recipe.

## Why a recipe and not a raw n8n JSON export

Studio already builds every agent from one small description, `AgentSpec` (`lib/builder/workflow-json.ts:14`):

```ts
{ instructions, helpers: [{ card, input: 'text' }], sources, web, network }
```

`relay.saveAgent(spec)` (`lib/n8n/relay.ts:181`) renders that into the workflow JSON and fills in the parts that differ per user:

- the user's listing id (the trigger and the wallet that pays);
- their `Zynd · <handle>` credential;
- the platform OpenAI credential and model;
- their own entity id (so the agent never hires itself).

It then runs the policy check (`checkWorkflow`) before and after saving.

A raw export of Priya's workflow would carry **her** listing id, credential ids and webhook ids. Pasting it for someone else would have their Shield pay from Priya's wallet, or fail the policy. So we freeze the **spec**, not the JSON, and keep the tested JSON only as a snapshot that a test compares against.

> Net effect is the same as "copy, paste and deploy": no LLM, identical logic for every user. Only the ids change.

## What the recipe holds

New file `apps/studio/lib/recipes/supplier-shield.ts`:

| Field | Content |
| --- | --- |
| `id`, `version` | `supplier-shield`, `1`. Bump the version on any change; the version is stored on each deployed agent |
| `prompt` | The exact build prompt from AGENT_STORY.md ("Check a supplier's payment request before I pay it. …"). The tour types this text |
| `preview` | Name *Supplier Shield*, the summary (200 characters or fewer), reads / rule / asks-before, suggested price **$0.25** |
| `spec.instructions` | The tested system message, copied from the reference build (`get_agent_setup`) |
| `spec.helpers` | The three helpers by **entity id**: Email Sender Check, Counterparty Check, Wallet Risk Screener. All `input: 'text'` |
| `spec.network`, `spec.web` | `false`, `false` (see decision T-2) |
| `testQuestion` | The genuine Johnson Matthey invoice email (Run 1 in the story) |
| `recordedTest` | What the reference test returned: the answer, the hires, costs and signed sources. Used only if T-3 picks replay |
| `snapshot` | `supplier-shield.workflow.json`: the tested workflow with ids replaced by `{{LISTING_ID}}`-style placeholders |

At deploy time the helper ids are looked up with `registry.lookup(entityId)`, so the current name, price and passport show. If any of the three is missing, paused, or priced above `RUNTIME_HIRE_MAX_USD`, the recipe refuses with a plain message. It never deploys a half-working Shield.

## Server: `runRecipe` instead of `runBuild`

New `lib/builder/recipe.ts`, a sibling of `runBuild` (`lib/builder/build.ts:83`). It keeps the same guards: the busy lock, the hourly limit, `agents.load` and `relayFor`. It emits the **same `BuildEvent`s**, so the builder screen needs no new drawing code.

1. `text`: a short fixed reply ("I'll set up Supplier Shield…", from `copy.ts`).
2. `progress: finding` → `preview` with the three helpers and the cost per use ($0.19) → `blueprint`. Each event is paced 400–700 ms apart so a person can follow it. Real work never waits on these pauses.
3. `progress: building` → `relay.saveAgent(recipe.spec)` → `deps.purpose(...)` → `agents.saveSettings({ name, summary, priceUsd: '0.25' })`.
4. `progress: testing` → live test or replay (decision T-3).
5. `progress: ready` → `done`. No `thread` event: a later edit starts a fresh builder conversation. That works, because `instructionsFor({ hasWorkflow: true })` already tells the builder to call `get_agent_setup` first.

Logged as `builder.outcome` with `outcome: 'recipe'` and the recipe version, so recipe builds are counted apart from LLM builds.

**Route** (`app/api/agents/[id]/build/route.ts`): accept an optional `recipe` in the body.

- Only ids on an allow-list are accepted.
- The server checks that `message`, after trimming and whitespace normalising, equals `recipe.prompt`. If the user edited the text, it is an ordinary LLM build.
- So the client cannot deploy a recipe with some other prompt, and the shortcut only happens when the tour's exact words are sent.

**One per account:** if the person already has an agent with `recipe = supplier-shield`, the tour opens it instead of making a second one. The 10-agent cap (`MAX_AGENTS`) and starter credit stay as they are.

## Client: the builder and the tour

- `Builder` gets an optional `recipe` prop. When the text sent equals `recipe.prompt`, the request body carries `recipe: 'supplier-shield'`.
- **Fix:** `new-agent-content.tsx:22` cuts `?idea=` at 300 characters, and the Shield prompt is about 370. The tour passes `?recipe=supplier-shield` instead, and the page reads the prompt from the recipe. That also keeps the prompt out of the URL.
- Add `data-tour` hooks: the builder composer, its Send button, the preview card, the blueprint, the cost line, the test result, the Publish button and the Ask button.

**Tour chapter 2** (driver.js, same theme). It is offered as the last step of chapter 1 ("Build your first assistant") and from the account menu.

| # | Where | Points at | Says (draft) | Moves on when |
| --- | --- | --- | --- | --- |
| 1 | /agents/new?recipe=… | Composer | "Assistants are made by describing a job. We've written one for you: an assistant that checks a supplier's payment request." The prompt types itself in (about 1.5 s; instant with reduced motion) | Next |
| 2 | | Send | "Press Send. Studio will find specialists on the network to do the checks." | The user presses Send (the Next button is hidden) |
| 3 | | Preview helpers | "It hires three specialists, each with a passport and a price per use." | `preview` event |
| 4 | | Cost line | "One check costs $0.19 in specialist fees. Studio suggests charging $0.25." | Next |
| 5 | | Blueprint / test | "Studio tests it with a real-looking invoice before calling it ready." | `progress: ready` |
| 6 | | Publish | "Publishing puts it on the network so other businesses can hire it." (see T-4) | Next / skip |
| 7 | /chat/<id> | Composer with the scam email typed in | "Try it: this email looks real. See what Shield says." | Answer arrives |
| 8 | | The answer | "Every check passed alone. Shield compared them and said Stop: the wallet changed and the sender's domain is a look-alike." | Done |

**Rules for the tour:**

- Steps 3–5 follow the build stream. Studio fires a `studio:build` window event per `BuildEvent`, and the tour waits on it, with a 60 s timeout that switches to a "taking longer than usual" card.
- If the build fails, the tour shows the error in plain words and offers to close. It never leaves a highlight on a broken screen.
- On phones, the same steps run on the stacked layout. Every card uses the chapter-1 width cap.

## Before any of this can run (blockers)

1. **The five specialist listings must be active and published.** This is pending, along with B5/B6/B7 publishing and decisions D-B1 and D-B2.
2. **The reference build (paid, needs your OK).** Sign in as atmegabuzz and build Shield once through the normal LLM builder, using the story prompt. Rehearse Run 1 (genuine) and Run 2 (scam) until both verdicts are right. Then export:
   - the spec with `get_agent_setup`;
   - the workflow with `get_workflow_details`;
   - the test answer.

   Freeze them into the recipe. Rough cost: OpenAI cents for the build, plus about $0.19 of aUSD hires and about $0.08 of real data per rehearsal run.
3. **A health check:** `GET /api/recipes/supplier-shield` says whether all three helpers are live and within the price caps. Chapter 2 is offered only when it says yes. Otherwise the tour's last card says "Building is coming soon" instead of failing midway.

## Tests

- **Unit:** rendering `recipe.spec` with fake ids equals `snapshot` after placeholders are swapped. This catches changes to the template or the policy that would silently change Shield.
- **Unit:** `runRecipe` emits the event order above, makes no OpenAI calls, and refuses when a helper is missing or too expensive.
- **Unit:** the route refuses an unknown recipe id and an edited prompt, and a second Shield for the same account opens the first one.
- **Playwright** (as for chapter 1): both chapters at 320, 390, 820 and 1440 px. No card is off screen and the page never scrolls sideways.
- **One paid live rehearsal** on a fresh guided account, end to end, before showing it to testers.

## Decisions for you

| ID | Question | Recommendation |
| --- | --- | --- |
| T-1 | Store the recipe as a spec (ids filled in per user), or deploy the raw JSON? | **Spec + snapshot test.** Raw JSON would carry Priya's ids and wallet |
| T-2 | Fixed helpers (three named ids) or runtime search (`Find agents` / `Hire an agent`, `network: true`)? | **Fixed helpers.** It is still Shield's AI that decides at run time whether to call the wallet check, so "chooses its own path" holds, and runs are the same for every tester. Runtime search can pick up other people's look-alike listings |
| T-3 | During the tour, does the test really run (about $0.19 aUSD from starter credit, about $0.08 real data at the specialists, OpenAI cents) or replay the recorded test labelled **Sample test**? | **Replay in the tour, with a "Run a real check" button.** Step 7 is a real run either way |
| T-4 | Does the tour publish each tester's Shield? | **No.** Dozens of public "Supplier Shield" listings would clutter Explore and Sam's search. The step explains publishing and points at the button without pressing it |
| T-5 | Is the scam email in step 7 pre-typed for them? | Yes, labelled Sample data, the same as the notebook seed |
| T-6 | Who pays for testers' real runs? | Starter credit (already sent to new agents). Check that the amount covers at least 3 runs at $0.19 |

## Build order once the blockers clear

1. Recipe file, `runRecipe`, route flag, the health check, unit tests. No cost.
2. Builder `recipe` prop, the `?recipe=` page param, `data-tour` hooks, build events for the tour. No cost.
3. Tour chapter 2 and the hand-off from chapter 1; Playwright width checks. No cost.
4. Reference build and rehearsal on atmegabuzz, then freeze the recipe. **Paid, needs your OK.**
5. One paid end-to-end run on a fresh guided account. **Paid, needs your OK.**
