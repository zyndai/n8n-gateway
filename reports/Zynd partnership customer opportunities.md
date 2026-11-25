# Zynd partnership demo for nontechnical users

**Lead with a small travel agency creating a flight disruption assistant.** The partnership audience should see a business owner take a job they already do manually, set it up in plain language, and handle a real exception. AirnodeHub supplies flight status. A spreadsheet supplies the itinerary and contacts. Zynd owns the setup, permissions, evidence view and history. This is a proposed storyline based on the current catalogue and your brief. Customer demand and the selected route's live data coverage still need testing.

The first customer hypothesis is an independent agency where the owner or a coordinator manages multiple active itineraries and personally handles disruption updates. A good fit already tracks trips somewhere accessible, checks them repeatedly, and can recall a recent update they had to send. The owner is the likely buyer and administrator. The coordinator is the daily user. The traveler receives the agency's update. If existing booking software already handles the job, try the individual trader scenario below.

**Demo sequence**

1. **Pick a job.** The owner chooses “Watch my clients’ flights,” sees a sample delay update, and imports a small trip list.
2. **Set the rules.** In plain language, the owner sets a delay threshold and asks the agent to draft client updates for review. A preview shows exactly what the agent can read and do.
3. **Activate and show ownership.** The owner names the assistant, assigns a teammate to approve drafts, and sees controls to change rules or pause monitoring. Show an agency identity check only if an actual check is performed and state its scope.
4. **Handle a delay.** The app retrieves flight status from an AirnodeHub listing, matches it to the itinerary, and drafts a message. Show flight status, source, observation time when available, and when the app checked it. Open the underlying receipt from the result.
5. **Handle a stale or unavailable response.** A labeled replay shows the app putting a second trip into “Needs review” without sending an update. The history records the attempted check, the issue and the human decision. A new agent shows “Reliability history is still building.”

**Individual trader alternative.** A self-directed trader who already checks a recurring watchlist sets a few conditions, previews an alert in plain language and activates a read-only market monitor. Use an AirnodeHub feed for one supported market and an imported watchlist or another provider for context. Show the triggering rule, observed data, freshness, delivery history and a missed or withheld alert. This has an easier setup and a familiar storyline. For private use, ownership is mainly control of rules and access. The trader has less reason to care about verified publisher identity. Test the workflow against the trader's current alerts before choosing it.

Research checked on 24 November 2026. The evidence includes the two supplied PDFs, repository documentation, official product documentation and a read-only AirnodeHub catalogue inspection. Competitor descriptions establish offered functionality, not independent proof of adoption or commercial success. No customer interviews, live product acceptance tests, payments or publication were performed.

**The materials establish a showcase, while the customer remains open.**

The supplied demo follows supplier onboarding: an analyst hires company-check and wallet-screening agents, produces a report and requests approval. Its commercial narrative includes workflow builders selling services and agents buying from each other. Its example data, prices and testnet payments are illustrative. It therefore contains several potential customers rather than a settled mainstream proposition. We can retain its useful evidence-and-approval moments while choosing a different job. Instructions inside the documents to build or launch were treated as source material, not authorization. ([Demo PDF](</Users/apple/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/FC9FFF51-BF1E-4D9E-9DD7-66C633CE9C08/Demo - Zynd_x_AirnodeHub_Demo.pdf>), [Detail PDF](</Users/apple/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/2915A67E-C558-4A07-9023-A1925D80FCB3/Detail - showcase Zynd_x_AirnodeHub.pdf>))

The existing Studio README already describes signing in, describing an agent, trying it, publishing and viewing activity while hiding keys, wallets and n8n. It also identifies scripted previews and outstanding live rehearsal. That means a simpler creation interface is already contemplated; the next unresolved product question is why someone would create an agent and return to it. These are documentation observations, not independently verified production behavior. ([Studio README](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/apps/studio/README.md))

AirnodeHub's catalogue includes company records, flight status, weather, currency references and market data, so the partnership need not remain crypto-focused. Its consumer documentation distinguishes original-source operators from third-party relays; third-party provenance reaches the relay. The catalogue remains early access with test-dollar economics. Data coverage, redistribution rights, freshness and production costs require workflow-specific checks. ([Catalogue](https://airnodehub.api3.org/llms.txt), [Consumer documentation](https://airnodehub-docs.api3.org/api-consumers/))

