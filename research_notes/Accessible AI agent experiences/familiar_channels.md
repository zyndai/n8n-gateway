# Familiar channels for accessible agents

Research checked 19 November 2026. This is product research, not customer-validation evidence. Journeys, priorities, targets, and recommended controls below are proposals/inferences. No implementation or production availability was verified in the repository by this researcher.

## Can messaging make creation and repeat use effortless?

### Takeaway
Conversational creation can remove the builder entirely: explain a job, answer a few questions, review a concrete example, and activate. WhatsApp is appealing but is **not a generally available distribution channel for a general-purpose AI platform**, particularly if India is the launch market. Build the conversation on your own mobile web surface first; add WhatsApp only for a permitted use case and geography.

### Cited Findings
- Meta's current AI-provider documentation, updated October 15 2026, says general-purpose assistants are permitted only where Meta is legally required to allow them. Its listed permitted markets cover EEA countries, Brazil and Türkiye, not India. Service responses remain constrained to the 24-hour user-initiated window. The page distinguishes special AI-provider rules from other businesses and indicates service-message pricing changed October 1 2026. Do not assume all service replies are universally free. [Current Meta AI-provider rules](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers/)
- The current Business Messaging Policy is dated September 23 2026. It requires opt-in for subsequent contact, approved templates outside the 24-hour window, and a clear escalation path when automation is used. [WhatsApp policy](https://whatsappbusiness.com/policy/)
- WhatsApp Flows supports structured native experiences such as signups and appointments without leaving chat, with templates and developer tools. This validates the interaction building blocks, not approval for an agent-platform business model. [WhatsApp Flows](https://whatsappbusiness.com/products/whatsapp-flows/)
- Meta's own Business AI in India lets eligible businesses configure customer-service responses from existing business information; owners can take over or disable it. This is a useful competitor benchmark for low-effort configuration, and evidence that business customer support is distinct from distributing a general assistant. Its announcement describes upcoming payments, which must not be reported as confirmed current availability based on that announcement. [Meta India announcement](https://about.fb.com/news/2026/05/introducing-business-ai-on-whatsapp-for-small-businesses-in-india/amp/)

### Inferences
- Product model: **Describe the job in a conversation.** Example: user speaks “Every Friday, tell me which customers have overdue invoices.” Ask only what cannot be inferred: which business, which source, schedule and whether to draft reminders. Show an example summary and the exact rule: “Every Friday at 9, read invoices in X, summarize overdue amounts, draft reminders; ask before sending.” One button activates a private assistant. Continue using the same conversation to ask questions or say “Change it to Monday.”
- Prefer bounded task templates underneath conversational creation. A blank chat prompt such as “What agent do you want to build?” is still a design burden. Offer three obvious jobs and let natural language customize them. Voice notes should produce a readable confirmation of names, amounts, dates and recipients before activation.
- Zynd identity should be provisioned/mapped in the background after a normal verified sign-in; bind the channel-specific identifier to the same person and business, not create a new identity for each channel. Airnode powers approved connectors behind user-facing verbs such as “Read invoices” and “Draft follow-ups.” Neither API catalog nor credentials belong in the initial conversation.
- A WhatsApp flow could be strong for a merchant's specifically scoped customer-service assistant after provider classification is established. Merely renaming a general agent platform “business assistant” does not demonstrate eligibility. Do not make WhatsApp the only route or commit engineering before this dependency is resolved.
- Pilot one job with two inputs and one preview. Measure unassisted completion, clarification turns, correction rate, first useful output, week-two reuse and channel cost per successful job. These are proposed measures, not published benchmarks.

### Gaps
- Exact eligibility of this platform depends on its actual functionality and provider classification; not established by public docs. Target country is unspecified. India is discussed conditionally, not assumed from the user’s timezone.
- The old March 2026 Business Solution Terms search result names EEA/Brazil, but direct navigation redirects to the new September terms behind Facebook login. It is stale and should not be used as the current exhaustive exception list. The current official developer page above was accessible and adds Türkiye.
- Actual voice accuracy for target languages, accents and noisy shops requires testing; there is no basis to promise universal language reliability.

## Can email and workplace tools eliminate the new-product habit?

### Takeaway
For finance teams, an assistant that starts from a forwarded invoice or the message already open in Gmail/Outlook can be more natural than a new destination. The distinctly useful creation model is **show one example and turn it into a recurring job**; Teams/Slack then become repeat-use and approval surfaces for an organizational version.

### Cited Findings
- SendGrid Inbound Parse can receive email bodies and attachments and post parsed data to an application webhook. Setup concerns the provider's receiving domain/MX, not necessarily each customer's domain. This supports a platform-owned unique assistant email address. [Inbound Email Parse](https://www.twilio.com/docs/sendgrid/for-developers/parsing-email/inbound-email)
- Inbound Parse offers cryptographic signatures and OAuth for webhook authentication. This verifies the transport from SendGrid; it should not be confused with proving that a human sender can authorize a business payment. [Webhook security](https://static0.twilio.com/docs/sendgrid/for-developers/parsing-email/securing-your-parse-webhooks)
- Google Workspace add-ons require user authorization, can request access limited to the current message or current file, and should use the least permissive scopes. Broad mailbox access and some sensitive/restricted scopes add verification requirements. [Workspace scopes](https://developers.google.com/workspace/add-ons/concepts/workspace-scopes)
- Outlook Actionable Messages support in-email interactions, require provider registration for sending to others, and now use Microsoft Entra token authentication; the legacy EAT transition completed June 8 2026. Recipients must be individuals with supported Outlook.com or Exchange Online mailboxes, and administrators can disable the feature. [Outlook actionable messages](https://learn.microsoft.com/en-us/outlook/actionable-messages/get-started)
- Teams resource-specific consent allows installation permissions scoped to a team, chat, meeting or personal context. User consent remains subject to administrator and resource-owner policies. [Teams RSC](https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/rsc/resource-specific-consent)
- Slack provides thread-based agent sessions with processing status, titles, stopping, pinning and archival. The agent needs scopes including assistant:write and chat:write. [Slack agent sessions](https://docs.slack.dev/ai/agent-sessions/)
- Slack’s August 20 2026 change announcement recommends Agent messaging experience and says the older assistant_view will be deprecated in February 2027; avoid specifying the old UI as the future architecture. [Slack change notice](https://docs.slack.dev/changelog/2026/08/20/agent-updates/)

### Inferences
- Product model: **Forward it once, teach by example.** User forwards an invoice to a platform-owned address, verifies email ownership in a minimal activation page and sees extracted vendor, amount and due date. Reply asks “Do this for future invoices?” Selecting it creates a private invoice assistant. A suggested unique assistant address becomes the reusable entry point. No builder or publish step is necessary.
- Onboarding should initially process only the forwarded document. Request mailbox/accounting access just when a user asks for automation over future messages, with a concise explanation of why the extra access is needed. The initial experience can avoid broad OAuth mailbox scopes.
- Repeat-use example: forward invoices; receive a daily exception digest, ask “Why is this flagged?” in the same thread; approve drafts from an authenticated action card or a passkey-backed review page. Keep a plain-email/link fallback because in-email actions are not universal.
- Attachment text and email senders must not directly dictate tool execution: a forwarded invoice is data, not a grant to send funds or change bank details. Authentication of the email transport is distinct from authorization of an action. Financial approvals should identify the exact amount, beneficiary and operation in an authenticated UI. The source app remains the final ledger/system of record.
- Workplace embedded variant: organization installs one app, employees choose “Invoice follow-up” or “Weekly cash summary” within a Teams/Slack DM, select an already authorized source, review output, activate. Reuse consists of mentions, pinned sessions and concise result cards. The employer's approval/install burden is real even when employees see no additional login.
- Prioritize email for document-heavy independent finance users; prioritize Teams for Microsoft-centric finance teams, Slack for teams already living there. Do not implement all channels upfront. A single identity/permissions/runtime layer should power each adapter.
- Measure forwarded-item-to-correct-result rate, wrong-recipient/duplicate-action incidents, user correction effort, recurring-job adoption, and repeat usage without visiting the main site. For Teams/Slack separately measure administrator installation delays so they are not hidden by employee activation metrics.

### Gaps
- No evidence identifies this user's actual customers' dominant email/workplace tools. Channel priority must be validated through observation of real work.
- This platform's support for inbound email, connector OAuth, tenant mapping, scheduling and signed approval cards remains unverified by this researcher.

## Is phone or voice a genuinely different fifth model?

### Takeaway
Voice is useful for people who struggle with typing, but phone-only creation makes connector authorization, reviewing numbers and seeing results difficult. Treat voice as an accessible input layer for the conversational model unless the target segment strongly prefers calls; a human-assisted setup model may be more distinct than counting voice as another channel.

### Cited Findings
- Twilio Gather can collect speech and keypad input during a phone call. This establishes basic telephony interaction feasibility, not that all business setup can happen by voice. [Twilio Gather](https://www.twilio.com/docs/voice/twiml/gather)
- Conversation Relay offers voice/transcription configuration with language and provider selection; coverage depends on configuration. [Twilio voice configuration](https://www.twilio.com/docs/voice/conversationrelay/voice-configuration)

### Inferences
- Optional phone journey: user calls, says the desired job, assistant repeats the task, sends a short link to connect the required account and confirm the rule, then provides future answers by phone plus a written digest. This retains a screen handoff, so it should not be sold as zero-screen setup.
- Caller ID/voice recognition alone should not be treated as authority to execute financial actions. The user needs account binding and a suitable authentication path for sensitive tasks.
- Stronger product differentiation for the final five: own one-tap mobile/wallet access; conversational task creation; email/document example-driven creation; embedded workplace/accounting creation; assisted or partner-provisioned setup. Depending on the other research, combine overlapping channels and retain five genuinely distinct adoption models rather than five logos.
- Voice quality should be assessed using task success, corrected names/numbers, noisy-environment failure and cost per completed job. Human help should be available when the interaction repeatedly fails.

### Gaps
- No reliable evidence establishes that this audience prefers phone calls over voice notes or a simple web button. Do not rank phone-only onboarding highly without discovery interviews and usability tests.
