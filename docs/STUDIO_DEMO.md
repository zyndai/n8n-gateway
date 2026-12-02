# Zynd Studio — demo script (Flow A)

The non-technical demo, start to finish, from two accounts: **Priya** publishes **Supplier Shield**, an assistant that hires other assistants and compares what they say. **Sam** finds it in Explore, trusts it, pays for it, and approves its answer. About 9 minutes on stage.

The build list behind it is in [studio-demo/](studio-demo/README.md). This page is the script and the rehearsal log. **Nothing here has been rehearsed on the live server yet**: the two paid rehearsals (R1 and R2) wait for the owner's go-ahead (decision D7). Every time below is a *target* until it is marked *measured*.

| Who | Role |
| --- | --- |
| **Priya** (presenter) | Account A. Builds and publishes Supplier Shield |
| **Sam** | Account B. Finds it, uses it, approves, sees where the money went. A second browser profile, on a second screen if there is one |

Both are fictional names on two team Google accounts (decision D4, the default).

---

## Before you start

Check all of these on the day, in this order. None of them can be fixed live.

| # | Check | How you know |
| --- | --- | --- |
| 1 | Studio is up and **not** in preview mode | `https://<subdomain>/api/health` answers `{"ok":true}`; no "Preview with sample data" bar |
| 2 | The platform wallet can pay starter credit | At least $4 of test aUSD and some Base Sepolia ETH for gas |
| 3 | The two showcase helpers are live and funded | Counterparty Check and Wallet Risk Screener show as active in AgentDNS search and answer a call |
| 4 | The OpenAI key has a usage limit and credit | Set in the OpenAI project, not in Studio |
| 5 | Both Google accounts have signed in once | Do it the day before. Both finished the name step, so each has a username |
| 6 | Both accounts start clean | No demo assistants left from a rehearsal, so a new assistant still gets starter credit |
| 7 | The Gateway and Studio run the Phase 3 code | Passport, attestation, track-record and approval routes answer. The Gateway can reach Studio at `STUDIO_HIRE_POLICY_URL`, and both use the same `STUDIO_SERVICE_TOKEN`. |
| 8 | Staged rows are in (only if decision D3 is yes) | See "Staged data" below |
| 9 | Backup | A screen recording of a good run, and the browser zoomed so the back row can read it |

## What Explore shows

Explore lists what *other* people put on the network, never the signed-in person's own, in two tabs (**Assistants** and **Services**). It reads three places:

| Source | What | How |
| --- | --- | --- |
| The Gateway's directory | Agents other people registered through this Gateway: name, summary, price, maker's handle, online | `GET /internal/v1/directory` (session token, 60 reads a minute per person). Public facts only: no webhook, workflow or key index. The caller's own agents are left out by the Gateway |
| The Zynd registry's full list | Every agent and service on the network, online or not (about 1,000, mostly offline) | `GET {AGENTDNS_URL}/v1/entities`, read four pages at a time and kept for 10 minutes by Studio |
| Example listings | 10 assistants and 8 services, all labelled **Demo data**, never usable | `lib/demo.ts`. On by default; turn off with `STUDIO_FAKE_LISTINGS=0` |

Order: the Gateway's online agents (Studio-made first, then most hired), then the examples, then the registry's online ones, then everything offline. Services from the registry are not hired from Studio yet, so their page says so. A registry agent can be set up from Explore only when its public card is readable (that card also gives its price).

If the Gateway cannot be asked (for example it runs an older build without `/directory`), Explore still shows the registry and the examples.

## Staged data

By default **nothing is staged** (decision D3). If the owner says yes, start Studio with `STUDIO_DEMO_SEED=1` and write the rows for the two accounts:

```
npm run demo:seed -w zynd-studio -- --priya PRIYA_HANDLE --sam SAM_HANDLE
npm run demo:reset -w zynd-studio -- --priya PRIYA_HANDLE --sam SAM_HANDLE
```

