# Agent build specs: how to build each agent in n8n

2 Dec 2026 · **Build spec. The agents have since been built in n8n: see [AGENTS_BUILT.md](AGENTS_BUILT.md).** · Builds the cast in [AGENT_STORY.md](AGENT_STORY.md)

This document says, for each agent, what it must do, which API answers each question, where the LLM decides, and what it returns. It does not contain workflow code. Everything below was read on 2 Dec 2026 from the live n8n server (through the n8n MCP), the live AirnodeHub catalogue and this repo.

---

## Read this first: three things that changed

### 1. AirnodeHub moved its listings (blocks every paid call)

The old listing addresses (`https://airnode-gleif.fly.dev/`, `airnode-companies-house`, `airnode-briefpixel`, `airnode-publicaml`, `airnode-kleros-scout`, `airnode-web3bio`) **no longer exist** (DNS answers NXDOMAIN). Every listing now lives at one address with a slug:

| Listing | New address |
| --- | --- |
| GLEIF | `https://airnodes.api3.org/gleif/` |
| Companies House | `https://airnodes.api3.org/companies-house/` |
| Briefpixel | `https://airnodes.api3.org/briefpixel/` |
| PublicAML | `https://airnodes.api3.org/publicaml/` |
| Kleros Scout | `https://airnodes.api3.org/kleros-scout/` |
| Web3.bio | `https://airnodes.api3.org/web3bio/` |
| Wikidata, Ankr, Benzinga (new to this plan) | `https://airnodes.api3.org/wikidata/`, `/ankr/`, `/benzinga/` |

The Gateway already accepts this form (`pathHosts: ['airnodes.api3.org']`, `src/services/AirnodeClient.ts:50`). But the three live workflows (Counterparty Check `0eDJQ7i1sb5e1SBI`, Wallet Risk Screener `TcFsqdymrig6dUIx`, Due Diligence Analyst `38vVIFw7KogMiVia`) still point at the old addresses, so **they are broken today**. So are `apps/studio/.env.example:50` and `docs/N8N_API.md:45`.

### 2. AirnodeHub now asks for real USDC on Base mainnet (decision needed)

A paid call without payment returns a 402. Decoded, it asks for `exact` payment on **`eip155:8453` (Base mainnet)** in **USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`**: 10000 units, which is $0.01. The catalogue (`https://airnodehub.api3.org/llms.txt`) offers no other network.

The Gateway pays AirnodeHub only in **aUSD on Base Sepolia** by default, and refuses any other token (`src/services/AirnodeClient.ts:51-53` and `:360`). Unless the server's `.env` sets `AIRNODE_NETWORK` / `AIRNODE_ASSET` differently (check on the server), **every paid AirnodeHub call fails** with "The Airnode asks for a token this Gateway will not pay with".

**Free operations still work**, because no payment is involved. Several agents below lean on them on purpose.

| Decision D-B1 | Options |
| --- | --- |
| How do agents pay for data? | **(a)** Switch the Gateway's Airnode payment to USDC on Base mainnet (`AIRNODE_NETWORK=eip155:8453`, `AIRNODE_ASSET=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, `AIRNODE_ASSET_DECIMALS=6`; the token name and version are read from the 402 itself). Then fund each specialist's listing wallet with a few dollars of real USDC on Base. These are server settings only, with no code change. Studio's balances show the x402 token (aUSD), so the USDC balances must be watched on a block explorer. At $0.01 per call, a full rehearsal day costs about $2–5. Agent-to-agent hires stay on test aUSD. **(b)** Ask API3 whether a testnet route still exists. **(c)** Build on free operations only, and leave the paid ones out until (a) or (b). |

The specs below assume **(a)**, and mark every paid call so that (c) is easy to see.

### 3. Studio hires send plain text, never JSON

When Supplier Shield (built in Studio) hires a helper at run time, Studio's policy forces `inputType: "text"` (`apps/studio/lib/n8n/policy.ts:214`). Supplier Shield's AI writes a sentence such as *"Check the company Johnson Matthey PLC, invoice for precious-metal catalysts"*. **So every agent that Supplier Shield hires must understand plain text.** That means Email Sender Check, Counterparty Check and Wallet Risk Screener. Each gets a first LLM step that reads the request. (Agents hired by another n8n workflow with a fixed id, such as Sanctions Screener and Adverse Media hired by Counterparty Check, can be sent JSON.)

---

## What every agent shares

Build these the same way in all five specialists, so each section below only describes what is different.

### Triggers

