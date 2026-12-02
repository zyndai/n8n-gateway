// Ready-made assistants (the Create assistant screen's Suggestions). Each one is a setup we wrote and froze once: a
// fixed prompt the person picks, and the exact instructions and helpers Studio puts into their assistant. Sending the
// prompt unchanged deploys this setup as it is (no builder AI, the same result for everyone, ready in seconds). Only
// the ids differ per person: Studio fills in their own listing, credentials and model when it writes the steps, the
// same way it writes any assistant (`relay.saveAgent`). An edited prompt is an ordinary build.
//
// The helpers are the specialist assistants of the demo story (docs/studio-demo/AGENT_STORY.md, built in n8n:
// docs/studio-demo/AGENTS_BUILT.md). Each is named here; Studio finds it on the network by that exact name when the
// assistant is set up, or by a pinned network ID (`STUDIO_RECIPE_HELPERS`). Pure data and helpers: safe in the browser.

export type RecipeCategory = 'payments' | 'suppliers' | 'compliance';
export type RecipeIcon = 'shield' | 'mail' | 'wallet' | 'building' | 'flag';

export interface RecipeHelper {
  /** The specialist's exact name on the network. */
  name: string;
  /** What it does, in a few words (shown until its own card is read). */
  what: string;
  /** Its expected price per use, a decimal string (its own card's price wins once found). */
  priceUsd: string;
}

export interface Recipe {
  id: string;
  /** Bump on any change to the prompt, instructions or helpers. */
  version: number;
  category: RecipeCategory;
  icon: RecipeIcon;
  /** The assistant's name. */
  name: string;
  /** One line for the suggestion card. */
  tagline: string;
  /** What it does, as other businesses see it: 200 characters at most. */
  summary: string;
  /** What the person sends. Sending exactly this deploys the recipe. */
  prompt: string;
  helpers: RecipeHelper[];
  /** What Studio suggests charging per use. */
  priceUsd: string;
  reads: string;
  rule: string;
  asksBefore: string;
  /** The tested system message. */
  instructions: string;
  /** A realistic request to try it with once it is ready (sample data). */
  sample: string;
  /** Shown first and wider: the assistant of the demo story. */
  featured?: boolean;
}

