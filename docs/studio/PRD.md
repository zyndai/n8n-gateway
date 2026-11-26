# Zynd Studio — Guided experience PRD

Draft for engineering, design, product and marketing review · 26 November 2026
Companion documents: [DESIGN.md](DESIGN.md) (technical design) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) (look and components) · [../STUDIO_PLAN.md](../STUDIO_PLAN.md) (the MVP built so far, S0–S6)

---

## 1. Problem and audience

People who work in spreadsheets, email and chat have recurring checks. A check pulls a piece of data, and a decision or a message to a customer depends on it. Today they do it by hand, or they would need a developer to automate it.

Zynd Studio gives them a guided way to:

1. claim a Zynd identity;
2. create an assistant by chatting;
3. use it from one place;
4. see what it did and why the result can be trusted.

**Customer hypothesis.** A small-business owner with a recurring data check, and a decision or customer update that depends on it.

**Working example.** A solo travel agent watches a client's flight. They check the status through AirnodeHub, review the source and a draft update, and see how the same assistant could be published and earn revenue.

**Showcase outcome (API3 marketing).** A viewer can explain:

- how the owner set up **Flight Watch**;
- why its result is credible;
- who controls it;
- where the partner data (AirnodeHub) adds value.

## 2. Goals and non-goals

### Goals (this delivery)

1. A first-time user chooses **Guided setup**, confirms a name and gets a claimed username, without ever seeing keys or credentials.
2. The owner and each assistant have a **Zynd passport** whose verification is a real cryptographic check, never a self-asserted flag.
3. A **Home** dashboard shows:
   - who you are;
   - what you can spend, in dollars;
   - your assistants;
   - what needs your review;
   - what happened recently.
4. **@mention chat.** Pick an assistant with `@` and ask it something. The reply carries a **source receipt** when it used partner data.
5. **Flight Watch:** built with the existing chat builder; one live AirnodeHub flight-status check; a drafted client update held for the owner's review.
6. **Publish** Flight Watch live, then show **labelled samples** of reliability and an earnings split.

### Non-goals (outside this delivery)

- Developer authoring in Studio; the Developer setup is a static preview.
- Workflow editors of any kind.
- Several assistants in one message.
- Production reputation scoring; reliability is a labelled sample.
- Marketplace settlement, payouts, real-money funding, transfers, withdrawals.
- Actually sending a message to a client. Approval is in-app only.
- Switching between Guided and Developer after choosing.
- Changing a claimed username.

## 3. Showcase narrative (API3)

| # | Step | Live or sample |
| --- | --- | --- |
| 1 | Sign in as a new guided user and enter **Maya Rao**. Her passport shows the claimed handle, e.g. **@maya-rao-x7k2**, and **Verify identity** passes. | Live |
| 2 | **Create an assistant** with "Watch my clients' flights". Confirm what it reads, its rule and what it asks before doing. Name it **Flight Watch** and open its passport. As a draft it shows its Draft ID and *Couldn't verify — not on the network yet*. | Live |
| 3 | From Home, type **@Flight Watch** and ask for a known flight on a date. The chat page shows the answer and a source receipt (signed time, data time, cost, who paid), plus the balance beside the assistant. | Live |
| 4 | Review the drafted client update and approve it in-app (*Approved, not sent*). A **labelled replay** shows a stale or unavailable response entering **Held**. | Live, plus a labelled replay |
| 5 | Open the **listing preview**: owner and agent identities, sample reliability, an illustrative purchase and the earnings split. **Publish** Flight Watch live, then **Verify** its passport, which now passes. | Publish and verify live; reliability and earnings are samples |

| Live path | Labelled samples |
| --- | --- |
| Name → Gateway claim, guided build, @ chat, one AirnodeHub flight check, owner verify, agent verify after publish, balance reads | Reliability score; a separate paid specialist interaction; creator purchase and earnings split |

## 4. Requirements

The copy in **bold** or *italics* is the proposed wording. All user-facing copy lives in `apps/studio/lib/copy.ts`. Technical words are banned there (see DESIGN_SYSTEM §5).

### R1 · Sign in and choose an experience

**User story.** As a new user, after Google sign-in I choose how I want to use Studio, so I am not dropped into tooling I do not understand.

**Flow**

1. After Google, show **How would you like to get started?** with two cards:
   - **Guided setup:** *Help me create and use an assistant.*
   - **Developer setup:** *I build my own integrations.*
2. The choice is saved against the signed-in account in Studio's own store. It is a preference; the server still checks ownership and access separately.

**States**