Both commands can run any number of times. The seed writes four notes for Sam and one for Priya, all marked **Demo data**. The reset removes those accounts' staged notes. With the switch on, Explore also shows the staged impostor card, QuickCheck Pro, with trust 12 and a failed passport. Trust for real assistants comes from checks and track records.

---

## The run

### 1. Priya signs in and gets a passport (about 30 s)

**Say:** "She signs in with Google and gives her name. That is all the setup there is."

1. Priya clicks **Continue with Google**, chooses **Use and make assistants**, types her name.
2. Expect: her passport assembles field by field and gets an **Issued** stamp (not "Verified": nothing has been checked yet). Click **Open Studio**.
3. In the sidebar profile, her passport picture matches the one she just saw.

### 2. Priya builds Supplier Shield by chat (target 2 min) — paid

**Say:** "She says what she wants. Studio finds other assistants that can help, builds it, and tests it."

1. **New assistant**, then: *Check a supplier before I pay them: look up the company with Counterparty Check, screen the wallet with Wallet Risk Screener, and read recent news. Compare what they say. Answer Clear, Hold or Stop, and Hold when they disagree.*
2. Expect: the picture shows the two helpers as passport thumbnails with their prices, the cost per use (about $0.08 plus news), and **Suggested price** with "You earn about…".
3. Wait for **Ready**, which only appears after a test answered. This spends test dollars (D7).

### 3. Priya publishes (target 30 s)

1. **Publish**, set the price to **$0.25**, confirm.
2. Expect: her assistant's passport is stamped **On the network**, and **See how it will look** scrolls to the share preview. A failed publish shows no stamp.

### 4. Sam finds it in Explore (target 45 s)

**Say:** "A second person, who has never heard of Priya, looks for help."

1. On Sam's screen: **Explore**, search *supplier*.
2. Expect: Supplier Shield, **Made by @priya…**, **$0.25 per use**, and "Hired N times" (what Studio has seen). The registry can take a little while to show a new assistant: that delay is not known yet (rehearsal R1 measures it). Other assistants say **On the Zynd network** and show no use count.
3. Open its profile: passport, what it looks at, whom it has hired. Click **Check passport** to see the checks tick in. Trust shows with its reasons when there is anything to base it on.

### 5. Sam uses it (target 1 min) — one paid hire ($0.25)

1. Click **Use it**. The dialog says the first question costs **$0.25**, one use of Supplier Shield.
2. Keep or change the first question, **Set up and ask**. Then choose the daily allowance and which notebook pages it may read, and **Allow it**.
3. Expect: Sam lands in the chat, and the first question is sent once. Clicking twice never makes two assistants.

### 6. The Story (while it works)

**Say:** "Here is who it asked, in words."

1. The side panel opens on **Story**: one plain line per real step, with passport thumbnails and what each cost. **Map** shows the picture.
2. Expect **Passport checked** where a completed hire's passport verified. A hire refused by a passport or trust rule shows **Skipped** and **Nothing paid**. Save and republish an older workflow to add the passport requirement to its tool steps.

### 7. The answer (target 30 s)

1. A **Verdict** banner (Clear, Hold or Stop), findings each ending with its source, and a **Why** box when sources disagree.
2. A source gets a seal only when a verified receipt backs it. A hired assistant's facts read "from Counterparty Check" with no seal until that assistant returns its signed sources (see "What is real", below).
3. Live inputs: Johnson Matthey PLC with a wallet that is not the company's gives **Hold**. The Tornado Cash Router gives **Stop**.

### 8. Sam approves (target 15 s)

1. Open the draft and **hold** the button for a second. Letting go early cancels. Holding Space or Enter works too.
2. Expect **Approved by @sam…, just now** after the Gateway signs with Sam's Zynd key. A signing error leaves the draft open.
3. Click **Download proof**. Check the file with `node scripts/verify-proof-pack.mjs PATH_TO_JSON`. The report and approval can be checked offline with Node alone.

### 9. Where the money went (target 20 s)

