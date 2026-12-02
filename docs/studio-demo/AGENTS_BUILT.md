# Agents built in n8n

2 Dec 2026 · **Built and tested on pinned data. Nothing is published, no listing exists yet, and no paid data call or real LLM call has been made.** · Specs: [AGENT_BUILD_SPECS.md](AGENT_BUILD_SPECS.md) · Story: [AGENT_STORY.md](AGENT_STORY.md)

This is the record of what was actually built from the specs: which n8n workflow is which, what each takes and returns, how it was tested, where it differs from the spec, and what is still open. The workflows live on the n8n server (`https://n8n-gateway.zynd.ai`, personal project `PvEZhCsFYeO92JGh`); n8n is their source of truth. They are n8n **workflows** with Zynd nodes, not first-class n8n Agents.

## The cast

| Id | Agent | n8n workflow id | Nodes | Proposed price | Zynd listing | Pinned cases | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | Zynd Demo Mocks (service, not an agent) | `vDUuw7YQ76fFAspK` | 21 | free | none | 15+ | built, unpublished |
| B2 | Email Sender Check | `7b57tY49z3fVlNXi` | 24 | $0.03 / email | `2fb25ca6-…` (draft) | 9 | built, unpublished |
| B3 | Sanctions Screener | `8WjmTqEpHTJerVcD` | 20 | $0.02 / batch | `7aefc923-…` (draft) | 12 | built, unpublished |
| B4 | Adverse Media Analyst | `w2PEtQeYHxYwJD36` | 23 | $0.03 / search | `03c4fdf2-…` (draft) | 10 | built, unpublished |
| B5 | Counterparty Check v2 | `nfOMPOfotXvGhImD` | 50 | $0.12 (D-B2) | `c2909265-…` (draft; old one: `742b9b1f-…`) | 9 | built, unpublished |
| B6 | Wallet Risk Screener v2 | `o4i3kTAwKtJksdLu` | 22 | $0.04 (D-B2) | `089d35ea-…` (draft; old one: `2f61c19a-…`) | 7 | built, unpublished |
| B7 | Plain Pipeline (cold open) | `eW876Ud7Us1WKLwb` | 12 | about $0.01 (PublicAML only) | none, by design | 6 | built, unpublished |

Other n8n objects: data table `demo_mock_data` (`CnuKd46VfA2jhjCq`, 25 rows). Shared credentials: Zynd (see "Accounts"), OpenAI account `cfxAkDUTr1FTbJ1u`. Every LLM step uses `gpt-6.1-sol` through the n8n OpenAI node (text, response, strict JSON schema, reasoning low, no storage).

### How every agent is built

- **The model decides, fixed steps execute, code enforces.** The model reads and judges in a strict JSON schema. Code then checks what it said (quotes are really in the email, cited stories really exist, "linked" needs a real matching name or website) and sets floors the model cannot lower. If the model is unavailable, a rules-only answer is returned and says so (`reviewedBy`).
- **Two ways in.** Each accepts a JSON object or one plain sentence (a first model step reads the sentence). Studio hires always send plain text.
- **Testing.** A manual **Test Run** feeds a **Sample Job** in the shape a Zynd job has, because the MCP cannot fire the Zynd Trigger. All tests used pinned node output through `test_workflow`.
- **Answers are signed where it matters.** Data from AirnodeHub comes back with its signed attestation in `sources[]`. Mock data is labelled `sample: true` and listed in `sampleSources[]`, never in `sources[]`.

## B1 · Zynd Demo Mocks

Five POST webhooks that answer in the real services' shapes, so the demo has data that does not depend on the outside world: `mock/rdap`, `mock/dns`, `mock/sanctions`, `mock/wallet-activity`, `mock/company`, all under `https://n8n-gateway.zynd.ai/webhook/`. Rows come from the `demo_mock_data` table; dates are written as placeholders (`@daysAgo(n)`, `@daysAheadDate(n)`, `@daysAgoHex(n)`) and resolved when asked, so "registered 3 days ago" stays true. Every answer carries `sample: true`.

- Unpublished: webhooks do not exist until it is published.
- **Unauthenticated.** No Header Auth credential exists and the n8n MCP cannot create one.
- Placeholder wallet keys in the table: `0x1111…` is the wallet on file, `0x2222…` is the scam wallet. Replace them with the real demo wallets.

## B2 · Email Sender Check

Says whether a supplier email really comes from the company it claims.