| User | What they see |
| --- | --- |
| First time | The choice |
| Returning, chosen but unfinished | Resumes at their step |
| Returning Guided, done | Home |
| Returning Developer | The developer preview |

**Existing Studio users** (they already have a handle and assistants) see the choice **once**. Choosing Guided skips the name step and keeps their handle, display name and assistants (*Welcome back, @handle*).

**Developer setup** opens a clearly labelled **preview** with static examples. It has no working create, run, verify, publish or funding action, and links to the developer dashboard.

**Acceptance**

- A first-time user sees the choice **before Studio provisions anything**.
- A returning user resumes at their saved step.
- A direct request to any guided write route from a developer-mode or unfinished account is refused (`403 mode`).
- Existing guided users keep their assistants and handles.
- Switching experience is not offered in this delivery.

### R2 · Claim a username from a name

**User story.** As a guided user I type the name I want to be called, and I get a username without handling keys.

**Flow**

1. Ask **What should we call you?**, prefilled with the Google name and editable.
2. **Continue** asks the Gateway to claim a username from that name.
3. Progress shows *Saving your name → Claiming your username → Getting your workspace ready*.
4. On success, show the **actual** handle returned with the display name, e.g. *Maya Rao · @maya-rao-x7k2*.

**Rules**

- The handle is the Gateway's name slug plus a 4-character suffix. It is not editable and is shown after the claim.
- An existing username is reused even if the display name differs.
- Changing the display name later never changes the handle.

**Acceptance**

- A retry after a collision, timeout, interrupted setup, reload or repeated click returns the same owner record and handle once one exists.
- A registry outage keeps the submitted name and offers **Try again**.
- A failure after the claim but before the workspace is ready shows the claimed handle with *Finishing setup… Try again*.
- **Verified** is never shown on the strength of provisioning. It needs a passing proof check (R3).

### R3 · Two kinds of Zynd passport

**Owner passport** (compact): avatar or initials, display name, @username and verification state.

- Clicking it opens a private detail view with **Verify identity** and the last result with its time.

**Agent passport**: name, handle or short ID, owner, purpose (*Reads · Rule · Asks you before*), readiness and its own verification state.

- The detail view shows the full ID: the **Draft ID** while private, the network ID once published.
- It also shows the verification time and an optional, collapsible list of technical evidence.
- The balance is a separate value, so a failed balance read never changes identity status.

**States**

| State | Meaning |
| --- | --- |
| **Claimed** | Owner has a handle; never checked |
| **Ready to verify** | A published agent that has never been checked |
| **Checking** | Check in progress |
| **Verified** (*Zynd identity verified*) | Last check passed |
| **Couldn't verify** | Last check failed, with reason and **Try again** |
| **Couldn't check right now** | The registry was unreachable; this is not a failure |

**Draft agents (owner decision).** The passport shows the **Draft ID**. **Verify** reports *Couldn't verify — not on the network yet. Publish to verify.* Only a published agent can pass.

**What is checked** (plain explanation shown on success):

- **Owner:** *We checked that @handle belongs to your Zynd ID on the network, and that Zynd holds the matching key — signed just now.*
- **Agent:** *We checked that this assistant's ID is registered on the network, that its public card is signed by its own key, and that you (@handle) signed for it.*

**Acceptance**

- Verifying the owner never changes any agent's status.
- Two agents owned by the same account have distinct identities once issued.
- A failed check leaves the passport visible with the actual state and a retry.
- A draft displays its draft state.
- No **Verified** state is ever shown from the registry's self-asserted handle flag or from successful provisioning alone.
- A public share view, if enabled later, shows only the display name, handle and scoped verification state.

### R4 · Home dashboard and @ chat

**Home**

- **Header:**
  - the date;
  - **Hello, Maya**;
  - **How can I help you today?** in a serif headline;
  - a **Chat / Overview** switch and a live-assistants badge.
- **Chat mode:** the two-layer composer (hint *Type @ to choose an assistant*; sending opens the **chat page** with that assistant and the message), three shortcut cards (**Review drafts**, **Create an assistant**, **Verify identity**) and **Recent conversations**.
- **Overview mode:** sample KPIs, Insights, Performance and an Activity log (labelled **Sample data**), then the real **Needs your review** (groups **Needs you**, **Held**, **Done**), **Your assistants** and **Your balance**.
- See [RESTYLE](RESTYLE.md) for the look.
- **Side column:**
  - **Your assistants**: purpose, *Ready* / *Paused* / *Not finished*, balance and a passport shortcut;
  - **Your balance**;
  - **Next steps**, one at a time: verify your passport → try your first assistant → review a draft.