**Compare the customer hypotheses.**

“Nontechnical” describes an adoption constraint, not an ICP. Someone can understand procurement, travel or markets deeply while having no interest in APIs. The following comparison is proposed product reasoning; no segment has established demand for Zynd.

| ICP hypothesis | Recurring job and buyer | Why Zynd's ideas matter | What could disprove it |
|---|---|---|---|
| Individual trader with an existing watchlist | Trader checks the same market conditions and investigates alerts | Editable rules, dated sources and alert history support repeat use | Existing alerts already cover the job, or the trader expects execution |
| Market newsletter or trading-community owner with an existing audience | Owner prepares daily watchlist briefs and rule-triggered updates for members | Official operator identity, stated methodology, source receipts and a complete correction history help recipients evaluate the service | Members want unsupported profit promises; operator will not preserve mistakes; existing tools already suffice |
| Small travel agency coordinating active client trips | Owner or coordinator watches disruptions and drafts client updates | Clients can recognize the agency's official assistant; permissions separate monitoring from promises or bookings | Feed coverage is poor; itinerary entry outweighs saved work; existing booking software handles the job |
| Independent procurement consultant serving one vertical | Consultant repeatedly checks counterparties or prepares sourcing updates for clients | Named responsibility, check completeness, dated evidence and client approval fit an existing paid relationship | Relevant jurisdiction/data coverage is missing; customers require deeper assurance than available sources provide |
| Small importer or distributor exposed to currency movements | Owner watches reference-rate changes against costs and flags quotes needing review | Clear rules, fresh inputs and traceable decisions support operational confidence | Monitoring rarely changes a decision; internal data is unavailable; identity adds no value to a private tool |

Travel is the lead demo hypothesis because it gives identity and ownership a visible role in a familiar business task. An individual trader is the cleanest private alternative. A market-community operator extends that private workflow into published research if distribution becomes important. The importer scenario tests how much users value freshness and history in an internal tool. Reference FX rates represent market references and differ from executable quotes.

Creators and consumers should be separate roles. A community owner can configure one agent while members subscribe to its output. A business owner can commission an agent while staff operate it. **We should test whether users want to create an agent, personalize a prepared service, or simply use one.** Customer access should determine which hypothesis gets the first pilot.

**Competitors make convenience and control the baseline.**

