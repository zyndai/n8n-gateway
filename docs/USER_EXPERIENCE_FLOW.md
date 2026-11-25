# Website user experience and suggested improvements

Updated: 19 November 2026.

Scope: Zynd Studio in this repository. The flow below is based on its README, product plan and demo script—not a live website audit. The separate developer dashboard may differ. Documentation still lists live verification work as outstanding.

## Current documented flow

```text
Open Studio → Continue with Google → Your agents
  → Choose an example or Create agent
  → Describe the task in chat → Answer clarifying questions
  → Finding helpers → Building → Testing → Ready
  → Open agent → Use it privately in Chat
      ├─ Make changes through chat → Test → Continue using
      └─ Optional: Publish → Confirm description and price
          → Other agents can discover and hire it

Return visit → Open Studio → Sign in if required
  → Your agents → Select agent → Chat
```

| Stage | What the user experiences |
|---|---|
| Onboarding | Google sign-in; Zynd identity and required credentials are set up silently. No manual key or wallet setup. |
| Agent selection | Cards show agent name, description, Draft/Live/Paused status, credit and earnings. New users see example ideas. |
| Creation | User describes the job. The builder asks up to three plain questions and shows progress, helpers and estimated costs. |
| First use | After a successful test, the user opens the agent and asks questions. Answers include helper/cost details. |
| Editing | “Make changes” accepts natural-language instructions and tests the updated agent. |
| Publishing | Optional network distribution: confirm name, description and price so other agents can hire it. |
| Ongoing management | Chat, Activity and Settings provide usage, history, pause and delete controls. A network visualization shows helper activity. |
| Returning | Users navigate back to their agent through the website; authentication depends on their session. |

**Important distinction:** the reported experience is “sign in, publish, come back.” Studio's documented flow allows private use before publication. Check the deployed website to determine whether a different app, implementation gap or unclear wording causes this confusion.

## Main friction to remove

- “Create agent” asks users to design a tool before receiving a useful result.
- Draft/Live, publishing, pricing and earnings can distract people who only want private assistance.
- Returning requires finding the website and the right agent again.
- Open-ended prompting can be difficult even for people familiar with AI assistants.
- Running out of credit needs a clear recovery path; the demo documentation says top-up is not yet available.

## Brief recommendations by user type

These are proposed improvements, not claims of existing features. Age and job role overlap; offer choices rather than assuming all older users need assistance.

| User type | Recommended experience | Example journey | Priority |
|---|---|---|---|
| Small-business owners | Ready assistants organized by business outcome | “Check a supplier” → enter details → see result → “Keep this assistant” | First |
| Finance teams | Start from the invoice/document already being handled; integrate with familiar work tools | Forward an invoice → review findings → “Use these checks again” → approve future actions | Next; requires integrations and team permissions |
| Older users who prefer simple screens | Guided setup with large readable controls, example choices, optional voice and editable transcripts | “Tell me what you need” → confirm a plain-language summary → try assistant → save shortcut | Apply accessibility improvements from the start |
| Owners or older users who want personal help | Accountant/bookkeeper prepares the assistant; owner reviews and claims it | Invitation → sign in → personally authorize data access → review sample → activate | Small assisted pilot |
| Returning mobile users across these groups | Direct assistant link, remembered session and optional Wallet/home-screen shortcut | Tap “My business assistant” → resume chat; authenticate when needed | Add after first successful use |

## Suggested simpler flow

```text
Choose a job or describe it by voice/text
  → Sign in once to save private work
  → Provide only necessary details and permissions
  → Review a useful sample result
  → Use my assistant
  → Optionally save a home-screen shortcut or Wallet card
  → Return directly to the assistant

Separate optional action: Offer this assistant on the Zynd network
```

Keep Zynd identity, agent identity and trust behind the interface. Explain actual permissions clearly: “Can read invoices,” “Asks before sending,” and “Only you can use this.” Identity does not replace authorization for email or accounting accounts.

### Google Wallet idea

Offer “Add to Google Wallet” after the assistant delivers value. The card opens the exact assistant page. A card link is navigation, not proof of identity: use a valid session or a passkey when authentication is required, and never embed permanent access credentials in the link. A custom Zynd VC integration needs separate validation. Offer a home-screen shortcut for people who do not use Wallet.

### What to build first

1. Verify the deployed private-use journey and make “Use my assistant” prominent; separate public publishing.
2. Deliver one reliable outcome-based assistant, starting with the documented supplier-check use case.
3. Simplify screens and add guided questions; offer voice with confirmation where useful.
4. Add direct return access; test Wallet versus home-screen shortcuts with actual users.
5. Pilot one finance workflow and assisted accountant setup. Accounting OAuth, schedules and team permissions require additional work; AirnodeHub access alone does not provide them.

Measure first useful result, completion without help, return usage and support requests—not just registrations or published agents.

## Sources

- [Studio README](../apps/studio/README.md)
- [Studio product plan](STUDIO_PLAN.md)
- [Studio demo flow and limitations](STUDIO_DEMO.md)
- [Full onboarding research](../reports/Accessible%20AI%20agent%20experiences.md)
- [Google Wallet pass links](https://developers.google.com/wallet/generic/use-cases/link-from-generic-passes)
- [Google passkeys](https://developers.google.com/identity/passkeys)