- **Floating button:** a round AI button at the bottom right opens the chat page.
- **Empty workspace:** a starter labelled *Example*, **Watch client flights**, and **Create an assistant**.
- **Narrow screens:** composer and review first, then account details.

**Chat page (`/chat`, `/chat/<assistant>`)**

- **Layout:** document-style messages on the page, without bubbles, under a back chevron and **Ask**.
- **Picker:** typing `@` (or the **@** button) opens a keyboard-accessible picker of **assistants you own and can run**.
  - Selecting one inserts a readable chip, **@Flight Watch**, backed by the assistant's immutable ID.
  - Duplicate names are told apart with a short ID.
  - A paused or unfinished assistant shows its reason and the next step, and cannot be picked.
- **Sending:** routes to that assistant and shows, in order:
  - the live step (*Checking flight status…*);
  - then the reply, with its source receipt when there is one;
  - or a plain, retryable error.
- **One thread per assistant.** Choosing another assistant switches threads; one assistant's conversation is never sent to another.
- **Targets:** sending without a valid target prompts *Choose an assistant with @*. One explicit target per message.
- **Message actions:** **Copy**, and **Edit** (edit and send again as a new question).

**Acceptance**

- The picker is fully keyboard-operable.
- The server re-checks that the person owns the chosen assistant before every run.
- Threads stay apart.
- A retried send never charges twice (DESIGN §9).
- The Home → chat hand-off sends the message exactly once, even across a reload.

### R5 · Balances in dollars

- **Your balance** is the owner's Zynd balance. Each assistant shows **its own** balance on its tile, passport and overview.
- Values render as **$12.50** or **$2.00**, and an exact zero as **$0.00**.
- The details popover says *Available to use in Zynd*, with the last updated time and **Refresh**.
- The underlying token is **aUSD on Base Sepolia**; "USDA" in the brief means aUSD.
- Token symbols, addresses, chains and transaction hashes never appear in the guided UI.
- Balances are **read-only** in this delivery. There is no funding, transfer or withdrawal.

**Acceptance**

- A successful read of zero shows $0.00.
- A failed or missing read has its own *Couldn't load right now* state with **Refresh**, and never shows $0.00.
- Values are bound to the signed-in owner and their assistants.
- A sample charge never touches a live balance.
- A live charge shown on a receipt names the balance actually charged.

### R6 · Guided creation and a useful first run

- **Create an assistant** opens the existing chat builder, now restyled.
- **Watch client flights** is offered as a starting prompt.
- **Connect for me:** the builder proposes the AirnodeHub flight-status source.
- Before finishing, the owner sees:
  - **What it reads:** flight status from AirnodeHub;
  - **Its rule:** e.g. *flag a delay over 30 minutes or a cancellation*;
  - **What it asks you before:** *sending an update to a client*.
- **Build → test → name or confirm → back to Home**, where the assistant is available in @ chat.
- **A useful run** returns:
  - the flight status, through the Gateway;
  - a **source receipt** (DESIGN §8);
  - a **draft client update** that goes to **Needs your review**.
