# Demo story v2: "The company is real. The email isn't."

2 Dec 2026 · **Plan only. Nothing here is built.** · Replaces the story (not the Studio screens) of [STUDIO_DEMO.md](../STUDIO_DEMO.md) Flow A · How to build each agent: [AGENT_BUILD_SPECS.md](AGENT_BUILD_SPECS.md)

> **Read before building (found 2 Dec 2026, see [What reading the live services changed](#what-reading-the-live-services-changed)):** AirnodeHub moved every listing to `https://airnodes.api3.org/<slug>/`, so the three live showcase workflows are broken. It also now charges real USDC on Base mainnet, which the Gateway does not pay by default (decision D-B1).

## Why the story changes

The first plan (the Zynd × AirnodeHub deck, Nov 2026) showed three agents. Two of them, Counterparty Check and Wallet Risk Screener, are an API call followed by a scoring step. Today only the Due Diligence Analyst has an LLM, and it only writes the summary. A technical audience will ask: *"Why would I pay an agent? I can call Companies House myself."* For those two agents, that is a fair question.

The new story answers it on stage. **Every agent in the demo does a job that the raw API cannot do:** it reads something messy, picks between look-alikes, decides its own next step, applies expertise, or settles a disagreement between sources. The data underneath stays real and signed wherever AirnodeHub has it.

**The line to remember:** *The LLM does the thinking. AirnodeHub signs the facts. Zynd pays every agent and proves who did what.* Every claim an agent makes points at a record that can be checked, so nobody has to take the LLM's word for anything.

## The test every agent must pass

Before an agent goes into the demo, it has to pass this test:

> If a developer sent the same question straight to the API, would they get the same answer?
> If yes, it is not an agent. Cut it or give it a real job.

An agent earns its place by doing at least one of these, visibly:

| # | Job | Example in this demo |
| --- | --- | --- |
| 1 | **Reads messy input** (emails, invoices, filings, articles) | Email Sender Check reads the supplier's email for pressure tactics |
| 2 | **Settles ambiguity** | Counterparty Check picks the right "Johnson Matthey" out of many companies with that name |
| 3 | **Chooses its own path** | Supplier Shield hires two agents for one invoice and three for another |
| 4 | **Applies expertise** | Sanctions Screener decides that a name match is not the same person |
| 5 | **Settles conflicts** | Supplier Shield: the company checks out, but the request does not, so the answer is Stop |

## Using real, faked and hardcoded data

The owner's rule (2 Dec 2026): use AirnodeHub APIs where they exist. Other services may be **faked with hardcoded test data**, as long as a real service exists that does the same job. The point is to show the agents and the economy, not to integrate every vendor.

How we fake things:

1. **Fake the service, never the agent.** A faked service is a small mock endpoint that answers in the real service's response shape. The agent calls it exactly as it would call the real one, and its LLM step is real. Going live later means changing a URL.
2. **Label everything faked.** AirnodeHub facts get a seal after Studio re-checks the signature (C13). Facts from a mock show a **Sample data** label, the same rule Studio already uses for staged data. On stage, the presenter says "sample" out loud.
3. **Keep all test data in one place** (see [Test data](#test-data)), so every run and rehearsal uses the same values.
4. **The mocks hold no real people.** Every person in the mock sanctions list is fictional. A real company's real directors never appear next to a sanctions entry, even as a near-miss.

## What reading the live services changed

Read on 2 Dec 2026 from the live n8n server (through the n8n MCP), the AirnodeHub catalogue (`https://airnodehub.api3.org/llms-full.txt`) and the code. The details and the per-agent build steps are in [AGENT_BUILD_SPECS.md](AGENT_BUILD_SPECS.md).

1. **AirnodeHub moved its listings.** The `airnode-*.fly.dev` addresses no longer exist (NXDOMAIN). Every listing is now at `https://airnodes.api3.org/<slug>/` (`gleif`, `companies-house`, `briefpixel`, `publicaml`, `kleros-scout`, `web3bio`). The Gateway already accepts this form. The live Counterparty Check, Wallet Risk Screener and Due Diligence Analyst workflows still use the old addresses, so **they are broken today**.
2. **AirnodeHub now asks for real USDC on Base mainnet** (`eip155:8453`, $0.01 = 10000 units per call). By default the Gateway pays only aUSD on Base Sepolia, and refuses anything else (`src/services/AirnodeClient.ts:360`). Paid data calls fail until decision **D-B1** is made. Free operations still work.
3. **Studio hires send plain text.** Studio's runtime hires must use `inputType: "text"` (`apps/studio/lib/n8n/policy.ts:214`). So every agent that Supplier Shield hires needs an LLM step that reads a sentence. JSON only works between n8n agents hired by fixed id.
4. **More of the data can be real.** Free or cheap, signed AirnodeHub operations replace guesses in this plan:
   - Companies House `listPersonsWithSignificantControl` exists (the "to confirm" below is answered), and so do `listFilingHistory` and `getCorporateEntityPsc`.
   - Companies House `searchDisqualifiedOfficers` (free) gives the Sanctions Screener a real check next to its mock list.
   - Wikidata `getItem` (official website) gives Email Sender Check the company's real domain as a signed fact.
   - Briefpixel `getContext` (free) ranks news for a task described in plain words.
   - Ankr `ankr_getTransactionsByAddress` could replace the wallet-activity mock.
5. **Counterparty Check costs more than $0.10 to run:** about $0.11–0.12 with four register reads, one or two ownership hops and two hires. See **D-B2**.
6. **A new wallet is probably "not found", not "low risk".** PublicAML marks a wallet it has never seen as not found or unscored, and the current Wallet Risk Screener calls that `unknown`. The Run 2 line must match what it really answers in rehearsal.

---

## The cast

Six agents. Developers build five of them in n8n and list them on Zynd. Priya, who is not technical, builds the sixth, Supplier Shield, by chatting in Studio, and it hires the others.

```
Sam's assistant ──$0.25──▶ Supplier Shield (Priya, Studio)
                              ├──$0.03──▶ Email Sender Check
                              ├──$0.10──▶ Counterparty Check ──$0.02──▶ Sanctions Screener
                              │                               └──$0.03──▶ Adverse Media Analyst
                              └──$0.04──▶ Wallet Risk Screener   (only when the wallet is new or changed)
```

| Agent | Built by | Status | Listing |
| --- | --- | --- | --- |
| Supplier Shield | Priya, by chat in Studio | New. Built on stage or the day before (decision D-S4) | Created when Priya publishes |
| Email Sender Check | Developer, n8n | **New** | New listing |
| Counterparty Check | Developer, n8n | **Upgrade**: add an LLM, entity resolution, hiring, signed sources | Keep `742b9b1f-af85-409e-a10d-800d92cb202e` |
| Sanctions Screener | Developer, n8n | **New** | New listing |
| Adverse Media Analyst | Developer, n8n | **New** (news moves out of the Due Diligence Analyst) | New listing |
| Wallet Risk Screener | Developer, n8n | **Upgrade**: add an LLM, an ownership judgment, signed sources | Keep `2f61c19a-8116-495e-88ef-25e79d1e4758` |

The existing names stay. They are already in the deck, the registry, the Studio copy ("from Counterparty Check") and the tests. The insides change.

Prices are placeholders in test aUSD. Supplier Shield must cost **$0.25 or less**, because Studio will not hire anything above `RUNTIME_HIRE_MAX_USD` (`apps/studio/lib/builder/network.ts:15`). The prices of everything below it are set so it still keeps a margin.

---

## Agent specs

Each spec follows the registry listing template from the showcase brief. AgentDNS rejects a summary over 200 characters, so each one-liner below fits that limit.

### 1. Supplier Shield (the orchestrator)

| Field | Value |
| --- | --- |
| One-liner | Checks a supplier's payment request before you pay: hires specialist agents, weighs what they find, and answers Clear, Hold or Stop with a next step. |
| For | Finance and accounts-payable staff at small and mid-size firms |
| Built with | Zynd Studio (chat), Zynd registry search and hire |
| Input | The supplier's email or invoice, pasted into chat, plus the question ("Should I pay this?") |
| Also reads | Sam's notebook, but only the pages Sam's mandate allows (`suppliers`, `rules`) |
| Output | Verdict, the reasons (each one names the agent and source behind it), a **Why** box when sources disagree, **Who I asked** (agents, prices, passport state), and a drafted action for Sam to approve |
| Price | $0.25 per check |

**What the LLM does:**

1. **Pulls the facts out of the email:** supplier name, invoice number, amount, due date, wallet, sender address, and *what changed* compared with the notebook (new wallet, new contact, unusual amount).
2. **Plans whom to hire,** following rules from Priya's build prompt:
   - It always hires Email Sender Check when the request arrived by email.
   - It always hires Counterparty Check.
   - It hires Wallet Risk Screener only when the wallet is not the one on file in the notebook.
   - It never hires more than 3 agents, or anything above $0.25 (Studio's existing limits).
3. **Weighs the answers** using its rubric:
   - **Stop** when any check fails hard: likely impersonation, a sanctioned or high-risk wallet, or a company that is dissolved or not found.
   - **Hold** when checks disagree, when a changed payment detail cannot be confirmed, or when a sanctions match is only possible, not certain.
   - **Clear** only when every check passes *and* the details match what the notebook says.
4. **Writes a next step a person can act on**, for example: *"Do not pay. Call Johnson Matthey's accounts team on the number in your notebook, not the one in this email."* It also drafts the action for approval ("Block payment of INV-2291 and alert the finance team").
5. **On Clear only**, it offers a notebook update: "Remember (suppliers): INV-2291 paid to the wallet on file."

**Without the LLM:** a fixed pipeline runs every check every time and adds up the scores. In the scam run, each check passes on its own, so a pipeline says Pass. Only reasoning *across* the results catches the fraud.

**Cost stack per run (estimates, to measure in rehearsal):**

| | Run 1 (normal invoice) | Run 2 (the scam) |
| --- | --- | --- |
| Hires | $0.03 + $0.10 = $0.13 | $0.03 + $0.10 + $0.04 = $0.17 |
| LLM | about $0.01–0.02 | about $0.01–0.02 |
| Priya keeps | about $0.10 | about $0.06 |

**The build prompt Priya types** (draft; finalise it in rehearsal so the builder's output is stable):

> Check a supplier's payment request before I pay it. Always check the sender's email and the company. Check the wallet only if it is not the one in my notebook. Answer Stop if anything fails, Hold if things disagree or a change can't be confirmed, and Clear only if everything matches. Tell me what to do next, and draft the action for me to approve.

### 2. Email Sender Check (new)

| Field | Value |
| --- | --- |
| One-liner | Reads a supplier email and says whether it is really from them: look-alike domains, domain age, mail records and pressure tactics, with reasons. |
| For | Finance teams, and any agent that acts on emails |
| Input | `from`, `replyTo` (optional), `subject`, `body`, `claimedCompany` (optional), `knownDomain` (optional, e.g. from the notebook) |
| Output | `verdict` (genuine / suspicious / likely impersonation), `findings[]` (each with the quoted text or record behind it), `sources[]` |
| Price | $0.03 per email |

| Data | Real service it stands for | Demo |
| --- | --- | --- |
| Domain registration date, registrar, privacy | WHOIS or RDAP lookups (e.g. WhoisXML API, public RDAP) | **Mock** (Sample data). The look-alike domain is never registered |
| Mail records: SPF, DMARC, MX | Public DNS (DNS-over-HTTPS) | **Mock** for the look-alike domain. Could be real for the genuine domain (decision D-S6) |
| The company's real domain | Wikidata `searchItems` + `getItem` (official website) | **Real, signed** via AirnodeHub, used when Sam's notebook does not give the domain (D-B4) |

**What the LLM does:**

1. **Compares domains.** Is `johnson-matthey-plc.co` a look-alike of the company's real domain? It looks for added words, a swapped domain ending, hyphens and misspellings. A plain string comparison misses these.
2. **Reads the email for fraud cues:** changed payment details, a deadline that creates pressure, a request for secrecy or "our usual contact is away", a new contact channel, a tone that doesn't fit, an odd amount.
3. **Combines the clues** (a domain registered 6 days ago, no DMARC, an urgent request to change bank details) into one verdict, quoting the exact phrases.

**Without the LLM:** a rule can flag "domain under 30 days old". It cannot tell that "please keep this between us until the audit is done" is social engineering, and it does not know what the company's real domain is.

### 3. Counterparty Check (upgrade)

| Field | Value |
| --- | --- |
| One-liner | Finds the right company among look-alikes, traces who owns it, reads its filings for warning signs, and screens its people. Every fact is signed. |
| For | Procurement, finance, compliance |
| Input | `companyName`, optional `companyNumber` / `lei` / `country`, optional `context` (e.g. "invoice for precious-metal catalysts") |
| Output | `identity` (name, number, LEI, status, incorporated), `ownership[]` (the chain up to the ultimate parent), `officers[]`, `redFlags[]`, `screening` (from its hires), `verdict`, `sources[]` (signed) |
| Price | $0.10 per check in this plan. Measured against the catalogue it costs $0.11–0.12 (data $0.05–0.06, LLM about $0.01, hires $0.05), so **$0.12 is recommended** (D-B2) |

| Data | Source |
| --- | --- |
| Company profile, officers, filing history | Companies House via **AirnodeHub (real, signed)** |
| LEI record and parent relationships | GLEIF via **AirnodeHub (real, signed)** |
| Persons with significant control | Companies House `listPersonsWithSignificantControl` and `getCorporateEntityPsc` via **AirnodeHub (real, signed)**: confirmed 2 Dec |
| Filing history (for the red-flag rubric) | Companies House `listFilingHistory` via **AirnodeHub (real, signed)** |

**What the LLM does:**

1. **Resolves the entity.** It searches GLEIF and gets candidates (Johnson Matthey PLC, its subsidiaries, old names). It picks the one that fits the context and explains why: "PLC, active, the parent of the group, matches 'catalysts'".
2. **Walks the ownership chain hop by hop.** It decides each next call itself, up to 4 calls. It stops when it reaches the ultimate parent, or when a record says there is none.
3. **Reads the filings for red flags,** using a written rubric: overdue accounts, a recent change of registered office followed by director resignations, a company incorporated recently, dormant accounts on a trading company, a declared trade that doesn't fit the invoice.
4. **Decides whom to screen** and hires on its own:
   - It hires Sanctions Screener on the officers and owners it found.
   - It hires Adverse Media Analyst on the company, and on the parent when the parent sits in a different country.

**Without the LLM:** the API returns the records for whatever name you send it. It does not choose among 30 matches, decide that a filing pattern is a warning, or decide who else needs checking.

This is the **agent that hires agents that hire agents** moment: Sam's assistant hires Supplier Shield, which hires Counterparty Check, which hires the Sanctions Screener. The money moves three levels deep.

### 4. Sanctions Screener (new)

| Field | Value |
| --- | --- |
| One-liner | Screens people and companies against sanctions and politically-exposed-person lists, and tells real matches from false alarms, with reasons. |
| For | Compliance, and agents screening counterparties |
| Input | `subjects[]`: `name`, `birthMonthYear` (Companies House gives month and year), `nationality`, `role`, `type` (person / company) |
| Output | Per subject: `result` (match / possible match / no match), `candidates[]` with the reasons for each call, `verdict` |
| Price | $0.02 per batch |

| Data | Real service it stands for | Demo |
| --- | --- | --- |
| Sanctions and PEP entries | OpenSanctions match API; government lists such as OFAC SDN and the UK sanctions list | **Mock** (Sample data). Fictional people only |
| Disqualified UK directors | Companies House `searchDisqualifiedOfficers` | **Real, signed, free** via AirnodeHub |

**What the LLM does:**

1. **Triages each candidate.** It compares name variants and transliterations, birth year, nationality and role, and decides: "Name similar; born 1951, our subject 1978; different nationality: **not a match**".
2. **Never clears on name alone.** When there are too few identifiers to decide, it says **possible match: a person must confirm**, and that pushes Supplier Shield to Hold.

**Without the LLM:** a list lookup returns every fuzzy name hit. Sorting out those false alarms is what compliance analysts spend most of their screening time on, and it is the job this agent sells.

### 5. Adverse Media Analyst (new)

| Field | Value |
| --- | --- |
| One-liner | Searches the news on a company or person and reports only what is truly adverse (fraud, sanctions, lawsuits, regulators), sorted and cited. |
| For | Due diligence, and other agents (it is reusable: Market Morning Brief and Regulation Tracker can hire it too) |
| Input | `name`, `aliases[]`, `country`, `sector`, `sinceMonths` (default 24) |
| Output | `findings[]`: `category`, `severity`, `date`, `headline`, `why`, source. Or "nothing adverse", stating what was searched |
| Price | $0.03 per search (Briefpixel is sponsored, so the price is all judgment) |

| Data | Source |
| --- | --- |
| News search | Briefpixel `getContext`, `listArticles` and `getArticle` via **AirnodeHub (real, signed, free)**. Briefpixel covers technology, gaming, streaming, sports and finance only |

**What the LLM does:**

1. **Drops namesakes:** articles about a different Johnson, or another company with a similar name.
2. **Sorts what remains** into fraud, sanctions, corruption, litigation, regulatory, environmental or social, financial distress, or **not adverse** (share-price moves, results, product news, PR).
3. **Merges duplicate stories, rates severity and recency,** and cites each finding.

**Without the LLM:** a keyword search returns 50 headlines, and a person still has to read them all.

**Risk:** this runs on real news, so what it finds on the day cannot be controlled. Rehearse with the real company and record what it returns. If it finds something real, the presenter must be ready to talk about it, or the agent leaves this run (decision D-S3).

### 6. Wallet Risk Screener (upgrade)

| Field | Value |
| --- | --- |
| One-liner | Screens a wallet before you pay it and judges whether it plausibly belongs to who claims it, in plain words. Every fact is signed. |
| For | Crypto treasury, finance, and any agent about to pay another |
| Input | `address`, `chain`, `claimedOwner` (company name and domain), optional `walletOnFile` |
| Output | `risk` (low / medium / high / blocked), `ownership` (linked / no link / contradicts), `reasons[]`, `sources[]` (signed) |
| Price | $0.04 per check |

| Data | Source |
| --- | --- |
| Risk score and sanctions exposure | PublicAML via **AirnodeHub (real, signed, sponsored)** |
| Address labels and tags | Kleros Scout via **AirnodeHub (real, signed)** |
| Linked identities (ENS, socials, domains) | Web3.bio via **AirnodeHub (real, signed)** |
| First-seen date and number of transactions | Ankr `ankr_getTransactionsByAddress` via AirnodeHub. **Mock in Ankr's shape**, unless the scam wallet is genuinely created a few days before the demo (decisions D-S6, D-B3) |

**What the LLM does:**

1. **Judges ownership.** Do the wallet's linked identities point to the claimed company or its domain? "No link to Johnson Matthey; no ENS; no labels".
2. **Weighs labels that disagree** across the three sources.
3. **Reads the wallet's behaviour** against the story it is given. "Their treasury wallet", but first seen 3 days ago with 2 transactions, does not fit.
4. **Compares the wallet with the one on file** and says plainly that it differs.

**Without the LLM:** the API answers "low risk", and that is true. A brand-new wallet is clean. The real question is whose wallet it is, and the API does not answer it.

---

## Signed sources: what every specialist must return

This is required for the seals. Studio re-checks a helper's sources only when each one carries the signed answer (`apps/studio/lib/n8n/helper-sources.ts`). So every specialist returns:

```
output.sources[] = {
  label, listingUrl, operation, parameters,
  attestation: { airnode, requestHash, timestamp, data, signature },
  paidUsd
}
```

Mock sources go in a separate list, `output.sampleSources[] = { label, service, data, sample: true }`, and are never mixed in with the signed ones.

Two limits to watch:

- Studio keeps at most **6 sources per helper and 8 per run** (`MAX_SOURCES_PER_HELPER`, `MAX_SOURCES_PER_RUN`). Counterparty Check alone can produce 6, and with the news from its hire it can produce more. Either the agents pass on only the sources behind their findings, or the caps go up. Decide this when building it (open item O2).
- Counterparty Check passes on the signed sources of the agents it hired (Adverse Media's Briefpixel records), so they can be sealed in Sam's answer.

---

## The story, beat by beat

Two screens: **Priya** (the maker) and **Sam** (accounts payable at a small manufacturer). About 10 minutes. The Studio screens are the ones already built in Phases 1 and 2. The table at the end of this section maps each beat to them.

### 0. Cold open: "Would you pay this?" (30 s)

The scam email fills the screen:

> **From:** Accounts – Johnson Matthey <accounts@johnson-matthey-plc.co>
> **Subject:** Updated payment details – INV-2291
> Hi Sam, following our treasury migration, please send INV-2291 (£18,400) to our new wallet 0x…. The old one is being closed this week, so please arrange payment by Friday. Our usual contact is travelling, so please reply here rather than calling.

**Say:** "Johnson Matthey is a real company. Let's check it the way most tools do."

Show the **plain pipeline**: an n8n workflow with no LLM that calls the same APIs and adds up scores. It answers **Company: verified ✓ · Wallet: low risk ✓ · PASS**.

**Say:** "Every check passed. And you'd have just paid a scammer."

### 1. The specialists (1 min)

Priya opens **Explore**. Five specialist agents, each with a passport, a price and one line on what it *judges*, not just what data it fetches.

**Say:** "Developers built these in n8n. Each one uses verified data from AirnodeHub, and each one does a job the data alone can't do. Each one gets paid per call."

Optional, for a developer audience: open Counterparty Check in n8n and show the AirnodeHub step, the LLM step and the Zynd hire step.

### 2. Priya builds Supplier Shield by chat (2 min, paid)

She types the build prompt (see the [Supplier Shield spec](#1-supplier-shield-the-orchestrator)). Studio finds the helpers, shows them as passport thumbnails with prices, shows the cost per use and a suggested price, and tests it. **Ready** appears only after the test has answered.

### 3. Priya publishes at $0.25 (30 s)

The passport is stamped **On the network**.

### 4. Sam finds it and sets it up (1 min)

Sam searches *supplier* in Explore, opens the profile and clicks **Check passport**. Then **Use it**:

- The daily allowance must be **$0.75 or more** (three runs at $0.25).
- Allow the notebook pages **suppliers** and **rules**.
- Sam's notebook (seeded, labelled Demo data) already holds: *"Johnson Matthey PLC: pay to wallet 0xAAA… (on file since March). Accounts contact: +44 … (from the signed contract)."*

### 5. Run 1: a normal invoice gives **Clear** (1.5 min)

Sam pastes a genuine-looking invoice email from the company's real domain, with the wallet on file.

- **What it does:** Email Sender Check → genuine. Counterparty Check → the right entity picked, ownership traced, directors screened by the Sanctions Screener (no match), Adverse Media: nothing adverse.
- **What it skips:** the wallet check, because the wallet matches the notebook. **Say:** "It didn't pay for a check it didn't need."
- **The answer:** Clear, with sealed facts from Companies House and GLEIF.

This is Sam's first question, and it is also the test that **Use it** runs (C7).

### 6. Run 2: the scam email gives **Stop** (2 min)

Sam pastes the cold-open email.

- **The path is different.** All three helpers are hired this time, because the wallet changed. Show it on Priya's **Map** (see open item O1).
- **Email Sender Check:** likely impersonation. It quotes "please reply here rather than calling", notes the look-alike domain, a domain registered 6 days ago (Sample data), and no DMARC.
- **Counterparty Check:** the company is real and clean, with seals.
- **Wallet Risk Screener:** low risk on paper (sealed), but no link to Johnson Matthey, first seen 3 days ago (Sample data), and not the wallet on file. *Check in rehearsal: PublicAML may answer "not found" for a brand-new wallet. If so, the line becomes "no history at all: it was not used before this week".*
- **Verdict: Stop.** The **Why** box: *"The company is real. This request is not from it."* Next step: *"Don't pay. Call the accounts contact in your notebook."*

**Say:** "Same assistant, same price, a different path, and the opposite answer to the pipeline."

### 7. Sam approves the action (30 s)

Sam holds to approve *"Block payment of INV-2291 and alert finance"*. It is stamped **Approved by @sam…**, and the Gateway signs it with Sam's Zynd key. **Download proof** produces the signed records, the agents behind them and Sam's approval, all checkable offline.

### 8. Where the money went (30 s)

- **Sam:** $0.25 to Supplier Shield.
- **Priya:** what came in, what she paid her helpers, and what she kept.
- **The developers:** each specialist's earnings for the day, including Counterparty Check paying on to the Sanctions Screener and Adverse Media.

**Say:** "Four builders got paid for one decision, and none of them signed a contract with each other."

### 9. Close (20 s)

Recap: **find** (registry) → **pay** (x402) → **think** (LLM) → **prove** (signed data, passports, signed approval) → **earn** (every builder).

### As time allows

- **Run 3 (Sample case): Hold on a possible sanctions match.** It uses a fictional supplier, Northwind Metals Ltd. Every source is Sample data, including the company records. The director's name is close to a fictional sanctions entry, and the birth year is missing from the sample record. The Screener answers **possible match: a person must confirm**, Shield answers **Hold**, and Sam approves "Request the director's ID before onboarding". Alternative using real data only: the Tornado Cash Router wallet gives **Stop** (decision D-S5).
- **Flow B (the impostor):** a cheap "Company Check Pro" with a failed passport and trust 12 is refused before any payment (the staged card, plus C20 trust floor).
- **Flow C (it remembers):** after Run 1, Shield offers a "Remember (suppliers)" note. Revoke the mandate and the next question is refused before paying.

### Studio screens each beat uses

| Beat | Studio feature | Change ID |
| --- | --- | --- |
| 1, 4 | Explore, profile, passport check, trust | C6, C10, C14 |
| 2, 3 | Build by chat, cost and suggested price, publish stamp | C16, C15, C1 |
| 4 | Use it, mandate and allowance, notebook | C7, C11, C12 |
| 5, 6 | Story, Map, answer card (verdict, findings, Why), seals | C3, C4, C13 |
| 7 | Hold to approve, signed approval, proof pack | C5, C21 |
| 8 | Money map, Priya's day, listing analytics | C8 |

---

## Test data

All values live in this table until the mocks are built. Faked values are marked.

| Item | Value | Real or faked |
| --- | --- | --- |
| Supplier | Johnson Matthey PLC, CH 00033774, LEI 2138001AVBSD1HSC6Z10 | Real (Companies House, GLEIF) |
| Genuine domain | `matthey.com` (confirm before use) | Real |
| Look-alike domain | `johnson-matthey-plc.co` (confirm it is unregistered; never register it) | **Faked** WHOIS: created 6 days before the demo, privacy on. DNS: no DMARC, SPF `?all` |
| Wallet on file | A test wallet we control, funded with nothing, clean history | Real address; the notebook note is Demo data |
| Scam wallet | A second fresh test wallet we control | Real address. First seen 3 days ago: faked, unless genuinely created then |
| Risky wallet (optional) | Tornado Cash Router `0xd90e2f925DA726b50C4Ed8D0Fb90Ad053324F31b` | Real (PublicAML) |
| Invoice | INV-2291, £18,400, due Friday, "precious-metal catalysts" | Faked (in the email text) |
| Notebook (Sam, `suppliers`) | Johnson Matthey: wallet on file, accounts contact phone, "pays on 30-day terms" | Demo data (seeded) |
| Notebook (Sam, `rules`) | "Never change payment details from an email alone" | Demo data (seeded) |
| Sanctions mock | 10–20 fictional entries, none resembling a real JM director. One fictional near-match for Run 3 | **Faked**, OpenSanctions shape |
| Run 3 company (optional) | Northwind Metals Ltd, fictional, with sample company records | **Faked**, all Sample data |
| Three emails | Run 1 genuine, Run 2 scam, Run 3 Northwind | Faked text |

**The mock service:** one n8n workflow, *Zynd Demo Mocks*. It has a webhook per service (`/mock/whois`, `/mock/dns`, `/mock/sanctions`, `/mock/wallet-activity`, `/mock/company` for Run 3 only) and answers from a hardcoded table in the real service's shape. An unknown input gets the real service's "not found" answer. Every response carries `sample: true`.

---

## What has to change (plan only, nothing built)

| # | Where | Change | Paid? |
| --- | --- | --- | --- |
| B0 | Gateway server, n8n | Make D-B1 (how AirnodeHub is paid) and set the server's `AIRNODE_*` settings. Move every AirnodeHub node in the existing workflows to `https://airnodes.api3.org/<slug>/` | No (funding is, if D-B1 (a)) |
| B1 | n8n | *Zynd Demo Mocks* workflow and the test-data table | No |
| B2 | n8n | **Email Sender Check**: new workflow (Zynd trigger, mocks, LLM, output contract), listing, wallet funded | Test calls only |
| B3 | n8n | **Sanctions Screener**: new workflow and listing | Test calls only |
| B4 | n8n | **Adverse Media Analyst**: new workflow and listing (Briefpixel via AirnodeHub) | Test calls only |
| B5 | n8n | **Counterparty Check** upgrade: GLEIF candidate search, LLM entity resolution, bounded ownership walk, red-flag rubric, hires of B3 and B4, signed sources, new price $0.10, summary rewritten | Yes |
| B6 | n8n | **Wallet Risk Screener** upgrade: LLM ownership judgment, wallet-on-file input, activity mock, signed sources, new price $0.04 | Yes |
| B7 | n8n | **Plain pipeline** for the cold open: the same API calls, no LLM, score sum, PASS | Small |
| B8 | Studio | Show `sampleSources` in the answer card with the **Sample data** label (today a helper fact is either sealed or "from X") | No |
| B9 | Studio | `demo:seed`: Sam's notebook entries above (`suppliers`, `rules`) | No |
| B10 | Studio | Check that Supplier Shield's answer can carry **Who I asked** (its hires, prices, passports) to Sam, since Sam's own Story stops at Shield (C8) | No |
| B11 | Docs | Rewrite `docs/STUDIO_DEMO.md` Flow A around this story, keeping the rehearsal log | No |
| B12 | Due Diligence Analyst | Decide its future (D-S1). If kept, its price must rise: it would now pay $0.14 to its helpers out of $0.15 | — |
| B13 | Live | Build Supplier Shield by chat, publish, seed, then rehearse (R1, R2) | Yes |

**Order:** B0 → B1 → B3, B4 → B5 → B2, B6 → B7 → B8–B10 → B13 → B11.

**Funding:** each specialist's listing wallet pays its own data (`payFromListingId`) and its own hires. Counterparty Check now pays two agents per call, so it needs the largest balance. The aUSD faucet gives 10 per account, so fund the derived wallets by transfer.

---

## Rehearsal gates

Each gate must pass before anyone sees the demo.

| Gate | Pass when |
| --- | --- |
| Stable verdicts | Each of the three inputs gives the same verdict **5 times out of 5** |
| Stable paths | Run 1 never hires Wallet Risk Screener; Run 2 always does |
| Speed | First answer in under **90 s** per run (four LLM steps and up to three levels of hiring) |
| Cost | Recorded per run: test aUSD and OpenAI. Sam's assistant starts with **$1 of credit**, enough for 4 hires of Shield. The stage plan uses 2–3, so rehearse on fresh accounts |
| Seals | Companies House, GLEIF, PublicAML, Kleros, Web3.bio and Briefpixel facts show a seal. Every mock fact shows **Sample data** |
| Plain words | A non-developer can follow every line on screen |
| Real news | What Adverse Media finds on Johnson Matthey has been read and is understood |

---

## Decisions for the owner

| ID | Decision | If no answer |
| --- | --- | --- |
| D-S1 | The Due Diligence Analyst and Procurement Desk: retire them, keep them as the developer-only version, or rebuild them on the new specialists | Keep as they are for the API3 developer showcase. Supplier Shield is the hero |
| D-S2 | Johnson Matthey as the company being impersonated (a real firm shown as a fraud *target*, not a wrongdoer) | Use it, with a line on screen: "Johnson Matthey is not involved; the email is fictional" |
| D-S3 | Keep Adverse Media Analyst in the live runs (real news cannot be controlled) | Keep it, and rehearse with the day's news |
| D-S4 | Build Supplier Shield live on stage, or the day before with only the publish done live | Build it the day before, and show a short live build of a copy only if the time allows |
| D-S5 | Optional Run 3: Northwind (sample, sanctions Hold) or Tornado (real, Stop) | Northwind, because it shows the Screener's judgment and a Hold that needs a person |
| D-S6 | Use real public DNS and real wallet age where we can, instead of mocks | Mocks for everything outside AirnodeHub, for control |
| D-S7 | Prices: Shield $0.25, Counterparty $0.10, Wallet $0.04, Email $0.03, Media $0.03, Sanctions $0.02 | These, except Counterparty (see D-B2) |
| D-B1 | How agents pay AirnodeHub, now that it asks for USDC on Base mainnet: (a) switch the Gateway's `AIRNODE_NETWORK` / `AIRNODE_ASSET` to Base mainnet USDC and fund the listing wallets (about $3–5 for all rehearsals), (b) ask API3 for a testnet route, (c) free operations only | Nothing paid runs. Agents use free operations only, so registers, PublicAML and Kleros are missing |
| D-B2 | Counterparty Check at **$0.12** (it costs $0.11–0.12 to run); Wallet Risk Screener $0.04 or $0.05 | $0.12 and $0.04. Supplier Shield then pays $0.19 of its $0.25 |
| D-B3 | Wallet activity: mock in Ankr's shape, or real Ankr data | The mock, unless the scam wallet really is created days before the demo |
| D-B4 | Where Email Sender Check gets the company's real domain | Sam's notebook when present, otherwise Wikidata (signed) |

## Open items

- **O1: path visibility.** Sam's Story stops at Supplier Shield (C8). The different paths in Runs 1 and 2 show fully on Priya's Map. Confirm that this is clear enough on stage, or have Shield's answer list **Who I asked** for Sam (B10).
- **O2: source caps.** Raise the caps or trim the source lists (see [Signed sources](#signed-sources-what-every-specialist-must-return)). Proposal in the build spec: each agent keeps the 6 signed rows its findings rest on, and Counterparty Check passes its hires' rows in a separate `hiredSources[]`.
- **O3: hire budget.** Supplier Shield is at Studio's soft limit of 3 hires per question. Any extra helper must hang under Counterparty Check, or the limit must change.
- **O4: the email has to be pasted.** Studio chat takes pasted text. Uploading the invoice as a PDF is out of scope unless Studio already supports files.
- **O5: LLM model per agent.** Use the existing n8n "OpenAI account" credential. Keep the reasoning effort low for speed, and check that the verdicts stay stable (see the gates).