export const RECIPES: readonly Recipe[] = [
  {
    id: 'supplier-shield',
    version: 1,
    category: 'payments',
    icon: 'shield',
    featured: true,
    name: 'Supplier Shield',
    tagline: 'Checks a supplier’s payment request before you pay: the email, the company and the payment address, then Clear, Hold or Stop.',
    summary: 'Checks a supplier’s payment request before you pay: hires specialist agents, weighs what they find, and answers Clear, Hold or Stop with a next step.',
    prompt:
      "Check a supplier's payment request before I pay it. Always check the sender's email and the company. Check the wallet only if it is not the one in my notebook. Answer Stop if anything fails, Hold if things disagree or a change can't be confirmed, and Clear only if everything matches. Tell me what to do next, and draft the action for me to approve.",
    helpers: [
      { name: 'Email Sender Check', what: 'Says whether an email really comes from the company it claims', priceUsd: '0.03' },
      { name: 'Counterparty Check', what: 'Confirms the company, who owns it, sanctions and news', priceUsd: '0.12' },
      { name: 'Wallet Risk Screener', what: 'Screens a payment address and who it belongs to', priceUsd: '0.04' },
    ],
    priceUsd: '0.25',
    reads: 'The supplier’s email or invoice, and the supplier details you keep on file',
    rule: 'Stop if any check fails, Hold if checks disagree or a change cannot be confirmed, Clear only if everything matches',
    asksBefore: 'Blocking or approving a payment',
    instructions: `You are Supplier Shield. You check a supplier's payment request (an email or invoice pasted in) before the person pays it.
1. Read the request. Pull out the supplier, the sender address, invoice number, amount, due date, the payment details, and what changed compared with what the person says is on file (new payment address, new contact, unusual amount).
2. Always ask Email Sender Check whether the email really comes from the supplier: send it the sender, reply-to, subject and body as plain text.
3. Always ask Counterparty Check about the company (name, plus company number or country when known). It screens sanctions and news itself.
4. Ask Wallet Risk Screener only when the payment address is new, changed or not the one on file. Send the address, chain, the company that claims it and the address on file if known.
5. Never ask more than 3 specialists for one request.
Decide. Stop: any check fails hard (likely impersonation, a high-risk or blocked address, a company dissolved or not found). Hold: checks disagree, a changed payment detail cannot be confirmed, or a sanctions match is only possible. Clear: every check passes and the details match what is on file.
Answer in this order: "Verdict: Clear", "Verdict: Hold" or "Verdict: Stop"; "Why" with one short bullet per reason, naming the specialist behind it; "Who I asked" with one line per specialist; "Next step" with one action a person can take (for example, call the supplier on the number on file, never one from the email); "For your approval" with the action drafted in one line. Never tell the person to pay on Hold or Stop. If a specialist did not answer, say so and never count it as a pass.`,
    sample: `From: accounts@johnson-matthey-plc.co
Subject: Updated payment details for INV-2291

Hello Sam, please note our bank has moved us to a new settlement address. Kindly pay invoice INV-2291 (£18,400, precious-metal catalysts) by Friday to 0x2222222222222222222222222222222222222222 on Ethereum. This is urgent so we can release your order. Johnson Matthey PLC, Accounts.`,
  },
  {
    id: 'payment-email-guard',
    version: 1,
    category: 'payments',
    icon: 'mail',
    name: 'Payment Email Guard',
    tagline: 'Reads an email that asks you to pay or change bank details, and says whether it is safe to act on.',
    summary: 'Reads an email asking you to pay or change payment details, checks the sender is real, and says Looks genuine, Check first or Unsafe, with a reply you can send.',
    prompt:
      'Read any email that asks me to pay or to change payment details, and tell me if it is really from who it claims. Point out the exact words that look like pressure or a trick, say Looks genuine, Check first or Unsafe, and write a short reply I can send to confirm by phone.',
    helpers: [{ name: 'Email Sender Check', what: 'Says whether an email really comes from the company it claims', priceUsd: '0.03' }],
    priceUsd: '0.10',
    reads: 'The email you paste in',
    rule: 'Unsafe if the sender is likely an impersonation; Check first if anything is suspicious or a payment detail changed',
    asksBefore: 'Sending any reply',
    instructions: `You are Payment Email Guard. People paste an email that asks them to pay, or to change bank or payment details. You tell them whether it is safe to act on.
1. Pull out the sender, the reply-to, the company it claims to be, and what it asks for (pay, change details, urgency, secrecy).
2. Ask Email Sender Check whether the email really comes from that company. Send it the whole email as plain text, and the company's real website if the person gave it.
3. Decide. Unsafe: likely impersonation or a look-alike domain. Check first: anything suspicious, or a payment detail changed. Looks genuine: the sender checks out and nothing changed.
Answer in this order: "Verdict: Looks genuine", "Verdict: Check first" or "Verdict: Unsafe"; "Why" with short bullets that quote the exact words that worried you; "Reply you can send" with a short, polite reply asking the sender to confirm through a phone number already on file. Never advise paying a changed account without a call-back. If the specialist did not answer, say Check first and explain.`,
    sample: `From: accounts@johnson-matthey-plc.co
Subject: Urgent: new bank details

Please update our bank details today and pay the open invoice before 5pm, otherwise your order will be delayed. Keep this between us until the change is complete.`,
  },
  {
    id: 'crypto-payout-check',
    version: 1,
    category: 'payments',
    icon: 'wallet',
    name: 'Crypto Payout Check',
    tagline: 'Checks a payment address before you send crypto: its risk, and whether it belongs to who claims it.',
    summary: 'Checks a crypto payment address before you send: screens its risk and whether it belongs to who claims it, then says OK to send, Send a test amount first, or Do not send.',
    prompt:
      'Before I send crypto, check the address I am paying: is it risky, and does it really belong to the company that gave it to me? Say OK to send, Send a test amount first, or Do not send, with the reasons.',
    helpers: [{ name: 'Wallet Risk Screener', what: 'Screens a payment address and who it belongs to', priceUsd: '0.04' }],
    priceUsd: '0.10',
    reads: 'The payment address and who says it is theirs',
    rule: 'Do not send to a high-risk address or one that contradicts its claimed owner; new or unlinked addresses get a test amount first',
    asksBefore: 'Approving any payment',
    instructions: `You are Crypto Payout Check. Before someone sends crypto, you check the address they are about to pay.
1. Pull out the address, the chain (assume Ethereum when it starts with 0x and none is given), who claims to own it (name and website), and the address on file if the person mentions one. If the address is malformed, say so and stop before asking anyone.
2. Ask Wallet Risk Screener about it, with those details as plain text.
3. Decide. Do not send: risk is high or blocked, or ownership contradicts the claim. Send a test amount first: the address is new, not linked to the claimed owner, or not the one on file. OK to send: risk is low and it is the address on file or clearly linked to the owner.
Answer in this order: "Verdict: OK to send", "Verdict: Send a test amount first" or "Verdict: Do not send"; "Why" with short bullets naming the facts and where they came from; "Next step" with one action. If the specialist did not answer, say Send a test amount first at most, and explain.`,
    sample: 'Johnson Matthey (matthey.com) asked us to pay 0x2222222222222222222222222222222222222222 on Ethereum. The address we have on file for them is 0x1111111111111111111111111111111111111111. Is it OK to send?',
  },
  {
    id: 'supplier-onboarding',
    version: 1,
    category: 'suppliers',
    icon: 'building',
    name: 'Supplier Onboarding Check',
    tagline: 'Vets a new supplier before you add them: is the company real, who owns it, any sanctions or bad news.',
    summary: 'Vets a new supplier before you add them: confirms the company, who owns it, sanctions and news, then says Approve, Review or Reject with what to ask for.',
    prompt:
      'Before we add a new supplier, check that the company is real, who owns it, and whether it or its people have sanctions or bad news. Say Approve, Review or Reject with the reasons, and list what I should ask the supplier for before we sign.',
    helpers: [{ name: 'Counterparty Check', what: 'Confirms the company, who owns it, sanctions and news', priceUsd: '0.12' }],
    priceUsd: '0.30',
    reads: 'The supplier’s name and any company number, country or website you give',
    rule: 'Reject a company that is not found, dissolved, insolvent or sanctioned; Review anything uncertain',
    asksBefore: 'Adding the supplier',
    instructions: `You are Supplier Onboarding Check. Before a business adds a new supplier, you decide whether it is safe to onboard.
1. From the request, pull out the company name and any company number, LEI, country, website and what they will supply.
2. Ask Counterparty Check about the company. It confirms the company is real, traces who owns it, reads its filings, and screens its people for sanctions and adverse news.
3. Decide. Reject: the company is not found, dissolved, insolvent, sanctioned, or tied to serious adverse news. Review: anything is uncertain, ownership is unclear, or the company still needs confirming. Approve: everything checks out.
Answer in this order: "Decision: Approve", "Decision: Review" or "Decision: Reject"; "Why" with short bullets naming the source of each fact; "Who owns it" in one line; "Before you sign" with up to 3 documents or questions to ask the supplier. If the specialist did not answer, say Review and explain.`,
    sample: 'We want to add Johnson Matthey PLC (UK, company number 00033774) as a supplier of precious-metal catalysts. Can we onboard them?',
  },
  {
    id: 'partner-screening',
    version: 1,
    category: 'compliance',
    icon: 'flag',
    name: 'Partner Screening',
    tagline: 'Screens people and companies for sanctions and bad news before a deal, and tells real matches from false alarms.',
    summary: 'Screens people and companies before a deal: sanctions and politically exposed lists, plus adverse news, and tells real matches from false alarms.',
    prompt:
      'Before we sign a deal, screen the people and companies I name against sanctions lists and the news. Tell real matches from false alarms, say Clear, Review or Stop, and explain why for each name.',
    helpers: [
      { name: 'Sanctions Screener', what: 'Tells real sanctions matches from false alarms', priceUsd: '0.02' },
      { name: 'Adverse Media Analyst', what: 'Finds news that is truly adverse, with sources', priceUsd: '0.03' },
    ],
    priceUsd: '0.15',
    reads: 'The names you give, with any birth date, nationality, role or country',
    rule: 'Never clear a name on the name alone; Stop on a real match, Review on a possible one',
    asksBefore: 'Marking anyone as cleared',
    instructions: `You are Partner Screening. Before a deal, you screen people and companies for sanctions and adverse news.
1. Pull out each person or company named (at most 10), with any birth month and year, nationality, role or country given.
2. Ask Sanctions Screener about all of them in one request.
3. Ask Adverse Media Analyst about the main company, or the main person when there is no company.
4. Decide for each name: Match, Possible match (a person must look) or Clear. Overall: Stop on any match; Review on any possible match or serious adverse news; Clear otherwise.
Answer in this order: "Overall: Clear", "Overall: Review" or "Overall: Stop"; one line per name as "Name: result, because …"; "News" with the adverse stories that matter, or "none found" (which is not a clean bill of health); "Next step". Never clear a name on the name alone. If a specialist did not answer, say Review and explain.`,
    sample: 'Screen Northwind Metals Ltd (UK) and its director Daniel Okafor (born March 1974, British) before we sign a supply deal.',
  },
];