- **Held updates:** an invalid, unverified or stale response becomes a **Held** item, and the update stays held.
- **Approval** is in-app only (*Approved — not sent. Sending isn't switched on.*).

**Acceptance**

- A fresh guided account creates Flight Watch through the existing flow.
- A draft survives a retry.
- A blank or failed build has a clear next action.
- The owner can run it privately before any publishing.
- One live flight check produces a correct receipt.

### R7 · Sample reliability and the path to earnings

- **Sample reliability** (always labelled *Sample*):
  - *97% sample reliability · 29 of 30 checks on time and current · last 7 days*;
  - and the one held check.
- Real assistants with no history show *Reliability history is still building*.
- **Listing preview** shows:
  - the published name;
  - the publisher (@handle, passport state);
  - what buyers receive;
  - the sample output;
  - the price per use.
- **Publish** uses the existing flow, and the showcase publishes Flight Watch **live**.
- **Sample earnings receipt** (labelled): buyer charge, specialist cost, platform fee, creator share, in dollars. Figures to be supplied by marketing.

**Acceptance**

- A reviewer can tell identity verification, source verification and reliability apart.
- Sample economics never mix with balances, real receipts or verified badges.
- The preview exposes no client records, private chat, credentials or internal receipts.

## 5. Information architecture

**Sidebar** (all signed-in guided pages):

1. **Logo** at the top. The owner passport chip (opening the passport and *Sign out*) sits at the bottom, under **Settings**; a slim top toolbar carries **+ New assistant**, the review bell and an overflow menu.
2. **Workspace**: **Home** (Chat and Overview; a conversation keeps Home highlighted) and **Needs review** (count). There is no Ask or Activity item.
3. **Your assistants** (+ **Create**): one row per assistant with a coloured marker and status dot.
4. **Settings** and the account chip, anchored at the bottom.
5. **Share card**: *Share Flight Watch with other businesses on Zynd* → **Preview listing**. Shown only when a ready, unpublished assistant exists.

**Routes**

| Route | Who | What |
| --- | --- | --- |
| `/sign-in` | anyone | Google sign-in |
| `/welcome` | signed-in, no choice yet | Guided or Developer |
| `/welcome/name` | guided, before claim | name → username |
| `/developer` | developer | labelled static preview |
| `/home` | guided, done | dashboard (`/` and `/agents` redirect here) |
| `/chat`, `/chat/[id]` | guided, done | @ chat, one thread per assistant |
| `/agents/new` | guided, done | the chat builder |
| `/agents/[id]` | guided, done | Overview (passport, purpose, balance, share preview, Publish) · Make changes · Activity · Settings |
| `/review` | guided, done | the whole inbox: Needs you, Held, Done |
| `/activity` | guided, done | everything that happened lately |
| `/settings` | guided, done | name and username (claimed once), sign out |

## 6. Trust and labelling

Three different claims, never merged into one badge:

| Claim | What it means | Where |
| --- | --- | --- |
| **Identity verified** | The owner or assistant ID is bound to keys Zynd holds and is on the registry | Passports |
| **Source signature checked** | The data was signed by the AirnodeHub operator it claims to come from, for this exact question | Source receipt |
| **Reliability** | How often checks were on time and current | Sample panel only, in this delivery |

**Samples** always carry the **Sample** marker. They live in `lib/sample.ts` and never write to balances, inbox, activity or identity state.

## 7. Privacy

- **Server-side only:**
  - private keys, API keys, n8n credentials;
  - raw provider payloads, prompts, wallet addresses, transaction hashes.
- **Never in analytics:** display names, full prompts, traveller details, private identity evidence. Analytics events carry IDs, types and counts only.
- **Account scoping:** the onboarding choice never grants access to another owner's data. Every read and write is scoped to the signed-in account.
- **Listing preview:** shows only what will be public.

## 8. Measurement

**Events:**

- experience selected;
- claim succeeded or failed;
- build completed;
- first successful @ run;
- receipt opened;
- passport check status;
- review approved or dismissed;
- repeat run.

**Guided activation:** the share of new guided accounts that complete a first useful run within one day. Report the denominators. Real runs and samples are kept apart.

**Guardrails** (target zero):

- duplicate claims;
- duplicate charges;
- cross-account exposure;
- a false **Verified** state.

**Baseline first:** measure time to the first useful result, and where people pause, before setting an activation target.

## 9. Readiness criteria

1. **Fresh accounts:** three consecutive rehearsals from a fresh guided account each complete name claim → assistant creation → @ message → live flight check. No state reset and no operator repair.
2. **Unaided users:** two colleagues who did not build the flow select Guided setup, explain the result and say who owns the assistant.
3. **Outages:** the established account, developer preview, stale response, balance outage and registry outage cases each behave as specified.

## 10. Decisions log

| Date | Decision |
| --- | --- |
| 26 Nov | Studio-only state lives in a Studio-local SQLite file; no changes to the shared Supabase or dashboard database. |
| 26 Nov | Draft passports show the Draft ID; Verify reports *not on the network yet* until published. The showcase publishes Flight Watch live. |
| 26 Nov | Existing Studio users see the choice once; Guided keeps their handle. |
| 26 Nov | "USDA" means aUSD on Base Sepolia. |
| 26 Nov | Home is the dashboard; chat is its own page; one thread per assistant. |
| 26 Nov | The visual reference ("Prodify") sets the look only; Studio's content and features replace its sample content, and unused parts are removed. |
| 26 Nov | Built: see DESIGN.md §15 for what differs from this document (same-choice repeats are a no-op, `Idempotency-Key` is required, the share preview never shows a real answer, "listing" is not on screen). |
| 26 Nov | Defaults: @ reaches own assistants only; username not editable; no mode switching; approval in-app only; public view shows name, handle and scoped state. |

## 11. Open questions

- **Sample earnings figures** (buyer charge, specialist cost, platform fee, creator share): marketing.
- **Demo flight**: which known flight number and date to use, ideally at an airport AeroDataBox tracks live.
- **Partner-facing names**: AirnodeHub, AeroDataBox and API3 in screenshots and claims. Marketing to confirm.
- **The listing price** for Flight Watch in the showcase.