1. Under the answer: **Where the money went**, with one band for each payment. Sam's map ends at Supplier Shield ($0.25).
2. On Priya's screen, her assistant's page: **Today** shows what came in, what it paid its helpers, what it kept. The figure moves within about ten seconds of a settled hire.

### Then, as time allows

- **Flow B (impostor)**: with staged data on, Explore shows QuickCheck Pro with trust 12 and a failed passport, with **Use it** disabled. The account's trust rule also applies when its assistants hire real agents on the Zynd network.
- **Flow C (it remembers)**: Sam's notebook is read by Supplier Shield only for the pages its mandate allows; the chips under the answer list exactly the notes that went. **Revoke** the mandate and the notebook access is greyed out at once and the next question is refused before any payment. A day that has used its allowance is refused too.
- **Flow E (maker gets paid)**: Priya's **Overview** shows the earnings, her cost and suggested price, and the trust score.

---

## What is real, and what is not yet

| Part | State |
| --- | --- |
| Passport, verify sequence, Story, answer card, hold to approve, Explore, Use it, money map, mandate, notebook, trust record, passport checks of hired assistants | Built and tested with fakes. **Not yet run on the live server.** |
| Seals on a hired assistant's facts | The re-check route works (Gateway and Studio, tested). The showcase helpers return a summary of their sources (label, signer, their own verdict), not the signed answers, so Studio cannot re-check them yet and shows no seal. A helper that returns each source's signed answer is sealed. |
| Trust on Story lines | **Not built.** |
| Trust score | Passport checks, Gateway counts for hosted agents, and Studio's ledger of hires, seals and reported problems. |
| Refusing before paying | The Gateway checks the Studio account's trust floor and, for updated workflows, the agent's passport before creating a call task or reserving spend. |
| Signed approvals | The Gateway signs with the approver's Zynd key, and **Download proof** exports the approval and supporting material. |
| Notebook | Studio saves and forgets notes and offers **Download my notebook**. Zynd Cards sync is pending a supported integration. |

---

## If something goes wrong

Every message in Studio is plain words. Say what it says, then use this table.

| What the screen says | What happened | What to do |
| --- | --- | --- |
| "Your assistant has run out of credit…" | The assistant's $1 is spent | Create a fresh assistant for new starter credit; there are no top-ups yet |
| "A helper did not answer. Please try again." | A showcase helper is down or slow | Try once more; if it repeats, check the helper in AgentDNS |
| "This took too long. Please try again." | A run took more than five minutes | Try once more |
| "This assistant has reached the most you allowed it to spend today…" | The daily allowance is used | Raise it on the assistant's Overview, or use a fresh account |
| "You have paused or turned off what this assistant may do for you…" | The mandate is paused or revoked | Resume it on the Overview, or allow it again |
| Explore does not show Supplier Shield | The registry has not shown it yet | Wait a minute and search again |
| "We couldn't check right now" on a passport | The Gateway or registry was unreachable | Try again. This is not a failed passport |
| "Your trust rule couldn't be checked" in the Story | The Gateway couldn't confirm the Studio account's hire policy | Check the Studio URL and shared token on the Gateway, then check Studio's connection to the Gateway |
| The page says "This page did not load" | The Gateway or n8n was unreachable | Press **Try again** |

## After each run

1. Both accounts: delete the demo assistants (Settings → Delete). Run `demo:reset`.
2. Check the platform wallet balance (check 2) and the OpenAI usage.

---

## The API3 showcase: the guided sequence

For the marketing showcase (Flight Watch through AirnodeHub), run these five steps from a **fresh Google account**. Each is labelled live or sample, and the sample parts must be said out loud as samples. Nothing here sends a message to a client.