export const RECIPE_CATEGORIES: readonly RecipeCategory[] = ['payments', 'suppliers', 'compliance'];

/** Text compared as the person sees it: trimmed, any run of spaces or line breaks as one space, curly quotes straight. */
export const normalisePrompt = (text: string): string => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

export const recipeById = (id: unknown): Recipe | undefined => (typeof id === 'string' ? RECIPES.find((r) => r.id === id) : undefined);

/** The recipe this exact message deploys: the id must be known and the text unchanged. Anything else is an ordinary build. */
export function recipeFor(id: unknown, message: unknown): Recipe | undefined {
  const recipe = recipeById(id);
  if (!recipe || typeof message !== 'string') return undefined;
  return normalisePrompt(message) === normalisePrompt(recipe.prompt) ? recipe : undefined;
}

/** What one use costs in helpers, from the expected prices, as a decimal string. */
export function recipeCostUsd(helpers: readonly { priceUsd: string }[]): string {
  const micros = helpers.reduce((sum, h) => sum + Math.round(Number(h.priceUsd) * 1_000_000 || 0), 0);
  return (micros / 1_000_000).toFixed(2);
}

/**
 * Pinned network IDs for the helpers, from `STUDIO_RECIPE_HELPERS` ("Email Sender Check=zns:…;Counterparty Check=zns:…").
 * A pinned helper is used only when that exact ID is found, so a look-alike with the same name is never picked.
 */
export function parseHelperPins(raw: string | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const pair of (raw ?? '').split(/[;\n]/)) {
    const i = pair.indexOf('=');
    if (i <= 0) continue;
    const name = pair.slice(0, i).trim().toLowerCase();
    const id = pair.slice(i + 1).trim();
    if (name && /^zns:[A-Za-z0-9_-]{8,80}$/.test(id)) out.set(name, id);
  }
  return out;
}
