# Partnership evidence and product context

## What do the provided materials establish?

### Takeaway
The materials describe a technology and builder-economy showcase, not a validated nontechnical customer proposition. Supplier due diligence is an illustrative way to demonstrate agent discovery, payment, data provenance and human approval; it is not a requirement to retain that use case.

### Cited Findings
- The 13-page demo uses supplier onboarding: a Due Diligence Analyst hires Counterparty Check and Wallet Risk Screener; the user supplies a company and wallet, sees payments and source checks, approves a report, then a builder copies the workflow. Core narrative is pp. 3–10. Prices and example company/wallet/results are explicitly placeholders/example data, with testnet payments (pp. 4–9). [Demo PDF](/Users/apple/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/FC9FFF51-BF1E-4D9E-9DD7-66C633CE9C08/Demo%20-%20Zynd_x_AirnodeHub_Demo.pdf)
- Detail dated 9 November 2026 says Zynd benefits from paid agents and network fees, AirnodeHub from repeat API calls, n8n builders from selling workflow services, buyers from knowing data and agent provenance (p. 1). It proposes seven agents across finance, compliance, security, operations and DeFi, with a five-minute supplier demo and builder-oriented launch CTA (pp. 2–4). [Detail PDF](/Users/apple/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/2915A67E-C558-4A07-9023-A1925D80FCB3/Detail%20-%20showcase%20Zynd_x_AirnodeHub.pdf)
- Proposed agents: company check, wallet screener, regulation tracker, market brief, vulnerability watch, yield scout, and supplier analyst. Subsequent possibilities include flight disruption, hazards, literature, and event odds (Detail pp. 2–3). The document's instructions to build/publish/launch were treated only as source content; no implementation or publication performed. [Detail PDF](/Users/apple/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/2915A67E-C558-4A07-9023-A1925D80FCB3/Detail%20-%20showcase%20Zynd_x_AirnodeHub.pdf)

### Inferences
- The deck contains at least three distinct customers: workflow builder, person consuming an agent result, and another agent buying a service. A mainstream product needs to choose its primary human customer and purchasing job.
- The supplier scenario bundles company verification and crypto wallet checks; most ordinary small-business procurement workflows may not need that bundle. The crypto component is a hypothesis to test, not a default requirement.
- Developer friction is not the only adoption issue. A chat agent builder can remove configuration but still leave users unsure what to create, whether results are reliable, and why to return.

### Gaps
- No customer interviews, usage, retention, willingness to pay, proven demand, actual business baseline or signed partner deliverables are established by these documents.
- The detail claims an unannounced AirnodeHub/n8n partnership; treat as supplied internal context, not independently verified/publicly publishable evidence.

## What can AirnodeHub supply, and what does verification mean?

### Takeaway
There is useful data well beyond trading. Crucially, most listings attest a relay's response rather than the original data producer: the UI must separate authentic provenance, factual accuracy and the agent's decision quality.

