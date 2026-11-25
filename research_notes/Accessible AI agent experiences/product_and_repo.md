# Product grounding and accessible creation models

## What does the existing product already support?

### Takeaway
The fastest improvement is to separate personal use from marketplace publishing and wrap the existing guided builder in concrete business outcomes. Repo documentation already describes silent identity creation and using private drafts before publication; do not tell the user these must be invented from scratch.

### Cited Findings
- Studio is documented as Google sign-in → describe an agent → try it → publish to Zynd. Users do not see n8n, keys or wallets. Its README labels implementation tested against stand-ins and real n8n but still needing a real end-to-end run; this is repo evidence, not a deployed-production audit. [Studio README](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/apps/studio/README.md)
- First sign-in silently provisions each user's own Zynd developer identity, auto handle, API key and n8n credential. Existing credentials are reused. A new agent gets a DRAFT listing, ID and wallet; builder asks at most three plain questions, finds helpers, validates and tests. [Studio plan](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/docs/STUDIO_PLAN.md:83)
- Private drafts can already be run in chat via manual mode. Publishing activates network discovery and hiring, with name/description/category/price. Therefore "publish" currently bundles marketplace exposure with operational activation in users' mental model, but private use exists. [Studio plan](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/docs/STUDIO_PLAN.md:98)
- Current allowed integrations are platform OpenAI, Zynd agents, AirnodeHub and public APIs needing no key. AIRNODE_SOURCES config controls which sources and operations are offered. This is not evidence that Gmail, QuickBooks, bank or other private-account OAuth connectors exist. [Studio plan](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/docs/STUDIO_PLAN.md:20)
- Airnode here is AirnodeHub: allow-listed listing URLs, priced x402 calls in test aUSD on Base Sepolia, signature/request-hash verification, payment caps and re-verification of saved attestations. It should not be conflated with unrelated API3 Airnode. [API contract](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/docs/N8N_API.md:32)
- Existing demo centers on supplier checking before payment, with agent-to-agent hiring and paid data. [Demo](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/docs/STUDIO_DEMO.md:3)

### Inferences
- Default user-facing action should be "Use my assistant" after a successful preview. Treat "Share with team" and "Offer on the Zynd network" as separate optional decisions. Do not silently publish private business instructions or make an agent discoverable merely to simplify clicks.
- A supplier verification assistant is the nearest plausible first wedge because it uses the existing documented capabilities. Receivables chasing, reconciliation or cash-flow monitoring require private data ingestion/connectors and perhaps scheduling; label as proposed expansion.
- Hide identity mechanics, not scope or cost. Explain "Only you can use this", "Can read invoices", "Will ask before sending", "Maximum spend" in ordinary language. Zynd identity is provenance and ownership plumbing, not automatic permission to access any app.
- Valid signature means data origin/integrity under the verification assumptions, not that an agent's recommendation or upstream financial data is true.

### Gaps
- No production funnel, user research, support logs, target geography or actual installed customer apps were provided. Ranking is a product hypothesis, not empirical conversion evidence.
- Repo status claims were not executed or audited. Read docs only; existing local changes were left untouched.

## Which creation and distribution models deserve the five slots?

### Takeaway
Use five genuinely different experiences: outcome-first assistants; messenger concierge; in-context workplace assistance; wallet/home-screen shortcut; trusted partner setup. They can share a backend and coexist; only the first, second, third and fifth fundamentally reduce creation burden, while wallet primarily solves return access.