| # | Step | Live or sample | What to show |
| --- | --- | --- | --- |
| 1 | Sign in, choose **Guided setup**, type **Maya Rao** | Live | The claimed username (for example @maya-rao-x7k2), then **Verify identity** passing |
| 2 | **Create an assistant**: "Watch my clients' flights"; confirm what it reads, its rule and what it asks before; name it **Flight Watch** | Live | Its passport as a draft: it shows a Draft ID and "Couldn't verify: not on the network yet" |
| 3 | From Home type **@Flight Watch** and ask about the demo flight on its date | Live (one $0.05 flight check) | The answer, the source receipt (signed time, cost, whose balance paid) and the balance beside the assistant |
| 4 | Open the drafted client update and **Approve** it | Live; the held case is a labelled replay | "Approved, not sent". Then show a stale or unavailable answer arriving in **Held** (use the preview replay: `STUDIO_PREVIEW=1`) |
| 5 | Open **See how it will look**, **Publish**, then **Check its passport** | Publish and verify live; reliability and earnings are **samples** | The passport now verifies. Say clearly that "97% sample reliability" and the earnings split are illustrations |

**Before the run:** the platform wallet holds test aUSD; `AIRNODE_SOURCES` has the flight source; the Gateway has `X402_ASSET` set to aUSD and `AIRNODE_PATH_HOSTS` including `airnodes.api3.org`; since Dec 2026 AirnodeHub charges USDC on Base mainnet, so the $0.05 flight check also needs `AIRNODE_NETWORK` / `AIRNODE_ASSET` set to it and a paying wallet funded in real USDC (decision D-B1 in `docs/studio-demo/AGENT_STORY.md`); the demo flight and date are agreed (ideally at an airport AeroDataBox tracks live, otherwise the receipt says "scheduled times only"). **After:** delete the test assistant, and note the time to the first result and where the person paused. Do the sequence three times in a row from fresh accounts before showing anyone; two colleagues who did not build it should then try it unaided (PRD §9).

## Rehearsal log

Fill this in at each rehearsal on the live server. The exit gate is two runs of Flow A in a row, start to finish, without touching n8n or a terminal.

**R1: the two-account hire** (before any more code is trusted): one account's assistant hires another account's published assistant, on the live server.

| | Result |
| --- | --- |
| Date, who | |
| Account A publishes an assistant | |
| Seconds until account B's Explore finds it | |
| Account B's assistant hires it and gets an answer | |
| Account A sees the earning (seconds after) | |
| What the showcase helpers return with their sources (does it include the signed answers?) | |
| Anything that needed n8n or a terminal | |

**R2: Flow A**

| | Target | Run 1 | Run 2 |
| --- | --- | --- | --- |
| Date, who | | | |
| 1. Sign-up and passport | 30 s | | |
| 2. Build to Ready | 2 min | | |
| 3. Publish to On the network | 30 s | | |
| 4. Sam finds it in Explore | 45 s | | |
| 5. Use it to first answer | 1 min | | |
| 7. Verdict on screen | 30 s | | |
| 8. Approve | 15 s | | |
| 9. The earnings figure moves after the hire settled | under 10 s | | |
| Test dollars spent (aUSD) | | | |
| OpenAI cost | | | |
| Anything that needed n8n or a terminal | none | | |
| Anything the screen said that a non-developer could not follow | none | | |

## Earlier script (Acts 1 to 7): rehearsal log

Kept from the first demo script. The exit gate is two runs in a row, start to finish, without touching n8n or a terminal.

| | Target | Run 1 | Run 2 |
| --- | --- | --- | --- |
| Date, who | | | |
| Act 1: sign in | 20 s | | |
| Act 2: build to Ready | 90 s | | |
| Act 3: first answer | 30 s | | |
| Act 4: change, test, done | 60 s | | |
| Act 5: Publish to Live | 30 s | | |
| Act 6: Ben's search finds Supplier Check after | not known yet | | |
| Act 6: Ben's answer | not known yet | | |
| Act 6: Ada sees the earning after | not known yet | | |
| Platform wallet spent (aUSD) | | | |
| OpenAI cost | | | |
| Anything that needed n8n or a terminal | none | | |
| Anything the screen said that a non-developer could not follow | none | | |
