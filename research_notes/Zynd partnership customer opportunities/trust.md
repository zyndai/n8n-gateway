# Ownership, identity and trust product patterns

## What is already offered, and what is genuinely differentiating?

### Takeaway
Ownership and identity alone are already an established positioning claim. Zynd needs a narrowly useful service whose operator, permissions, evidence and measured history become visible to its customers. All product descriptions below are vendor claims or specification content, not independent evidence of adoption.

### Cited Findings
- ERC-8004 remains marked Draft. It separates identity, reputation and validation; identity is a transferable ERC-721 handle resolving to a registration file. Its security section explicitly says registration does not guarantee advertised capabilities are functional or non-malicious, and warns of Sybil reputation manipulation. — [ERC-8004](https://eips.ethereum.org/EIPS/eip-8004)
- Virtuals ACP describes Client, Provider and Evaluator roles, signed agreement, escrow and evaluation. Its four phases are request, negotiation, transaction and evaluation. — [ACP commerce layer](https://whitepaper.virtuals.io/about-virtuals/commerce-layer.md)
- The related Draft ERC-8183 models funded jobs, submitted deliverables, evaluator completion/rejection, and expiry/refund. Evaluator can be the client; an evaluator is not inherently independent. — [ERC-8183](https://eips.ethereum.org/EIPS/eip-8183)
- Virtuals' aGDP metric includes funds processed, trading value and service fees, not just revenue. Wallets and jobs likewise should not be casually reported as unique human customers or retained usage. — [ACP metric glossary](https://whitepaper.virtuals.io/acp/acp-glossary.md)
- Pearl markets user-owned local agents, self-custodied wallets, plain-language goals, pause/start controls, action visibility and a browse/select/start experience. Current catalog explicitly marks Optimus and Agents.fun unavailable. — [Pearl](https://pearl.you/)
- In a May 5, 2026 post, Valory says Optimus and Agents.fun saw reduced adoption; it also describes Polystrat integration breakage after a Polymarket wallet change. This historical post is a caution about dependencies/demand, not proof of all current catalog availability. — [Pearl update](https://olas.network/blog/a-sho)
- Relevance AI exposes approvals at selected steps, plain-language escalation conditions, and routing to existing communication tools. — [Approvals and escalations](https://relevanceai.com/approvals-escalations)
- Google's AP2 describes signed intent and cart mandates that preserve user authorization and permitted conditions. — [AP2 announcement](https://cloud.google.com/blog/products/ai-machine-learning/announcing-agents-to-payments-ap2-protocol)
- Visa TAP distinguishes agent identity, consumer recognition and intent, using merchant/purpose/time-bound signatures. Visa notes features remain in development/deployment and availability varies. — [Visa TAP](https://developer.visa.com/capabilities/trusted-agent-protocol)

### Inferences
- Copy the concrete patterns: named accountable operator, clear job promise, permission limits, approval inbox, deliverable receipt, and operational history. None requires leading with blockchains or wallets.
- Avoid building a broad agent marketplace at launch: discovery, reputation and creator monetization each depend on a supply/demand network the team has not yet demonstrated.
- Ownership should mean a defined bundle of user rights: edit configuration; control access; pause/revoke; export work/history; receive revenue if sold; transfer if supported. A token alone need not confer code, IP, customer-data or revenue rights.
- For product-market validation measure repeated paid job completion and retained customer usage; do not substitute protocol transaction counts or token trading volume.

### Gaps
- No evidence yet that Zynd customers will pay extra for ownership or portable identity.
- No validated willingness-to-pay, acquisition cost, or retention for proposed new audience.

## What can verification prove, and how should users see it?

### Takeaway
Separate operator identity, data provenance, execution evidence and output quality. A single green badge or unexplained score collapses different claims and would overpromise.

### Cited Findings
- AirnodeHub attestations bind upstream response bytes to signing Airnode, request hash and signed timestamp. — [Attestation](https://airnodehub-docs.api3.org/airnode/attestation)
- AirnodeHub distinguishes original-source signatures from intermediary signatures. Its current status says the aggregate bundle format and bundle verifier do not yet exist; agents should preserve individual attestations alongside their composed result and consumers verify each separately. — [Attested data](https://airnodehub-docs.api3.org/airnode/attested-data)
- ERC-8004 makes feedback signals public but leaves sophisticated aggregation off-chain; it requires reviewer filtering for summary reads because unfiltered data is susceptible to spam/Sybil manipulation. — [ERC-8004](https://eips.ethereum.org/EIPS/eip-8004)

### Inferences
- A signature establishes that bytes were signed by a key and were not modified; connecting that key to a real business requires a separate verification process. It does not prove the data is true, complete or suitable for a decision.
- A signed response timestamp is not necessarily the underlying observation timestamp. Show both if available, and stop calling data current when its observed time is missing or stale.
- An attested input does not verify an LLM's reasoning or derived recommendation. Preserve the source evidence and label generated interpretation separately.
- A service's successful HTTP responses do not measure usefulness or prediction accuracy. Define each metric against the actual job.
- Proposed UI evidence: “Operated by Acme Research — domain verified”; “Source: X, signed by Y”; “Observed 10:00, fetched 10:02”; “Can draft and notify; cannot buy”; “This version has 18 completed reports, 2 failures over 30 days”; “Customer accepted 14/16 reviewed reports”; “New version: limited history.” Numbers here are illustrative only, never seeded as real performance.
- If trust score is a demo requirement, make it expandable and task-specific: source coverage, freshness, measured delivery reliability, independent review, unresolved complaints and sample size/time window. Prefer “insufficient history” for new agents. Do not manufacture 97/100 or claim predictive profitability from uptime.
- Avoid letting copies inherit all reputation: show creator attribution, original lineage and instance-specific performance. Separate agent versions, owners and operator changes from accumulated history; disclose changes.
- The strongest failure scene is stale/invalid evidence → agent withholds its confident answer, asks for review, and explains why. It demonstrates trust behavior better than an animated badge.

### Gaps
- Actual AirnodeHub catalog coverage, operator-to-provider mapping and available historical timestamps need verification for any chosen demo.
- Need decide who resolves complaints, what “verified owner” checks, and whether ownership transfers affect score/history.

## Which nontechnical customer and demo best use these ideas?

### Takeaway
Best initial hypothesis: a domain expert or small service business that already delivers recurring analysis to a paying audience. Their agent extends an existing trusted relationship. Strongest non-trading alternative: a procurement/commodity-monitoring service for a narrow business vertical, conditional on data availability.

### Cited Findings
- Existing agent products already present ownership/control and task approvals; these are competitive patterns, not unique differentiators. — [Pearl](https://pearl.you/); [Relevance](https://relevanceai.com/approvals-escalations)
- AirnodeHub supports preserving source attestations with a composed answer, providing a plausible evidentiary layer for a delivered brief. — [Attested data](https://airnodehub-docs.api3.org/airnode/attested-data)

### Inferences
- Candidate A, strongest partnership demo hypothesis: research newsletter or trading-community operator with existing members and a daily manually produced market brief. Creator/operator is the expert; customer is a subscriber; agent delivers monitoring, source-backed briefs and rule-triggered alerts. Owner approves publishing. Monetize per workspace/member band or usage, then share revenue only if the platform actually handles subscriptions. Success: repeat use and time saved without increased corrections, not trading returns. Identity matters because recipients want to know whose methodology and responsibility they rely on.
- Candidate B, strongest broader-business hypothesis: independent procurement consultant/agency serving retailers or manufacturers in a single commodity-sensitive vertical. Agent monitors supported input prices/FX/supplier quotes, flags changes against customer rules, drafts sourcing updates, and provides a receipt of sources and owner approval. AirnodeHub usefulness depends on relevant APIs; do not pretend market prices replace actual negotiated supplier quotes. Customer pays recurring per client portfolio. Trust matters when the agent represents the consultant to clients.
- Candidate C: SME import/export owner whose margins shift with currencies or commodity inputs. They configure watchlists and margin thresholds, receive a daily actionable exception list with evidence and human approval for supplier communications. Clear job, but creator=consumer weakens external identity benefit; test whether source freshness and saved effort suffice.
- Candidate D, later: branded business representative that answers clients using approved price/inventory/availability feeds and an explicit authority limit. Ownership/identity is concrete because counterparties need to know whether an agent really represents the business. More integration work and less guaranteed AirnodeHub fit.
- Demo narrative: select a specific job → answer five business questions → preview a real evidence-backed output → confirm owner and permitted actions → share/subscribe → inspect one run receipt → show stale source or ambiguous request being withheld/escalated. Keep code, graph editors, keys and signature hashes in details.
- Defensibility hypothesis: vertical templates + distribution through existing experts + validated outcome history + customer-specific rules and correction workflows. Registry technology alone is imitable/interoperable and offers no demonstrated moat.
- Critical interview prompts: Who will receive and rely on the output? What did they pay for last month? Show last three recurring tasks and errors. What harm would a wrong alert cause? Would they pay for quicker output absent verification? Who is trusted now and why? Which proof would change a real decision? Is publishing under the owner's name acceptable? Would they pay for creating their own agent or simply subscribe to one expert's service?

### Gaps
- These are unvalidated segment hypotheses, not conclusions about demand. Need reachable customers, paid workflow evidence, partnership requirements and feed catalog before ranking confidently.
- Need distinguish demo buyer/audience from future paying user and establish whether ownership means creator IP, operational control, legal accountability, revenue rights, transferability, or portability.