### Cited Findings
- Zapier documents template agents with preset instructions/apps, or natural-language custom setup followed by connecting the identified apps. It also documents independent per-owner copies of shared templates. The current page says Agents is migrating to AI by Zapier, so cite as a documented pattern, not an unqualified enduring product recommendation. [Zapier creation guide](https://help.zapier.com/hc/en-us/articles/24393442652557-Build-an-agent-in-Zapier-Agents)
- Microsoft documents creating an agent directly from selected SharePoint files/folders or a document library. Selected content becomes initial scope; answers respect source access. It requires licensing/pay-as-you-go and edit permissions. The page flags a mid-November 2026 upgrade, so exact UI may transition. [Microsoft guide](https://support.microsoft.com/en-us/sharepoint/copilot-in-sharepoint/create-an-agent-in-sharepoint)
- Google documents contextual Gmail add-on UI when reading/composing a message, calls to external services and draft creation. This enables acting on the item already in front of the user. [Google Gmail add-ons](https://developers.google.com/workspace/add-ons/gmail)
- Google also documents limitations: card-based UI, limited event detection, and incomplete mobile support; Gmail reading contextual triggers have support but general mobile homepages do not. Do not promise an arbitrary all-app overlay or universal phone experience. [Google restrictions](https://developers.google.com/workspace/add-ons/guides/workspace-restrictions)
- QuickBooks documents a business administrator inviting an accountant, with an invitation and acceptance workflow. This establishes a familiar delegated-help pattern, not proof that a Zynd integration or reseller program exists. [Intuit accountant invitations](https://quickbooks.intuit.com/learn-support/en-global/help-article/accountant-access/invite-accountant-users/L2AcdYvHw_ROW_en)
- QuickBooks private-company API access requires user authorization and company-bound access tokens; expiry can require reauthorization. A Zynd identity or pass cannot replace that consent. [Intuit OAuth documentation](https://static.developer.intuit.com/output_html/qbo/docs/develop/authentication-and-authorization/oauth-2.0.html)

### Inferences
**Model 1: Choose a business result, receive a ready assistant.** Best default self-service. Entry is "Check a supplier", "Explain this invoice", or "Track overdue invoices", not an empty agent builder. Choose one → supply company name/URL or a file → answer two or three business questions → see first result → save/use. Use sample data before signup where useful; require auth before saving private results and access grants. Configure identity/agent behind the scenes after the appropriate sign-in and consent. Repeat via saved assistant or delivery channel. For a viable current MVP start with supplier checking; invoice/file ingestion must be implemented if not already available. Templates define inputs, expected output, allowed tools, cost cap and test cases. Optional "Make changes" conversational editor remains available. Main risk: many attractive templates with unreliable or nonexistent integrations. Start with 3 narrow, tested outcomes.

**Model 2: Messenger concierge.** Parent's channel researcher covers policy. Creation should be guided voice/text dialogue plus a preview of what the assistant will do, not expecting the user to write a prompt. Reuse same model configuration and permissions. Do not force WhatsApp if AI-provider policy blocks eligibility.

**Model 3: Assistant inside the existing work item.** Best for desk-based finance teams. User opens supplier email/invoice in Gmail, Outlook or an accounting partner UI → "Check supplier" → relevant input already selected → one-time identity linking and necessary consent → result appears beside that item → "Do this for similar invoices" proposes a reusable assistant. Repeated use happens in the same tool. This can reduce both navigation and the effort of explaining context. Begin with one host and one read-only action; generic browser automation across banking/accounting apps is not the MVP. Data access, tenant admin approval, distribution review, context capture and app-specific UI need implementation. Gmail add-on is a supported host mechanism, not proof of current repo support.

**Model 4: Personal agent card in wallet/home screen.** Parent's wallet researcher covers authentication specifics. Best framed as a return-use accelerator after template or partner onboarding; it cannot by itself choose a useful task, connect apps or establish ongoing authorization.

**Model 5: Accountant/consultant sets it up; owner claims it.** Best for owners who do not want to configure software. Accountant or local implementation partner selects a tested business recipe, configures company-specific rules and prepares a sample. Owner receives "Your weekly collections assistant is ready" invitation → authenticates/claims company ownership → grants app access personally → sees sample → confirms boundaries and delivery time → receives outputs and approvals in chosen channel. Partner can configure under explicit delegated role; owner can revoke partner without losing agent, data or identity. Do not collect customer passwords or share partner credentials. Separate tenant ownership, partner administration and end-user permissions. Repeat use is approving recommendations or asking follow-ups, not visiting builder. Start manually with 5 partner firms rather than building a partner marketplace. Main tradeoff is service delivery margin and support load; measure partner time per activated customer. Partner must not own customers' agents by default.

Cross-cutting creation pattern: let users demonstrate work by a sample document, selected email or voice explanation, then show a concrete result before asking them to reason about triggers/tools/agents. Document Q&A is only one capability; it must not be confused with permission to send invoices or move money.

### Gaps
- No evidence here for exact conversion lift or willingness to pay for these models. Five ways are design proposals supported by known platform patterns.
- Host install approvals and OAuth eligibility differ by organization, geography and connector. Budget for them; don't market universal one-click setup.

## What should be prioritized and measured?

### Takeaway
Ship one shared private activation flow and a narrow outcome template first, validate with actual nontechnical users, then add one repeat-use surface and one acquisition route. A five-channel simultaneous build would obscure whether failures come from weak value or entry friction.

### Cited Findings
- Existing Studio already has the reusable provisioning, guided build, test-before-ready, agent chat and editing concepts to support this foundation. [Studio plan](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/docs/STUDIO_PLAN.md)
- Existing docs explicitly mark real end-to-end demonstrations and funded paid-helper use as still open in places, making complete usable-task success a more meaningful launch gate than number of agents created. [Studio README](/Users/apple/Desktop/p3ai/zynd-n8n-gateway/apps/studio/README.md)

### Inferences
Suggested ordinal assessment (judgment, not measured): outcome-first has high activation potential and highest reuse of current repo; partner setup has highest likelihood of success for least technical owners but labor cost; embedded host has high daily-use fit for finance but higher integration effort; messenger has strong convenience but potentially severe platform-policy dependency; wallet has low creation impact and good repeat-entry potential, so sequence later.

Suggested weights if a scoring matrix is desired: 30% first useful task success, 20% repeat-use fit, 20% implementation feasibility with current product, 15% channel/distribution feasibility, 15% permission clarity and control. Avoid pseudo-precise scores until customer validation.

Validation plan: recruit 12–15 target users across owner and finance roles, show a real task they already do, compare current flow against the outcome-first prototype, observe without coaching. Such a small study diagnoses usability failures and yields directional signals; it does not establish statistically reliable conversion lift. Then run instrumented pilots and broader controlled tests.

Primary funnel: entry → meaningful task selected → identity linked → required data connected → first verified useful output → repeat successful task within 7 days. Define activation as one task whose output the user confirms useful, not signup/agent publication. Track median and p90 time-to-first-useful-result; percentage completing without human help; dropoff at each connector/consent step; wrong-account/ownership errors; week-one successful repeat use; retries and abandoned builds; support minutes per activated business; paid data/model cost per successful task; partner setup time and retention. Segment by role, channel, task and mobile/desktop.

Example pilot targets, explicitly product goals rather than research claims: at least 80% complete a narrow supported task without coaching; median first value under 3 minutes for a template requiring no external account connection; returning familiar-device task start within 10 seconds. Measure connection time separately so it is not hidden. Financial actions should begin read-only or draft-only; any write/send/payment capability needs explicit scoped authorization and review appropriate to consequences. Ordinary source retrieval need not be burdened with repeated confirmations.

Proposed rollout: (1) one verified supplier-check template, private-use CTA, recoverable sessions and funnel instrumentation; (2) guided configuration from real examples and an optional home-screen shortcut; (3) pilot one embedded host OR eligible messaging surface, selected by target users' habits; (4) partner-assisted setup for high-value accounts; (5) wallet optional after demand is demonstrated. Do not commit dates without staffing/integration assessment.

Accessibility and segment mapping (design recommendations): small business owners benefit from outcome-first and partner setup; finance teams benefit from contextual embedded actions and business templates; older users should be offered the same full capabilities with readable high-contrast screens, generous tap targets, familiar words, visible step progress, and recovery/back controls. Age should not be used as a proxy for inability. Voice is optional with an editable transcript, a text alternative and a clear preview before consequential actions; do not require remembering command syntax. Users already familiar with AI assistants can start with one sentence, but keep suggested tasks and structured choices available so prompt-writing skill is never a prerequisite. Saved shortcuts can help all groups; ask what they already use rather than assume wallet adoption. Test accessibility with actual target participants including older users, not an imagined single persona.

### Gaps
- No staffing, budget, deployment readiness or production latency measurements supplied; no evidence-based calendar estimates possible.