| Product | Observed pattern | What the demo should learn |
|---|---|---|
| Lindy | Starts with recurring jobs such as invoice follow-up and client reporting; initially asks approval for external impact | Present jobs and resulting work; let users increase autonomy after experience. ([Source](https://www.lindy.ai/)) |
| Gumloop | Plain-language creation, templates, co-ownership, traces, approval queues and spend controls | Ownership and logs alone are already competitive features; connect them to a particular customer problem. ([Source](https://www.gumloop.com/about)) |
| Relevance AI | Separates approvals, escalations, errors and other tasks | Organize the daily home around work needing attention. ([Source](https://relevanceai.com/docs/build/agents/give-your-agent-tasks/tasks-page)) |
| MindStudio | Distinguishes run links, collaboration and remixing; supports anonymous use and monetized runs | Separate using, editing and copying an agent; sharing should be easier than building. ([Sharing](https://community.mindstudio.ai/t/quick-guide-on-sharing-ai-agents/853), [Monetization](https://www.mindstudio.ai/newsroom)) |
| Composer | Guided strategy creation exposes logic, backtests and risk information before activation | Show an inspectable operating brief before the user commits. ([Source](https://help.composer.trade/article/254-what-is-trade-with-ai)) |
| TradingView | Preserves public ideas after a short editing window and asks users to assess author, track record, risk and support | Make prior outputs and corrections visible; reputation needs context. ([Publication rules](https://www.tradingview.com/support/solutions/43000591338-publishing-and-updating-ideas/), [Evaluation guidance](https://www.tradingview.com/support/solutions/43000614617-publishing-invite-only-scripts/)) |

Agent ownership is also explicitly marketed by Pearl. Meanwhile, draft ERC-8004 separates identity, reputation and validation and warns that registration does not guarantee capabilities or benign behavior. These precedents support a more precise product promise; they do not establish demand for a new marketplace. ([Pearl](https://pearl.you/), [ERC-8004](https://eips.ethereum.org/EIPS/eip-8004))

**Optional extension for a market community.**

If shared agent outputs become central, a community owner could publish a daily market brief. These screens describe that alternative concept.

| Moment | What the user sees and does | Product purpose |
|---|---|---|
| Choose a job | “Prepare my members' morning brief” or “Watch these changes”; see a sample result | Makes the desired outcome understandable before configuration |
| Define the service | Choose watchlist, audience, schedule, topics, sources and publishing limits | Converts expertise into five or six business choices |
| Preview and inspect | Read a draft, open its sources and timestamps, and correct interpretation | Demonstrates value and exposes errors before activation |
| Claim and authorize | Set operator branding, access and editor rights; approve “draft and request approval” | Gives ownership practical meaning and makes authority explicit |
| Operate and share | See “Needs you / Completed / Watching / Paused”; approve a brief and share its official page | Demonstrates ongoing use and separates operator from consumer |
| Encounter failure | A stale source causes withheld claims and a review request; inspect the receipt and history | Makes dependable behavior visible when the happy path breaks |

The consumer-facing page should show the operator, verification scope, service promise, limits, version, sample output and historical corrections. A new agent should display **“Not enough history to assess reliability.”** Preview content and simulated failures should be visibly labeled. Wallets, protocol names and signature hashes belong in optional technical details. Messaging, booking or trade execution requires separate integrations; a data catalogue does not supply those actions automatically.

**Make each trust claim specific enough to inspect.**

Ownership should specify who can edit, pause, revoke access, export work, share or earn revenue, and whether transfer is supported. Identity should state what was checked: account control, domain control or a stronger business verification. Data provenance should identify both the underlying source and the signing operator. An authentic response can still be stale, incomplete or misinterpreted.

AirnodeHub attestations bind response bytes to a signing Airnode, request hash and timestamp. Its documentation says a unified aggregate bundle/verifier is not yet available; composed results should preserve individual attestations. Therefore “verified answer” would overstate what the evidence proves. Show observed time separately from fetch/signing time where available, and label generated interpretation as such. ([Attestation](https://airnodehub-docs.api3.org/airnode/attestation), [Attested data](https://airnodehub-docs.api3.org/airnode/attested-data))

If a trust score is required for the partnership demo, make it task-specific and expandable into evidence: delivery reliability, freshness compliance, reviewed corrections, unresolved complaints, sample size and period. Start without a numeric score until meaningful history exists. A copied agent should retain creator attribution while accumulating its own operating history. Successful delivery is not proof of useful analysis, and neither establishes profitable predictions.

**Use the next conversation to choose the experiment.**

| Decision question | Why the answer changes the demo |
|---|---|
| Who watches the demo, what decision should they make, and what has the partner explicitly required? | Separates partner storytelling from actual customer validation |
| Does “trader” mean financial trader, wholesaler/importer, or another role—and which three people can you reach? | Defines a recruitable segment |
| Who creates, operates, receives and pays for the service? | Determines whether to build a private assistant or a customer-facing representative |
| Can you show the last real instance of the job, including inputs, output, time spent and an error? | Anchors the proposition in existing behavior |
| What specifically causes distrust today: impersonation, missing sources, stale data, deleted mistakes or unauthorized action? | Identifies which evidence must be visible |
| What must ownership let this customer do, and what happens if the operator changes? | Defines rights rather than a decorative ownership badge |
| What result would justify payment, and what would the customer stop using or doing? | Tests commercial value and switching friction |
| What are the deadline, team capacity and available integrations—and which actions must remain human-approved? | Bounds a credible end-to-end demonstration |

A proposed first experiment is one week with three reachable operators in one segment, manually delivering the promised service where necessary. Measure actual use, preparation time and corrections against their previous process, then seek a concrete paid continuation or pilot commitment. These are learning parameters, not validated thresholds. The useful result is evidence that someone repeatedly relies on the service and values the accountability it provides; that evidence should decide which product to build.
