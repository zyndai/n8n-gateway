# Wallet identity and direct agent access

## Can the Google Wallet idea work as proposed?

### Takeaway
Yes as an optional saved agent card that opens a direct chat; no evidence supports treating an ordinary Google Wallet pass click as authenticated presentation of a Zynd credential. Keep the product promise as “open your assistant without typing a password,” with an existing session or passkey doing authentication.

### Cited Findings
- Google Wallet Generic Pass supports website/app links through `appLinkData` and links modules. An agent-specific URL and a “Talk to my assistant” label are technically compatible with this feature. This is navigation functionality, not a documented relying-party credential verification response. [Google Wallet pass links](https://developers.google.com/wallet/generic/use-cases/link-from-generic-passes)
- An Add to Google Wallet link contains a signed JWT; saving requires a logged-in Google identity. The issuer needs a class/object and publishing access for production passes. The JWT in this flow issues a pass; the documentation does not make it a customer session for an external website. [Issue passes](https://developers.google.com/wallet/generic/web)
- Real digital credential presentation is a separate API: a relying party requests attributes, the user selects a credential and consents, and biometric/PIN/pattern verification occurs before sharing. Apps cannot silently query Wallet. [Verify with Google Wallet](https://developers.google.com/wallet/identity/verify)
- Google’s digital credential issuer onboarding requires submitting the use case, credential attributes, format, country and volume; Google assesses suitability before onboarding and technical integration. Arbitrary custom Zynd credential support must not be assumed. [Issuer onboarding](https://developers.google.com/wallet/identity/provisioning/overview/get-started)
- Generic passes support custom labelled fields, but Google directs sensitive information to Generic Private passes with pre-approval for specific use cases. [Generic Pass overview](https://developers.google.com/wallet/generic)

### Inferences
- MVP: “Your business assistant” card with a non-secret agent locator, business name and Open button. Tap opens the correct agent directly. If browser session is valid, show conversation; otherwise request passkey unlock. Do not put an API key, long-lived bearer token, or Zynd private key in the card URL.
- A generic pass can display a reference to a Zynd identity; that does not make it a holder-bound verifiable presentation. Distinguish visual badge, navigational card, user authentication, and delegated agent authority in product architecture.
- Wallet is strongest as retention/discovery after the first successful job. Requiring an additional wallet enrollment before showing value risks increasing onboarding steps.
- A wallet card is not intrinsically more accessible than a home-screen shortcut. Its advantage should be tested with existing Wallet users; no source here establishes conversion lift.

### Gaps
- Whether Google would approve a Zynd-specific digital credential issuer/use case is unknown. No verified evidence establishes that existing Zynd VCs can be placed into Google Wallet as genuine presentable credentials without format/trust integration.
- Wallet-to-browser cookie continuity and destination browser behavior need real-device testing. “No login forever” cannot be promised.

## What is the lowest-friction practical creation and repeat-use journey?

### Takeaway
Recommend a mobile web assistant with optional home-screen installation and passkeys as the foundation; Wallet can be a second entry point into the same experience. Creation should be an outcome-based interview with immediate private use, not a separate public publishing workflow.

### Cited Findings
- Passkeys let users authenticate using device biometrics/PIN rather than typing passwords. They are bound to a website/app, and only the public key is held by the relying party. Google Password Manager can synchronize passkeys; cross-device use can require the nearby phone’s approval. [Google passkeys](https://developers.google.com/identity/passkeys)
- Google recommends establishing a recovery method when creating accounts with passkeys and prompting creation in relevant account journeys. Sensitive actions may require reauthorization. [Passkey user journeys](https://developers.google.com/identity/passkeys/ux/user-journeys)
- Installed PWAs receive a launcher/home-screen icon and an independent window; installation differs by browser/platform. On iOS, the guide describes manual Share → Add to Home Screen. Avoid promising a universal single-click install. Some details on this page appear old (e.g. macOS Safari capabilities), so use it only for the basic installation principles and verify the target-device matrix separately. [PWA installation](https://web.dev/learn/pwa/installation)

### Inferences
- Product concept: **“Your assistant, one tap away.”** Audience: mobile owners who prefer a dedicated place for private work. Entry from QR, invitation, website link, or a partner.
- First run proposal: (1) choose “Collect overdue invoices,” “Check cash flow,” or “Answer customer questions”; (2) identify account using Google/Microsoft or verified email, then associate that account with its Zynd identity; (3) answer at most three task-specific questions, preferably with chips, speech or an uploaded example; (4) connect only the one required data source and explain its permission; (5) show a sample result; (6) tap “Use this assistant” to activate privately. Offer “Save to phone” and “Add to Wallet” only after success.
- Creation UI example: “Which customers should I remind?” → “Only invoices overdue by 7 days.” → “Should I send automatically?” → default “Prepare drafts for my approval.” Result is an agent with scoped tools, a schedule and a review rule. Backend can compile a constrained template; users never see workflow graphs, API names, DIDs or deployment controls.
- Daily journey: tap icon/card → conversation plus three obvious actions (“Today’s tasks,” “Ask a question,” “Approve drafts”). Existing session goes straight in; expired session uses device unlock. Display completed work and pending decisions, not just an empty chat box.
- MVP scope: one private agent, three proven job templates, one integration per template, remembered session, passkey option, recovery, direct deep link, pause/revoke, and optional generic Wallet card. Defer real Wallet credential provisioning unless portability/third-party presentation is a demonstrated requirement.
- Relative effort: mobile web/passkeys medium; generic card incremental low-to-medium; true interoperable credential issuance/verification higher and subject to acceptance. These are planning judgments, not measured estimates.
- Experiment: compare plain remembered-session web link, home-screen shortcut, and Wallet card with matched users after first successful task. Measure unaided second-day return, median time from intent to useful response, authentication failure rate, completion of first real job, and account recovery success. Treat targets as hypotheses, not industry benchmarks.

### Gaps
- No quantitative evidence collected proves wallet, PWA or passkey adoption/conversion for this specific nontechnical audience. Must test representative owners and finance staff, including low literacy, shared devices and local languages.
- Zynd account custody/recovery and automatic identity provisioning capabilities must be checked against the product implementation; the proposed mapping is architecture guidance, not a claim about what currently exists.
- Repository reviewer reports existing Google sign-in already supports silent Zynd identity and private drafts can run before public publishing; writer should cite that review for exact files. The product opportunity is surfacing that simpler existing path. Airnode here is AirnodeHub signed paid data operations, not a verified universal finance SaaS OAuth connector. Invoice/cash-flow examples require additional suitable connectors and explicit user consent; a DID does not provide it.

## How should access remain simple without confusing identity and authority?

### Takeaway
Separate human account authentication, Zynd identities, tool authorization and agent permissions. The wallet/passkey opens the door; the backend still decides which agent may perform which action for which business.

### Cited Findings
- URLs containing session identifiers can leak through logs, history, links and referrers. OWASP recommends cookie-based controls and server-side expiration; session revocation and reauthentication must be real server controls. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Passkey UX guidance calls for account recovery and describes reauthorization for sensitive actions such as sending money. [Google user journeys](https://developers.google.com/identity/passkeys/ux/user-journeys)
- Wallet digital credential presentation itself involves authentication before transmission; it is not a silent universal identity bridge. [Digital credential overview](https://developers.google.com/wallet/identity/provisioning/overview)

### Inferences
- Recommended trust chain: authenticated human account → business membership/role → Zynd user identity → explicit delegation to a separately identified agent → scoped Airnode/tool credentials → logged execution. A verified identity alone does not authorize sending money, reading another tenant’s data or contacting customers.
- Remember private sessions on personal devices, but provide visible “Lock assistant” and “Sign out all devices.” On shared devices, use a short session and hide financial data until unlocked. Never create a passkey on an untrusted shared device by default.
- Account recovery should restore the same account/Zynd mapping rather than minting an unrelated duplicate identity. Let users remove lost-device credentials and revoke sessions; delegated agent grants and OAuth connections need their own revoke/pause controls.
- For onboarding links, prefer a short-lived one-time exchange tied to a verified recipient and destination rather than a permanent bearer URL. A shared invitation should grant a new scoped member role, not duplicate the owner’s session.
- For finance, allow low-risk read-only summaries smoothly; show a plain-language confirmation and step-up authentication for consequential actions. This should be proportional, not a login challenge on every chat message.

### Gaps
- Appropriate session durations, action thresholds, recovery assurance and delegated key custody depend on tenant risk and backend design. The sources do not specify universal values for this product.