- **In:** `{ from, replyTo?, subject, body, claimedCompany?, knownDomain? }`, or the whole email pasted as text.
- **Real domain:** `knownDomain` (the notebook) if given, otherwise Wikidata `searchItems` (free) then `getItemStatements` P856 (official website, $0.01, signed).
- **Domain facts:** age, registrar, privacy, SPF, DMARC and MX from the B1 mocks (sample data).
- **Model:** compares the domains, names the look-alike technique, finds fraud cues and must quote each one.
- **Code:** drops any quote that is not in the email. Floors: a sender domain that differs from the real one, or a domain under 30 days old that is not the real one, can never come out "genuine"; a free-mail sender with a payment-change cue is likely impersonation.
- **Out:** `verdict` (genuine / suspicious / likely-impersonation), `summary`, `findings[]`, `lookalike`, `cues[]` with quotes, `realDomain`, `domains[]`, `sources[]`, `sampleSources[]`, `cost`.
- **Deviation:** uses `getItemStatements` rather than `getItem`: same $0.01, a far smaller answer.

## B3 · Sanctions Screener

Tells real sanctions matches from false alarms.

- **In:** `subjects[]` of `{ name, type: person | company, birthMonthYear?, nationality?, role?, country? }` (at most 20), or a sentence.
- **Data:** the sample sanctions and PEP list (B1 mock, OpenSanctions shape) and, per person, the real signed, free Companies House `searchDisqualifiedOfficers`.
- **Model:** triages each candidate as match, possible or no-match, with the identifiers it compared.
- **Code:** never clears on a name alone. A "no-match" on a close name stands only if birth year, nationality or kind is actually proved different; otherwise it becomes "possible" and says why.
- **Out:** `verdict` (clear / possible-match / match), `summary`, per-subject results with `needsHuman`, `findings[]`, signed `sources[]`, `sampleSources[]`.

## B4 · Adverse Media Analyst

Reads the news on a company or person and keeps only what is truly adverse.

- **In:** `{ name, aliases?, country?, sector?, sinceMonths? }`, or a sentence.
- **Data:** Briefpixel `getContext` (ranked) and `listArticles` (keyword), both free and signed, then `getArticle` for the three likeliest stories. Ranked items that never mention the subject are dropped.
- **Model:** drops namesakes, assigns a category and severity, merges duplicates. It is **not called at all** when no story mentions the subject.
- **Code:** drops any finding that cites a story that was not in the input; sets the verdict.
- **Out:** `verdict` (nothing-adverse / adverse-low / adverse-high), `summary`, `findings[]`, `searched` (what, where, when), `droppedAsNamesake`, `notAdverse`, signed `sources[]`.
- **Finding:** Briefpixel has no stories on Johnson Matthey since its archive starts on 21 Oct 2026, so the honest answer is "none found, not a clean bill of health" (decision D-S3).

## B5 · Counterparty Check v2

The upgrade of the live Counterparty Check: picks the right company among look-alikes, reads the register, follows ownership and hires two specialists.

- **In:** `{ companyName, companyNumber?, lei?, jurisdiction?, context? }`, or a sentence.
- **Steps:** GLEIF and Companies House search; the model picks the entity among candidates (or the answer is `needs-confirmation` when it cannot); register and insolvency reads; ownership traced up to two hops (the model proposes each hop, fixed nodes run it, code validates the parameters); a filings rubric; then **hires Sanctions Screener (B3) and Adverse Media Analyst (B4)** by entity id.
- **Verdicts:** clear / caution / fail / needs-confirmation. Code enforces floors from the register facts.
- **Open:** the `Specialist IDs` node still holds `REPLACE-WITH-SANCTIONS-SCREENER-ENTITY-ID` and `REPLACE-WITH-ADVERSE-MEDIA-ANALYST-ENTITY-ID`. The two listings must exist first.
- **Deviation:** a new workflow, not an in-place edit of `0eDJQ7i1sb5e1SBI`.

## B6 · Wallet Risk Screener v2

- **In:** `{ address, chain, claimedOwner: { name, domain }, walletOnFile }`, or a sentence. The address format is checked **before anything is paid**.
- **Data:** PublicAML `enrichAddresses` ($0.01), Kleros Scout tags ($0.01, EVM chains only), Web3.bio names (free) and, only when a name exists, Web3.bio profiles ($0.01). Wallet age and activity come from the B1 mock in Ankr's shape (sample data); switch the URL to Ankr for real data.
- **Model:** judges ownership (`linked` / `no-link` / `contradicts`) and risk.
- **Code:** "linked" is accepted only when a name or website really matches the claimed owner. Risk can never fall below what the screening shows; a wallet under 30 days old, or not the wallet on file, is at least medium. The wallet-on-file comparison is done by code.
- **Out:** `risk` (low / medium / high / blocked), `ownership`, `matchesWalletOnFile`, `newWallet`, `summary`, `reasons[]`, `findings[]`, `screening`, `tags`, `identity`, signed `sources[]`, `sampleSources[]`; plus the old `verdict` (clean / unknown / flagged / blocked) and `flags` so old readers still work.
- **Rule:** a wallet PublicAML has never seen is "no history at all", never "clean".
- **Cases:** scam wallet → medium, no link, not the wallet on file; wallet on file → low; a famous ENS wallet claimed as Johnson Matthey → high, ownership contradicts; Tornado Cash router → blocked even with the model down; treasury wallet whose website matches → linked; a malformed address → refused before any payment.

