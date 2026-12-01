# Studio demo, Phase 3: after the demo

1 Dec 2026 · **C19, C20, C21 and C23 implemented and verified locally. C22 has a portable export and is awaiting a supported identity integration.** · Overview: [README.md](README.md)

## Goal

The parts that Phases 1 and 2 stage or only report become real: the trust score comes from real data, an unverified agent is refused before any money moves, approvals are signed with the person's key, and notes can leave Studio.

## What was checked

- Gateway build, typecheck and lint passed. With `TEST_DATABASE_URL` pointing to disposable local Postgres in UTC, 550 tests passed, including both track-record tests. One SDK interop test was skipped.
- The n8n node passed 74 tests, build and typecheck. Its lint passed with two existing warnings for optional JSON fields. A local n8n 2.47.0 workflow with a mock model and Gateway confirmed that the model receives each refusal reason and Studio parses it from the saved execution.
- Studio passed 857 tests, typecheck, lint and 81 Storybook accessibility checks. The production build passed with `npm run build -w zynd-studio -- --webpack`. The default Turbopack build could not bind its worker port in this environment.
- Signed-in Chromium checks used a disposable Studio database and local service fixtures at 390 and 1280 px. They covered Today, the Signed, Sealed and Checked stamps, and a report reaching the timeline once even when submitted again.

## Decisions taken on the open questions

| Question | Decision |
| --- | --- |
| C19: disputes | A dispute is a person pressing **Report a problem** under an answer. It counts once per person against the agent that answered. Studio excludes the maker's own reports and hires from its ledger counts. |
| C19: agents whose counts Studio can't read | Two sources, never mixed within one count. The Gateway counts every call to an agent **it hosts**, whoever made it (new read-only route). For any other agent Studio uses what it saw itself, and each reason line says whose count it is ("counted by Zynd" or "as seen by Studio"). Facts sealed and problems reported are always Studio's own. |
| C19: "on time" | The Gateway has no reliable answer time (`updatedAt` changes when a payment settles), so the factor is the share of finished requests answered, with late ones named. |
| C20: where the rule lives | The Gateway enforces both rules before sending anything. n8n passes the passport switch. Studio supplies the trust verdict from its current account rule and the same score used in Explore. |
| C20: what the agent does when every candidate is refused | A refusal costs nothing and reads as a tool error; the AI is told to skip it, not work around it, say why, and answer with what it has. |
| C21: proof pack format | JSON, plus a standalone checker script. No PDF. |
| C21: how someone outside Zynd verifies | `node scripts/verify-proof-pack.mjs <file> [--online]`, which needs only Node. The signer's id is derived from its key, so the key proves itself. |

## C19 Real trust score: built

- The Gateway: `POST /internal/v1/entities/record` (counts only, up to 24 agents, 60 a minute per person, absent agents left out). No schema change, no write.
- Studio: migration v4 adds `trust_record` (what Studio saw: hires and whether each answered, facts and how many carried a seal) and `dispute`. `lib/track.ts` merges the sources; `lib/trust.ts` scores only from real facts. `trust_seed` is no longer read and its Demo data badge is gone from real agents. **The table itself is left in place, unused**, so nothing is dropped; remove it in a later migration if you want it gone. The staged impostor card keeps its badge because the card itself is staged.
- `demo:seed` stages notebook notes only and takes two account handles. The Gateway query was verified against local Postgres with hosted, unhosted and zero-call agents.

## C20 Refuse before paying

- Built: the Gateway checks the agent's passport from its public card **before** any task, message or payment, and refuses with `AGENT_REFUSED`, including when the check can't be made (fail closed). The n8n node has an **Only Hire Verified Agents** setting and a readable refusal. Studio writes it into every hire step, the policy forbids turning it off on the AI-chosen hire step, the AI is told how to treat a refusal, and the Story says "Skipped X: its passport didn't check out · Nothing paid".
- The Gateway recognizes the existing **Zynd Studio** key by its stored name. It checks the key owner's live trust setting through Studio before each hire, including calls from older Studio workflows. With the setting off, Studio answers without fetching scores. Requests from other keys can still opt into the passport rule.
- Set `STUDIO_HIRE_POLICY_URL` to a Studio origin reachable from the Gateway. Both services use the existing `STUDIO_SERVICE_TOKEN` to derive a credential scoped to the hire-policy route. Compose uses `http://studio:3100` by default. Missing configuration, an unavailable service or an uncheckable policy refuses the hire before anything is sent or paid.
- The passport switch is added when Studio saves a workflow. Republish a live workflow after saving. The trust floor takes effect without a workflow edit.
- The Story distinguishes passport failure, below-floor trust and unavailable checks. The parser reads n8n's serialized Gateway code and reason, with a fallback for older text-only errors.

## C21 Signed approvals and proof pack: built

- The Gateway signs the approval with the person's own key (`POST /internal/v1/approvals/sign`) and adds who and when itself; `/approvals/verify` re-checks one and asks the registry whether it lists the same key. Studio never holds the key.
- Approving now **requires** the signature: if it can't be made, nothing is approved and the item stays open.
- The pack (`GET /api/inbox/[id]/proof`) holds the report, receipts, every sealed source's signed answer and the signed approval. The signed answers travel on a server-only path; the run the browser sees carries none of them.
- A change found while testing: the two canonical-JSON functions disagreed on a key with no value, so the approval message is now built after a JSON round trip.

## C22 Notebook on the Zynd identity

Zynd Cards documents an authorized Claude MCP connector and a user-facing workflow for saving and forgetting facts. Identity sync remains blocked on a supported integration that lets Studio save, read and delete notes with the person's consent. [Zynd for Claude](https://cards.zynd.ai/claude) · [Zynd Cards support](https://cards.zynd.ai/support)

**Download my notebook** (`GET /api/notebook/export`) exports the person's saved real notes as versioned JSON for portability.

## C23 Today strip and one timeline: built

- A Today strip above the composer in Chat mode: money in and out today (null, shown as "—", when it can't be read), answers at work, drafts waiting, and one note. Read every 20 s, never saved in the browser.
- The Overview's sample activity table is replaced by one real timeline of runs, hires, money in, approvals, memory changes, reports and passport checks, grouped by day, each with a stamp (Signed, Sealed, Checked) only where it is true.
- "Money in/out today" uses the same two readings as the earnings coin, added up over all assistants.

## Still to do

- [ ] Configure `STUDIO_HIRE_POLICY_URL` before deploying the Gateway and Studio together.
- [ ] Rehearse with live accounts after approval for the paid steps in [the demo runbook](../STUDIO_DEMO.md).
- [ ] Integrate C22 once Zynd Cards provides a supported way for Studio to sync personal notes.