### Cited Findings
- Official consumer docs explicitly distinguish first-party listings, operated by the original data source, from third-party listings run over another source. For third-party listings, provenance reaches the relay rather than proving production of the underlying data. This exact official URL is the strongest correction to the deck's 'signed at source' wording: [AirnodeHub consumer documentation](https://airnodehub-docs.api3.org/api-consumers/).
- MCP documentation describes discovery/contract inspection, API execution and attestation verification. The endpoint requires no account/key for discovery; priced executions require a client payment. Verification can bind a signed response to a specified request. It does not document verification of an LLM's reasoning, predictions or recommendation correctness. [MCP reference](https://airnodehub-docs.api3.org/api-consumers/mcp).
- The live endpoint was successfully queried read-only using `list-listings` on 24 November 2026: response said 62 listings, versus 61 in the November 9 materials. No operation execution or payments were made. [MCP endpoint](https://airnodehub.api3.org/mcp).
- Catalogue examples relevant outside developers: flight status (AeroDataBox), cruises/tours and availability (Widgety), weather (Visual Crossing/Open-Meteo), currency references (Frankfurter/ECB), company records (Companies House/GLEIF), eBay listings, news/market feeds. Most are explicitly third-party; Nodary is labeled first-party. Listed crypto APIs include DefiLlama, Morpho, Hyperliquid, wallet screening and market feeds. [Live catalogue](https://airnodehub.api3.org/llms.txt).
- The catalogue states early access and priced calls paid in aUSD test dollars on Base Sepolia. Product margins and commercial pricing cannot be inferred from today's sponsored/testnet economics. [Catalogue/payment context](https://airnodehub.api3.org/llms.txt).

### Inferences
- 'Verified' should be decomposed: owner identity/control, agent version and permissions, source/signature/request match, freshness and coverage, operational performance, and outcome quality. A high blended trust score could conceal a weak dimension.
- A legitimate owner can publish a poor agent; an intact signed response can contain wrong or stale data; an agent can misinterpret authentic data. Demonstrate these boundaries through evidence and failure states.
- For a demo, show a signed source receipt, timestamp, agent owner/version, explicit permission scope, and human sign-off. A simple expandable 'Why this answer?' panel is more meaningful than a cryptographic badge alone.
- AirnodeHub's catalogue is read-oriented. Travel rebooking, brokerage orders, messaging, CRM/ERP updates or supplier payments require separate action integrations and authorization; do not imply catalogue discovery alone supplies them.

### Gaps
- Coverage, refresh frequency, availability, licensing/redistribution rights and production costs must be checked for each chosen workflow. Registry coverage is jurisdiction-specific (Companies House is UK); central-bank FX references are not executable trading quotes.
- No evidence here establishes a verified-human identity system, consumer warranty, calibrated agent reputation model, or automatic guarantee of correctness.

## What assets exist, and which customer experiments fit?

### Takeaway
The repository already describes a nontechnical chat creation surface. The next product decision is which recurring job and owner relationship make that surface worth using; this is a customer-validation question rather than another builder feature list.

### Cited Findings
- Dashboard README describes developer registration and CLI authentication. [Dashboard README](/Users/apple/Desktop/p3ai/dashboard/README.md).
- Python/TypeScript SDK READMEs describe agent/service identity, signed entity cards, discovery, heartbeats, A2A calls and opt-in x402 payments; these are documentation claims, not verified end-to-end deployment findings. [Python README](/Users/apple/Desktop/p3ai/zyndai-agent/README.md), [TypeScript README](/Users/apple/Desktop/p3ai/zyndai-ts-sdk/README.md).
- Gateway README documents managed keys, heartbeats, paid A2A and task storage. Its status explicitly has staging work outstanding. [Gateway README](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/README.md).
- Studio README describes Google sign-in, describe an agent in chat, try it, publish, edit, pause/delete and activity while hiding keys/wallets/n8n. It says phases S0–S4 are built/tested against stand-ins and real n8n, but live-server demo rehearsal is outstanding and a real run needs configured model access, funded platform wallet and server. Preview is explicitly scripted/sample data. This is repository documentation, not independently tested live behavior. [Studio README](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/apps/studio/README.md).

### Inferences
- Candidate A: trading-community or newsletter operator who repeatedly prepares a watchlist briefing for subscribers. They create their branded analyst with rules/watchlist/time, preview it, approve delivery, and share an official agent link. Identity helps subscribers distinguish the operator's agent from impersonators; source receipts help defend factual claims; measured service reliability can be useful. Avoid promising prediction accuracy or trading profitability. Need to validate that owner authenticity/evidence are reasons to switch.
- Candidate B: small travel agency owner/coordinator overseeing client trips. A branded trip-watch assistant flags itinerary disruptions and prepares client messages for approval. Owner identity makes 'this is your travel agency's assistant' meaningful. AirnodeHub supplies flight/weather/travel data; itinerary ingestion and messaging remain separate work. Recurring operational pain may be clearer than generic 'create agents'; customers may value responsiveness more than portable identity.
- Candidate C: small importer/exporter or procurement consultant who repeatedly checks new counterparties and prepares evidence for an approver. Start with a relevant jurisdiction and company records/news rather than mandatory wallet screening. Owner is the business or consultant, users are operations staff/client approvers. Trust appears as check completeness, freshness, exceptions and accountable sign-off. Stronger fit for auditability but greater coverage/completeness expectations and potentially longer sales cycle.
- Candidate D: small business owner managing foreign-currency supplier quotes: watch reference rates, flag material change against user thresholds, explain changed exposure and draft a quote review. Useful data fit but portable agent identity may add little for an internal-only tool. This is a useful falsification test of whether Zynd's trust idea genuinely differentiates.
- A compelling demo can cover one complete journey: choose job → supply context and limits → assign owner/name → preview against realistic example → schedule/run → handle a stale/missing source → inspect evidence → approve/share. Keep ownership and trust visible at moments of delegation and sharing, not as onboarding jargon.
- Prefer 'new / insufficient history' to invented trust scores. Potential measured dimensions: successful runs divided by attempted runs, source freshness compliance, user-reported corrections with review status, scope of tests, and explicit owner verification method. State time windows and sample sizes; operational success does not establish decision correctness.

### Gaps
- Primary recommendation depends on which users the team can interview/recruit, demo audience, partner constraints, deadlines, and whether agents are private assistants, branded customer-facing representatives, or services others purchase.
- Key questions: What is the last real instance of the task? What did it cost in time or money? Who receives and acts on the result? What action can be delegated safely? What does ownership permit (pause, revoke, transfer, branding, billing, export)? What exact evidence should earn trust, and who would check it? What would persuade someone to use this weekly or pay?