## B7 · Plain Pipeline (cold open)

Shows on stage what a fixed pipeline concludes about the scam. It is **not** listed on Zynd.

- **In:** an n8n form (`/form/plain-pipeline`, once published) with company name and wallet, or the manual Test Run.
- **Steps:** GLEIF and Companies House search by name (free), PublicAML on the wallet ($0.01, paid by the developer wallet), add up a score, show three big lines.
- **Out:** `Company: verified` / `Wallet: no risk found` / `Result: PASS (score 0 of 100)` for the scam case. A sanctioned wallet FAILs (100); an unknown company FAILs (50); a malformed wallet FAILs (50, "not checked").
- **It deliberately never** reads the email, compares the domain or checks the notebook. Those are the gaps the demo exposes.
- **Deviation:** two form fields (company, wallet) instead of one pasted email, because a pasted email would force it to read the body.

## The old live agents

Counterparty Check `0eDJQ7i1sb5e1SBI`, Wallet Risk Screener `TcFsqdymrig6dUIx`, Due Diligence Analyst `38vVIFw7KogMiVia` and Procurement Desk `OUdZ8Xm6V9YX0aO6` are **published and still the live versions**. Their listings are `742b9b1f-…`, `2f61c19a-…` and `410c46b7-…` (developer `zns:dev:b5e6e92d…`).

- On 2 Dec the **drafts** of the first three were moved from the dead `*.fly.dev` addresses to `https://airnodes.api3.org/<slug>/`. They were not republished, so the live versions are unchanged. Procurement Desk has no AirnodeHub addresses (it finds the Analyst on Zynd) and was left alone.
- The Analyst was **not** changed otherwise. Its hire caps ($0.05 and $0.03) would refuse the new prices ($0.12 and $0.04), and it reads the old output fields (`rating`, `riskScore`, the wallet `verdict`). That is decision D-S1 / B12. Its report will show the airnode as `airnodes.api3.org/<slug>/` (cosmetic).
- Removing them is **not done**: the removal list is not confirmed (see "Open").

## Accounts

| Studio account | Handle | n8n credential | Role |
| --- | --- | --- | --- |
| The creepy-dazze Studio account | `creepy-dazze-oxo5` | `Zynd · creepy-dazze-oxo5` (`yYuHiaYquC5gtRrP`) | Owns the five specialists (B2 to B6) |
| The atmegabuzz Studio account | `atmegabuzzmain` | `Zynd · atmegabuzzmain` (`p78TTyxxwjkiS5Cm`) | Will own the agents that use the specialists (Supplier Shield, built by chat in Studio) |

- Every Zynd step in B2 to B6 is bound to the first credential. B5 and B6 had their old listing ids replaced with placeholders, because those listings belong to the old developer.
- **Studio's guard rail refuses Code steps** (`apps/studio/lib/n8n/policy.ts`), and all five specialists use them. If these listings are tagged `zynd-studio` they show in My agents, but Studio's own chat, edit and publish buttons will refuse them. They still run on the network.

## Open

- [ ] Activate the listings (this registers them on the network and gives each an entity id), put the Sanctions Screener and Adverse Media entity ids into B5's `Specialist IDs`, then publish B3, B4, B5 in that order and the rest.
- [ ] Confirm what "remove the old agents" covers, then remove them. Candidates: the four old workflows above, the utility `Zynd · Listing Status` (`7FV7MM7nYrZ6xsoe`), four old `New agent ·` Studio test workflows, and listings `742b9b1f-…`, `2f61c19a-…`, `410c46b7-…`. Decide whether the Analyst and Procurement Desk are removed or moved to the atmegabuzz account.
- [ ] Build Supplier Shield by chat in Studio under the atmegabuzz account (costs OpenAI credit).
- [ ] Publish B1 and replace its placeholder wallet keys; confirm `matthey.com` as Johnson Matthey's domain.
- [ ] Decide D-B1 (AirnodeHub wants USDC on Base mainnet, so every paid call fails today), D-B2 (prices) and D-S1 / B12 (the Analyst's contract).
- [ ] One real run of each agent (about $0.005 of OpenAI each) to confirm the OpenAI node's real output shape; the parsers accept several shapes but none was seen live. The Wikidata `getItemStatements` P856 response shape is also unverified (paid, blocked by D-B1).
- [ ] The workflow code was written as n8n SDK source in a temporary folder that is not in this repo. If the n8n instance is lost, the workflows are lost with it: export them (n8n's export, or the n8n MCP `get_workflow_details`) if they need to live in git.