| Feature | How |
| --- | --- |
| Real jobs | **Zynd Trigger** (`CUSTOM.zyndTrigger`), set to the agent's listing id, `responseMode: onReceived`, credential **Zynd account** (`H8zMrsZ9yX4NkanX`). It hands the workflow `jobId`, `listingId` and `input` |
| Test runs | A **Manual Trigger** named *Test Run* followed by a **Set** node named *Sample Job*, which outputs the same shape (`jobId: "manual-test"`, `listingId`, `input`). The n8n MCP cannot fire the Zynd Trigger, so this pair is how the agent is tested. Existing workflows already do this |

### Reading the request

1. A **Set** node named *Normalise Request* accepts three forms: a JSON object, a JSON string, or plain text.
2. When the input is plain text, or required fields are missing, an **LLM step named *Read the request*** extracts the fields as structured JSON (schema per agent below). This is a real LLM job: it turns a sentence into a query.
3. An **If** node checks that the required fields are present. If not, the agent ends with **Complete Job → failure** and a one-line message saying what to send. The caller is not charged for a failed job.

### Signed data (AirnodeHub)

The **Zynd AirnodeHub** node (`CUSTOM.zyndAirnode`, operation `call`), set for every call like this:

| Setting | Value |
| --- | --- |
| `listingUrl` | The new address from the table above |
| `airnodeOperation` | Exact operation name (per agent below) |
| `maxPaymentUsd` | A fixed ceiling, never chosen by an LLM (`0.01` for every operation used here) |
| `payFrom` / `payFromListingId` | `listing` / the job's `listingId`, so the agent pays from its own wallet |
| `failIfUnverified` | `true` |
| On error | Continue. A failed source is noted in the answer, not fatal (except the first lookup that everything else depends on) |

The node returns `listingUrl`, `operation`, `parameters`, `data`, `attestation` (`airnode, requestHash, timestamp, data, signature`), `verification` and `payment`. **Keep all of it.** Studio needs the full attestation to re-check and seal a fact (`apps/studio/lib/n8n/helper-sources.ts`).

### Sample data (mocks)

An **HTTP Request** node calls the *Zynd Demo Mocks* workflow (B1), for example `POST https://n8n-gateway.zynd.ai/webhook/mock/rdap`. A mock answer always has `sample: true` and goes into `sampleSources[]`, never into `sources[]`.

### The LLM

| Setting | Value |
| --- | --- |
| Node | **OpenAI** (`@n8n/n8n-nodes-langchain.openAi` v2.3), resource `text`, operation `response` (Responses API) |
| Credential | **OpenAI account** (`cfxAkDUTr1FTbJ1u`) |
| Model | `gpt-6.1-sol` (already used by the Analyst) |
| Reasoning effort | `low` (speed; the gates need under 90 s end to end) |
| Output | `textFormat` → `json_schema`, `strict: true`, so each step returns fields the next node can rely on |
| Other | `store: false`; on error continue; a fixed template answer when the LLM fails, as the Analyst already does |

**The pattern for every judgment:** the LLM *decides* and returns JSON, and ordinary nodes *carry out* the decision (call this operation, hire this agent). Do not hand AirnodeHub tools to a free-running AI agent. Fixed nodes keep every signed answer easy to collect for `sources[]`, keep prices fixed, and make the 5-out-of-5 stable-verdict gate reachable.

### Hiring another agent

The **Zynd** node (`CUSTOM.zynd`), operation `callAgent`:

| Setting | Value |
| --- | --- |
| `agentId` | The helper's fixed `zns:` entity id (found once, written in) |
| `inputType` | `json` (only Studio's runtime hires are forced to text) |
| `maxPaymentUsd` | Fixed: the helper's price |
| `requireVerified` | `true`: the Gateway refuses to hire a helper whose passport it cannot verify, and nothing is paid |
| `payFrom` / `payFromListingId` | `listing` / the job's `listingId` |
| On error | Continue; the answer says the check could not be done |

### The answer

**Complete Job** (`CUSTOM.zynd`, operation `completeJob`, outcome `success`) with one JSON object. Every specialist returns at least:

| Field | Meaning |
| --- | --- |
| `agent` | The agent's name |
| `verdict` | Agent-specific, short words (see each agent) |
| `summary` | One or two plain sentences that a non-developer can read; Supplier Shield quotes these |
| `findings[]` | `{ code, severity, message, evidence }`; `evidence` names the source or quotes the text |
| `sources[]` | Signed rows: `{ label, listingUrl, operation, parameters, attestation, paidUsd }`. **At most 6** (Studio keeps 6 per helper, 8 per run) |
| `sampleSources[]` | `{ label, service, data, sample: true }` |
| `cost` | `{ dataUsd, hiresUsd, llm: "model, tokens" }` |
| `checkedAt` | ISO time |

When something goes wrong, the agent uses **Complete Job → failure** and says why in one line.

### Listing on Zynd

| Feature | How |
| --- | --- |
| Create | Through the Gateway's `/internal/v1` with a JWT minted in the container, as done for the first three. Tag `zynd-airnodehub-showcase`, category `compliance` |
| Summary | The one-liner from AGENT_STORY.md. **200 characters at most** (AgentDNS rejects longer) |
| Findable | Supplier Shield's builder finds helpers with a word search. Put the words a non-developer would type in the summary and tags (*email, supplier, invoice, company, wallet, sanctions, news*) |
| Wallet | Each listing wallet pays its own data and hires. Fund it by **transfer**: the aUSD faucet only mints to the caller (limit 10 per account). With D-B1 (a), it also needs a little USDC on Base mainnet |

### Testing (free)

1. `validate_workflow`, then `test_workflow` with **pinned data** for the paid nodes and the hires. Nothing is paid and nothing is written.
2. Pin one recorded real AirnodeHub answer per operation, captured once in rehearsal, so tests use real shapes.
3. After that, one real run per test case through *Test Run* (paid data, no hire income). Then one real hire through Zynd.

### n8n gotchas already met

- n8n's expression sandbox refuses a field named `caller`. Do not read `$json.caller` in expressions.
- A test run skips the hire income but pays for the data, so the wallet drains a little on every test run.

---

## B1 · Zynd Demo Mocks (service, not an agent)

**Purpose:** stands in for services that AirnodeHub does not offer, answering in each real service's response shape. Going live later means changing one URL.

**Build:**

| Feature | How |
| --- | --- |
| One workflow, several endpoints | A **Webhook** node per path, each followed by a lookup and a **Respond to Webhook** node |
| Test data in one place | An n8n **data table** `demo_mock_data` with columns `service`, `key`, `response` (JSON text), `note`. Editing a value never means editing the workflow |
| Unknown input | Answer the real service's "not found" response (status and body) |
| Every answer | Carries `sample: true` |
| Access | A shared header secret (Header Auth credential) so only our workflows call it |

**Endpoints:**

| Path | Real service it stands for | Shape to copy | Rows needed |
| --- | --- | --- | --- |
| `/mock/rdap` | RDAP domain lookup (RFC 9083), e.g. `rdap.org/domain/<name>` | `objectClassName: "domain"`, `ldhName`, `status[]`, `events[]` (`registration`, `last changed`, `expiration`), `entities[]` with `roles: ["registrar"]`, redacted registrant | `johnson-matthey-plc.co`: registered 6 days before the demo, privacy on. `matthey.com`: registered decades ago (or use the real RDAP, D-S6) |
| `/mock/dns` | DNS-over-HTTPS JSON (Google / Cloudflare `application/dns-json`) | `Status` (0 = found, 3 = NXDOMAIN), `Question[]`, `Answer[]` with `name`, `type` (16 TXT, 15 MX), `data` | Look-alike: SPF `v=spf1 ?all`, no `_dmarc` record, an MX at a cheap mail host. Genuine: SPF with `-all`, DMARC `p=reject`, corporate MX |
| `/mock/sanctions` | OpenSanctions `POST /match/{dataset}` | `responses: { <queryId>: { status, results: [ { id, caption, schema, properties: { name[], birthDate[], nationality[], position[] }, datasets[], score, match, features } ], total } }` | 10–20 **fictional** people and one fictional company. One near-match for Run 3's Northwind director. Nothing resembling a real Johnson Matthey officer |
| `/mock/wallet-activity` | Ankr `ankr_getTransactionsByAddress` (an AirnodeHub listing, so real data can replace it) | Ankr's answer: `transactions[]` with `blockNumber`, `timestamp`, `from`, `to`, `value`, `hash`, plus `nextPageToken` | Scam wallet: first seen 3 days ago, 2 transactions. Wallet on file: first seen in March, regular payments |
| `/mock/company` (Run 3 only) | Companies House profile and officers | Companies House JSON, as AirnodeHub returns it | Northwind Metals Ltd, fictional; its director has no birth year |

**Cost:** nothing. **Test:** call each path with a known key, an unknown key and a missing body.

---

## B3 · Sanctions Screener (new)

**Job it sells:** telling real sanctions matches from false alarms (job 4, *applies expertise*).

| Listing | Value |
| --- | --- |
| Name | Sanctions Screener (new listing) |
| Price | $0.02 per batch |
| Summary (≤200) | Screens people and companies against sanctions and politically-exposed-person lists, and tells real matches from false alarms, with reasons. |
| Hired by | Counterparty Check (JSON) |

**Input:** `subjects[]` of `{ name, type: person|company, birthMonthYear?, nationality?, role?, country? }`, at most 20 per batch. Plain text is also accepted ("screen these directors: …"), read by the LLM.

**Steps:**

1. **Read the request**: Normalise; the LLM reads it only when the input is text.
2. **Look up candidates**: one call to `/mock/sanctions` with every subject as a separate query (OpenSanctions takes a batch in one request).
3. **Check disqualified directors (real, signed, free)**: for each *person*, Companies House `searchDisqualifiedOfficers`. A disqualified director is a real, checkable red flag, and it makes this agent more than a mock wrapper.
4. **Triage (LLM)**: for each subject, compare every candidate on name variants and transliteration, birth year, nationality and role.
   - Different birth year or nationality → **no match**, with the reason.
   - Strong agreement on several identifiers → **match**.
   - Too few identifiers to decide → **possible match: a person must confirm**. The rubric says it **never clears on name alone**.
5. **Answer.**

**APIs:**

| Question | Service | Operation | Price | Real / sample |
| --- | --- | --- | --- | --- |
| Is this person or company on a sanctions or PEP list? | OpenSanctions (mock) | `/mock/sanctions` | free | **Sample** |
| Is this person a disqualified UK director? | Companies House via AirnodeHub | `searchDisqualifiedOfficers` | free | Real, signed |

**LLM output schema (triage):** per subject `{ subjectIndex, result: match|possible|none, candidates: [ { candidateId, call, reasons[] } ], needsHuman: bool }`.

**Output:** `verdict` (`clear` / `possible-match` / `match`, the worst over all subjects), `subjects[]` with the per-subject result and reasons, `findings[]`, `sources[]` (disqualification searches), `sampleSources[]` (the list lookup).

**Cost per run:** data $0, LLM about $0.003–0.006 (12 officers, low effort). Price $0.02.

**Test cases (pinned):** Johnson Matthey's real officers → all `none`. Northwind director with no birth year → `possible`. A fictional exact match (name, birth year and nationality agree) → `match`. Empty `subjects` → failure.

---

## B4 · Adverse Media Analyst (new)

**Job it sells:** reads the news and keeps only what is truly adverse (jobs 1 and 2: *reads messy input*, *settles ambiguity*).

| Listing | Value |
| --- | --- |
| Name | Adverse Media Analyst (new listing) |
| Price | $0.03 per search |
| Summary (≤200) | Searches the news on a company or person and reports only what is truly adverse (fraud, sanctions, lawsuits, regulators), sorted and cited. |
| Hired by | Counterparty Check (JSON); reusable by other agents |

**Input:** `name`, `aliases[]`, `country`, `sector`, `sinceMonths` (default 24), or plain text.

**Steps:**

1. **Read the request** (LLM only when text). Build the search name: strip "PLC / Ltd / Group" and add aliases.
2. **Ranked search (free)**: Briefpixel `getContext` with a plain-words task: *"Adverse news about Johnson Matthey (UK, chemicals): fraud, sanctions, corruption, lawsuits, regulators, environmental, financial distress, last 24 months"*. It returns one summary per event with its sources and dates.
3. **Keyword sweep (free)**: Briefpixel `listArticles` with `q` = name, `language: en` and a date bound, so nothing ranked away is missed.
4. **Read the top stories (free)**: Briefpixel `getArticle` for the 3 most likely adverse items, so the LLM judges the full text, not the headline.
5. **Judge (LLM)**:
   - Drop namesakes (a different Johnson, another company with a similar name).
   - Sort each remaining item into fraud, sanctions, corruption, litigation, regulatory, environmental/social, financial distress, or **not adverse** (results, share moves, products, PR).
   - Merge duplicate stories, then rate severity (high / medium / low) and recency.
6. **Answer.** "Nothing adverse" must say what was searched (sources, words, period).

**APIs:**

| Question | Service | Operation | Price | Real / sample |
| --- | --- | --- | --- | --- |
| Which reported events matter for this task? | Briefpixel via AirnodeHub | `getContext` | free | Real, signed |
| Every article that mentions the name | Briefpixel | `listArticles` | free | Real, signed |
| The full text of one article | Briefpixel | `getArticle` | free | Real, signed |
| *(optional)* Finance newswire | Benzinga via AirnodeHub | `news` | $0.01 | Real, signed. Mostly US tickers; leave it out unless Briefpixel finds nothing |

**LLM output schema:** `findings[]` of `{ category, severity, date, headline, why, articleSlug, sourceIndex }`, `droppedAsNamesake[]`, `searched: { words, since, services }`.

**Output:** `verdict` (`nothing-adverse` / `adverse-low` / `adverse-high`), `findings[]`, `sources[]` (the Briefpixel answers behind kept findings, at most 6).

**Cost per run:** data $0, LLM about $0.005–0.01 (article text is the biggest input; cap each article at about 2,000 words). Price $0.03.

**Risks:** Briefpixel covers technology, gaming, streaming, sports and **finance** only, so coverage of a chemicals firm may be thin. Rehearse with Johnson Matthey and record what comes back (decision D-S3).

**Test cases:** Johnson Matthey (record the real result). A known namesake case (a common name). An empty result → "nothing adverse" with what was searched.

---

## B5 · Counterparty Check (upgrade of `0eDJQ7i1sb5e1SBI`)

**Jobs it sells:** picks the right company (2), walks its ownership (3), reads filings for warning signs (4), decides whom to screen and hires them (3). This is the "agent that hires agents that hire agents" moment.

| Listing | Value |
| --- | --- |
| Name | Counterparty Check (keep listing `742b9b1f-af85-409e-a10d-800d92cb202e`, entity `zns:0ee8bb9aaa5d8f682756b6eba5591855`) |
| Price | $0.10 today in the plan. **See the budget below: $0.12 is needed** (decision D-B2) |
| Summary (≤200) | Finds the right company among look-alikes, traces who owns it, reads its filings for warning signs, and screens its people. Every fact is signed. |
| Hired by | Supplier Shield (**plain text**) |

**Input:** `companyName`, optional `companyNumber`, `lei`, `country`, `context` (e.g. "invoice for precious-metal catalysts"). Usually arrives as one sentence.

**Steps:**

1. **Read the request (LLM)** → `{ companyName, companyNumber?, lei?, country?, context? }`.
2. **Find candidates (free, real, signed)**:
   - GLEIF `searchLegalEntities` by name, narrowed by jurisdiction when known (up to 20 candidates per page).
   - For UK companies, also Companies House `searchCompanies` (active and dissolved).
3. **Pick the entity (LLM)**: from a trimmed candidate list (name, number, status, legal form, jurisdiction, address, creation date, whether GLEIF reports a parent), choose the one that fits the context, and explain why and why the others lost. If no candidate is clearly right, stop with verdict `needs-confirmation` and list the top 3. Do not guess.
4. **Read the register (paid, fixed set)**: Companies House `getCompanyProfile`, `listCompanyOfficers`, `listPersonsWithSignificantControl`, `listFilingHistory` (latest 25). Only when the profile says `has_insolvency_history`, also `getInsolvency`.
5. **Walk the ownership (LLM chooses, bounded)**: after each answer, the LLM picks the next call from an allowed list, or stops:
   - GLEIF `getUltimateParentRelationship` or `getUltimateParentReportingException`.
   - GLEIF `getDirectParentRelationship` or `getDirectParentReportingException`.
   - Companies House `getCorporateEntityPsc`, when a controller is itself a company.

   It stops at the ultimate parent, or when a record says none is reported. **At most 2 paid hops** within the budget (the story said up to 4). Build it as a loop with a hard counter, not a free-running AI agent.
6. **Read the filings for red flags (LLM, written rubric)**. Each flag must name the filing or field behind it.
   - Accounts or confirmation statement overdue.
   - Registered office changed, followed by director resignations.
   - Recently incorporated.
   - Dormant accounts on a trading company.
   - SIC codes that don't fit the invoice context.
   - Insolvency, charges, or a controller that is a legal person or protected.
7. **Decide whom to screen (LLM)**:
   - Officers, individual controllers and the parent company go to the **Sanctions Screener** as one batch.
   - The company goes to the **Adverse Media Analyst**, plus the parent when it sits in a different country.
8. **Hire (fixed nodes)**:
   - Sanctions Screener: `maxPaymentUsd 0.02`.
   - Adverse Media Analyst: `maxPaymentUsd 0.03`, once, or twice when the parent is abroad.

   Both are sent JSON with `requireVerified: true` and paid from this listing. A failed hire is noted and lowers the verdict to `caution`.
9. **Verdict (LLM)**: `clear` / `caution` / `fail`, with a plain summary. `fail` means dissolved, not found, insolvent, or a sanctions `match`. `caution` means a possible match, high-severity adverse news, or unconfirmed sources.
10. **Answer.**

**APIs:**

| Question | Service | Operation | Price | Real / sample |
| --- | --- | --- | --- | --- |
| Which legal entities have this name? | GLEIF | `searchLegalEntities` | free | Real, signed |
| Which UK companies have this name? | Companies House | `searchCompanies` | free | Real, signed |
| Status, age, office, SIC codes, overdue flags | Companies House | `getCompanyProfile` | $0.01 | Real, signed |
| Directors and secretaries, with dates | Companies House | `listCompanyOfficers` | $0.01 | Real, signed |
| Who controls it | Companies House | `listPersonsWithSignificantControl` | $0.01 | Real, signed (this answers the plan's "to confirm": it exists) |
| What it filed, and when | Companies House | `listFilingHistory` | $0.01 | Real, signed (new; the red-flag rubric needs it) |
| A corporate controller's details | Companies House | `getCorporateEntityPsc` | $0.01 | Real, signed (ownership hop) |
| Insolvency cases | Companies House | `getInsolvency` | $0.01 | Real, signed (only when flagged) |
| Accounting parent, or why none is reported | GLEIF | `getUltimateParentRelationship` / `…ReportingException`, `getDirectParent…` | $0.01 each | Real, signed (ownership hop) |
| Sanctions screen of the people | Sanctions Screener (hire) | `callAgent` | $0.02 | Hire |
| Adverse news | Adverse Media Analyst (hire) | `callAgent` | $0.03 | Hire |

**Budget per run (Johnson Matthey):**

| Item | Cost |
| --- | --- |
| Free lookups (GLEIF and CH search) | $0 |
| 4 register reads | $0.04 |
| Ownership: 1 hop (JM PLC is the top of its group) up to 2 | $0.01–0.02 |
| Hires: Sanctions + Adverse Media | $0.05 |
| LLM: 5 small steps, low effort | about $0.01 |
| **Total** | **$0.11–0.12** |

At $0.10 it loses money on every run. **D-B2:** raise the price to **$0.12** (Supplier Shield then pays $0.03 + $0.12 + $0.04 = $0.19 of its $0.25 and still keeps about $0.05), or drop `listFilingHistory` and lose the filing rubric. Recommendation: $0.12.

**Sources (open item O2):** its own signed rows can exceed 6 (2 free searches + 4 register reads + 1–2 hops), and the Adverse Media rows come on top. Proposal:

- Keep the 6 that the findings rest on, in this order: profile, officers, PSC, filings, GLEIF entity search, parent.
- Pass the hired agents' signed rows in a separate `hiredSources[]`, so Studio can decide.

**LLM output schemas:**

- *Pick*: `{ chosen: { lei, companyNumber }, confidence: high|medium|low, why, rejected: [ { name, reason } ] }`.
- *Next hop*: `{ action: call|stop, operation, parameters, why }`.
- *Rubric*: `redFlags: [ { code, severity, evidence, why } ]`.
- *Screen plan*: `{ sanctionsSubjects: [...], mediaSubjects: [...] }`.
- *Verdict*: `{ verdict, summary, reasons[] }`.

**Output:** `identity`, `pickedBecause`, `ownership[]` (chain to the ultimate parent), `officers[]`, `redFlags[]`, `screening: { sanctions, media }`, `verdict`, `summary`, `sources[]`, `hiredSources[]`, `cost`.

**Test cases (pinned):**

- "Johnson Matthey" with no number → picks the PLC (00033774, LEI 2138001AVBSD1HSC6Z10), and explains why not the subsidiaries.
- The same with a number → skips the pick.
- Northwind (Run 3, sample company from `/mock/company`) → `caution`.
- A dissolved company → `fail`.
- Sanctions hire fails → `caution`, and the summary says so.

**Also fix:** switch the existing nodes to the new listing addresses (see the top of this document).

---

## B2 · Email Sender Check (new)

**Job it sells:** reads a supplier email and says whether it really comes from them (job 1, *reads messy input*).

| Listing | Value |
| --- | --- |
| Name | Email Sender Check (new listing) |
| Price | $0.03 per email |
| Summary (≤200) | Reads a supplier email and says whether it is really from them: look-alike domains, domain age, mail records and pressure tactics, with reasons. |
| Hired by | Supplier Shield (**plain text**: the pasted email plus a sentence) |

**Input:** `from`, `replyTo?`, `subject`, `body`, `claimedCompany?`, `knownDomain?` (from Sam's notebook). Usually the whole email pasted as text.

**Steps:**

1. **Read the request (LLM)**: split the pasted text into `from`, `replyTo`, `subject`, `body` and the claimed company.
2. **Pull out the domains (plain code)**: sender, reply-to, and any links in the body.
3. **Find the real domain**:
   - When the request gives `knownDomain`, use it (the notebook).
   - Otherwise ask Wikidata: `searchItems` (free) for the company, then `getItem` ($0.01). The official-website property (P856) gives the real domain as a **signed** fact. This answers the plan's "it does not know what the company's real domain is".
4. **Domain facts (sample)**: `/mock/rdap` for the sender domain (age, registrar, privacy) and `/mock/dns` for SPF, DMARC and MX. Also for the real domain, unless D-S6 says to use real RDAP and DNS for it.
5. **Judge (LLM)**:
   - Compare the domains: added words, a swapped domain ending, hyphens, misspellings. Is `johnson-matthey-plc.co` a look-alike of `matthey.com`?
   - Read the email for fraud cues and **quote them**: changed payment details, deadline pressure, secrecy or "usual contact is away", a new channel ("reply here rather than calling"), an odd amount.
   - Combine the clues into one verdict.
6. **Answer.**

**APIs:**

| Question | Service | Operation | Price | Real / sample |
| --- | --- | --- | --- | --- |
| What is the company's real website? | Wikidata via AirnodeHub | `searchItems` → `getItem` (P856) | free + $0.01 | Real, signed |
| When was the sender domain registered, and by whom? | RDAP / WHOIS | `/mock/rdap` | free | **Sample** (the look-alike domain is never registered) |
| Does the domain have SPF, DMARC, MX? | DNS-over-HTTPS | `/mock/dns` | free | **Sample** (real for the genuine domain if D-S6) |

**LLM output schema:** `{ verdict: genuine|suspicious|likely-impersonation, lookalike: { senderDomain, realDomain, technique }, cues: [ { cue, quote } ], domainFacts: [ { fact, sourceIndex } ], summary }`.

**Output:** `verdict`, `findings[]` (each quoting the email text or naming the record), `sources[]` (Wikidata), `sampleSources[]` (RDAP, DNS), `summary`.

**Cost per run:** data $0.01 (Wikidata; $0 when the notebook gives the domain), LLM about $0.005. Price $0.03.

**Test cases (pinned):** Run 1 genuine email from `matthey.com` → `genuine`. Run 2 scam email → `likely-impersonation`, quoting "please reply here rather than calling". An email with no sender line → it still judges the body, and says the sender is unknown.

---

## B6 · Wallet Risk Screener (upgrade of `TcFsqdymrig6dUIx`)

**Job it sells:** judges whether a wallet plausibly belongs to whoever claims it (jobs 4 and 5: *applies expertise*, *settles conflicts*). The API answers "is it risky", and this agent also answers "whose is it".

| Listing | Value |
| --- | --- |
| Name | Wallet Risk Screener (keep listing `2f61c19a-8116-495e-88ef-25e79d1e4758`, entity `zns:7e2b5c1f9628fe2429a9d663bd03111b`) |
| Price | $0.04 per check |
| Summary (≤200) | Screens a wallet before you pay it and judges whether it plausibly belongs to who claims it, in plain words. Every fact is signed. |
| Hired by | Supplier Shield (**plain text**), only when the wallet differs from the one on file |

**Input:** `address`, `chain`, `claimedOwner: { name, domain? }`, `walletOnFile?`. Usually one sentence.

**Steps:**

1. **Read the request (LLM)** → the fields above. Check the address format before paying for anything.
2. **Compare with the wallet on file (plain code)**: same or different, said plainly.
3. **Risk screen (paid)**: PublicAML `enrichAddresses`, and Kleros Scout `getAddressTags` (EVM chains only).
4. **Identity (free first)**: Web3.bio `resolveNames` (free). Only if it finds a name, also `getProfiles` ($0.01) for the linked websites and socials. Those links are what the ownership judgment compares with the claimed company's domain.
5. **Activity**: first-seen date and number of transactions, from `/mock/wallet-activity`. The mock answers in Ankr's shape, so switching to the real, signed Ankr `ankr_getTransactionsByAddress` ($0.01) is a URL change (D-S6). Real data needs the scam wallet to actually have been created a few days before, on a mainnet that Ankr indexes.
6. **Judge (LLM)**:
   - **Ownership:** do the linked identities point to the claimed company or its domain? (`linked` / `no-link` / `contradicts`)
   - Weigh labels that disagree across PublicAML, Kleros and Web3.bio.
   - Read the activity against the story ("our treasury wallet", but first seen 3 days ago).
   - State the difference from the wallet on file.
7. **Answer.**

**APIs:**

| Question | Service | Operation | Price | Real / sample |
| --- | --- | --- | --- | --- |
| AML risk, sanctions exposure, attribution | PublicAML via AirnodeHub | `enrichAddresses` | $0.01 | Real, signed |
| Community labels for the address | Kleros Scout | `getAddressTags` | $0.01 | Real, signed |
| Names behind the address (ENS, Farcaster, Lens…) | Web3.bio | `resolveNames` | free | Real, signed |
| Linked websites and socials | Web3.bio | `getProfiles` | $0.01 | Real, signed (only when a name exists) |
| First seen, number of transactions | Ankr shape | `/mock/wallet-activity` (or Ankr `ankr_getTransactionsByAddress`) | free (or $0.01) | **Sample** (or real) |

**LLM output schema:** `{ risk: low|medium|high|blocked, ownership: linked|no-link|contradicts, matchesWalletOnFile: bool, reasons: [ { reason, sourceIndex } ], summary }`.

**Output:** `risk`, `ownership`, `reasons[]`, `screening` (as today), `sources[]` (at most 4), `sampleSources[]`, `summary`.

**Cost per run:** $0.02 (fresh wallet: no names, mock activity) to $0.04 (named wallet with real activity), plus LLM about $0.005. At $0.04 it only breaks even in the worst case. That is acceptable for the demo, or raise the price to $0.05 (D-B2).

**Watch in rehearsal:** for a brand-new wallet PublicAML is likely to answer **not found / unscored**, not "low risk". The current code then says `unknown`. The story line "low risk on paper" must match whatever it really answers. A likely better line: *"No history at all: it was not used before this week."*

**Test cases (pinned):**

| Wallet | Expected |
| --- | --- |
| Wallet on file | Low risk, matches the file |
| Scam wallet | `no-link`, new, does not match the file |
| Tornado Cash Router `0xd90e2f…F31b` | `blocked` |
| vitalik.eth | Named, so ownership is `contradicts` when the claimed owner is Johnson Matthey |

**Also fix:** switch to the new listing addresses.

---

## B7 · Plain pipeline (cold open; not listed)

**Purpose:** shows on stage what a fixed pipeline concludes: **PASS** on the scam.

| Feature | How |
| --- | --- |
| Trigger | Manual trigger or a one-field n8n Form (paste the email). No Zynd listing |
| Steps | The same lookups with no LLM: GLEIF `searchLegalEntities` (free) and Companies House `searchCompanies` (free) on the company name → "Company: verified". PublicAML `enrichAddresses` ($0.01) on the wallet → "Wallet: low risk" (or "no record", see the B6 warning). Add up a score → **PASS** |
| What it must not do | Read the email body, compare the domain, or compare with the notebook. Those are the gaps the demo exposes |
| Output | A three-line result that is big enough to read on stage |

**Cost:** $0–0.01 per run.

---

## Supplier Shield (built in Studio, not in n8n)

Supplier Shield is built by chat in Studio (B13). For it to work, the specialists above must provide:

1. **Findable listings.** Studio's builder searches the registry with words, so the summaries must contain *email*, *supplier*, *company*, *wallet*.
2. **Plain-text input** (see the top of this document).
3. **A `verdict` and a `summary`** that Shield can weigh and quote, and **signed `sources[]`** that Studio seals.
4. **Prices that fit**: hires of at most $0.25 each (`RUNTIME_HIRE_MAX_USD`) and at most 3 per question (`RUNTIME_HIRES_PER_QUESTION`, `apps/studio/lib/builder/network.ts`). Email $0.03 + Counterparty $0.12 + Wallet $0.04 = $0.19 of Shield's $0.25.

---

## The old agents that use the dead addresses

The Due Diligence Analyst (`38vVIFw7KogMiVia`) and the Procurement Desk that hires it (`OUdZ8Xm6V9YX0aO6`) depend on the old Counterparty Check, Wallet Risk Screener and Briefpixel address. Whatever D-S1 decides, they need the new addresses or they stay broken. Note that the Analyst's input contract changes once Counterparty Check returns the new output.

---

## Build order, cost and checks

| Step | What | Paid? |
| --- | --- | --- |
| 0 | Decide D-B1 (how data is paid) and D-B2 (prices). Check the server `.env` for `AIRNODE_*` | No |
| 1 | B1 Mocks + data table | No |
| 2 | B3 Sanctions Screener, B4 Adverse Media: build, pinned tests, listings, fund wallets | Free data; listing wallets need aUSD |
| 3 | B5 Counterparty Check upgrade (needs 2's entity ids) | Yes: about $0.06 of data per real run |
| 4 | B2 Email Sender Check, B6 Wallet Risk Screener | Yes: $0.01–0.04 per real run |
| 5 | B7 Plain pipeline | About $0.01 |
| 6 | Studio B8–B10, then build Supplier Shield and rehearse (B13) | Yes |

**Rehearsal spend estimate (data only, with D-B1 (a)):** one Run 2 is about $0.08 of USDC (Counterparty $0.06, Wallet $0.02). Running the gates (3 inputs × 5 runs) plus debugging is about **$3–5 of real USDC**, plus OpenAI at roughly $0.03 per Shield run.

**Before each agent is called done:**

- `validate_workflow` passes.
- Every pinned test case gives the expected verdict.
- One real run returns signed sources that the Gateway's `verify` accepts.
- The listing summary is 200 characters or fewer.
- The wallet balance is recorded.

## Decisions added by this document

| ID | Decision | Recommendation |
| --- | --- | --- |
| D-B1 | How agents pay AirnodeHub now that it asks for USDC on Base mainnet | (a) switch the Gateway's Airnode payment to Base mainnet USDC and fund the listing wallets with a few dollars |
| D-B2 | Prices | Counterparty Check **$0.12** (not $0.10); Wallet Risk Screener $0.04, or $0.05 for a margin |
| D-B3 | Wallet activity: mock or real Ankr | Mock in Ankr's shape now; real only if the scam wallet really is created days before the demo |
| D-B4 | Email Sender Check: where the real domain comes from | Sam's notebook when present, otherwise Wikidata (signed) |
