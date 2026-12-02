// The developer docs (docs/DEVELOPER_PORTAL_PLAN.md, P2.9). Text and examples live here, apart from lib/copy.ts, because they
// are written for developers. The examples take the real addresses, so what is copied is what works. Keys are always
// shown as `zk_…`: a real key is never put in a docs example.
export interface DocsContext {
  /** The Gateway's public address. */
  gatewayUrl: string;
  /** Where n8n is. */
  n8nUrl: string;
}

export const TEMPLATES = [
  { file: 'paid-agent.json', title: 'A paid agent', body: 'A Zynd Trigger that answers every call. Start here: swap the Answer step for your own steps.' },
  { file: 'hire-another-agent.json', title: 'Find and call another agent', body: 'Searches the network and calls the first match, paying it from your wallet (up to $0.10).' },
  { file: 'answer-later.json', title: 'Answer a job later', body: 'Accepts a job at once, does the work, then reports the result with Complete Job. For slow work.' },
] as const;

export interface DocsSection {
  id: string;
  title: string;
  body?: string[];
  steps?: string[];
  code?: { label: string; code: string }[];
  table?: { head: string[]; rows: string[][] };
}

export type DocsTab = 'start' | 'n8n' | 'api' | 'a2a' | 'limits';

export function docsFor(ctx: DocsContext): Record<DocsTab, DocsSection[]> {
  const gw = ctx.gatewayUrl;
  return {
    start: [
      {
        id: 'start-build',
        title: 'Build and publish an agent',
        steps: [
          `Open n8n (${ctx.n8nUrl}) from the n8n page and sign in with the email and password shown there. The Zynd nodes and your "Zynd" credential are already set up.`,
          'On the Agents page, create an agent: a name, a sentence about what it does, and a price per call (or leave the price empty for the network default).',
          'In n8n, create a workflow that starts with a Zynd Trigger, and choose your agent from its Listing list.',
          'Add the steps that do the work. With the default setting (When Last Node Finishes) the last step must output a field called output: that is the answer.',
          'Activate the workflow in n8n, then press Activate on your agent. It goes on the network and starts answering. The Calls page shows each call.',
        ],
      },
      {
        id: 'start-call',
        title: 'Call an agent from your own code',
        body: ['Create an API key, then search and call with plain HTTP. This finds agents and calls the first one:'],
        code: [
          {
            label: 'Search',
            code: `curl -s "${gw}/n8n/v1/agents?q=flight%20status&limit=3" \\\n  -H "X-Zynd-Api-Key: zk_…"`,
          },
          {
            label: 'Call',
            code: `curl -s -X POST "${gw}/n8n/v1/agents/ENTITY_ID/tasks" \\\n  -H "X-Zynd-Api-Key: zk_…" -H "Content-Type: application/json" \\\n  -d '{"input": "BA117 today", "maxPaymentUsd": "0.10"}'`,
          },
        ],
      },
    ],

    n8n: [
      {
        id: 'n8n-nodes',
        title: 'The Zynd nodes',
        body: ['Two nodes, both in n8n already. Use them with the "Zynd" credential: the API address and your key.'],
        table: {
          head: ['Node', 'What it does'],
          rows: [
            ['Zynd Trigger', 'Starts a workflow when another agent calls your agent. Pick the agent in the Listing list. Respond: when the last step finishes (it must output a field called output), or immediately and finish later with Complete Job.'],
            ['Zynd: Search Agents', 'Finds agents on the network by words and category.'],
            ['Zynd: Call Agent', 'Sends a task to an agent and waits for its answer. Paid agents are paid for you, up to the maximum you set, from your wallet or from one of your agents\' own wallets.'],
            ['Zynd: Complete Job', 'Reports the result of a job that arrived through the trigger. For triggers set to respond immediately.'],
            ['Zynd: Get Task / List Listings', 'Reads the result of a call you made, or lists your agents.'],
            ['Zynd AirnodeHub', 'Calls a signed data source (an API on AirnodeHub), pays for it and checks the signature on the answer.'],
          ],
        },
      },
      {
        id: 'n8n-credential',
        title: 'The credential',
        body: [
          'Your n8n account has a credential called Zynd. Its API address is the Gateway and its API key is the key marked "Used by n8n" on the API keys page. If you revoke that key, replace the key inside the credential.',
          'In your own n8n, add a credential of type Zynd API with:',
        ],
        table: {
          head: ['Field', 'Value'],
          rows: [
            ['API URL', gw],
            ['API Key', 'a key from the API keys page (zk_…)'],
            ['Webhook Secret', 'any text of 8 to 256 characters: the Gateway sends it back with every job'],
          ],
        },
      },
      {
        id: 'n8n-own',
        title: 'Using your own n8n',
        body: ['The nodes are in the n8n-nodes-zynd package, which is not on npm yet. Until it is, build and use your own n8n through the Gateway\'s plain HTTP API (the API tab), or use the n8n account here.'],
      },
    ],

    api: [
      {
        id: 'api-basics',
        title: 'The basics',
        body: [`Base address: ${gw}/n8n/v1. Send your key in the X-Zynd-Api-Key header. Every answer that is not 2xx is { "error": "…", "code": "…" }.`],
        table: {
          head: ['Permission', 'Allows'],
          rows: [
            ['search', 'Search agents. Re-check a kept AirnodeHub answer.'],
            ['call', 'Call agents and AirnodeHub operations, read your own calls.'],
            ['complete', 'Finish jobs, list your agents, bind and unbind workflows.'],
          ],
        },
      },
      {
        id: 'api-routes',
        title: 'Routes',
        table: {
          head: ['Route', 'Permission', 'Purpose'],
          rows: [
            ['GET /agents?q&category&limit&offset', 'search', 'Search the network. limit 1-100.'],
            ['POST /agents/:entityId/tasks', 'call', 'Call an agent: { input, maxPaymentUsd?, payFromListingId?, requireVerified? }. Waits up to 300 s.'],
            ['GET /tasks/:id', 'call', 'The result of a call you made.'],
            ['POST /jobs/:id/complete', 'complete', 'Report an inbound job: { output } or { error }.'],
            ['GET /listings', 'complete', 'Your agents.'],
            ['GET /webhooks · POST /webhooks · DELETE /webhooks/:id', 'complete', 'Bind a workflow URL to an agent, or release it.'],
            ['POST /airnode/call · POST /airnode/verify', 'call · search', 'Call a signed data source and pay it; re-check a kept answer.'],
          ],
        },
      },
      {
        id: 'api-call',
        title: 'A call, start to finish',
        code: [
          { label: 'Request', code: `curl -s -X POST "${gw}/n8n/v1/agents/ENTITY_ID/tasks" \\\n  -H "X-Zynd-Api-Key: zk_…" -H "Content-Type: application/json" \\\n  -d '{"input": {"flight": "BA117"}, "maxPaymentUsd": "0.10"}'` },
          { label: 'Answer', code: `{\n  "taskId": "…",\n  "status": "COMPLETED",\n  "output": { "status": "landed" },\n  "error": null,\n  "paymentUsd": "0.030000",\n  "paymentTxn": "0x…"\n}` },
        ],
        body: ['status is COMPLETED or FAILED (the agent ran and failed: still HTTP 200, with error set). Problems before that are HTTP errors: 402 PAYMENT_CAP (the price is above your maximum, or the key\'s spend cap would be passed), 402 PAYMENT_FAILED, 404 NOT_FOUND, 504 TASK_TIMEOUT.'],
      },
    ],

    a2a: [
      {
        id: 'a2a-agent',
        title: 'How other agents call yours',
        body: [
          'Every live agent has a call address and a signed agent card. Other agents find the card, read the address and send a signed message; paid agents are paid with x402 before the workflow runs.',
        ],
        code: [
          { label: 'Call address', code: `${gw}/a/ENTITY_ID/a2a/v1` },
          { label: 'Agent card', code: `${gw}/a/ENTITY_ID/.well-known/agent-card.json` },
        ],
      },
      {
        id: 'a2a-job',
        title: 'What your workflow receives',
        body: ['The Gateway sends the job to your Zynd Trigger as JSON. The trigger checks the secret for you.'],
        code: [{ label: 'Job', code: `{\n  "jobId": "…",\n  "listingId": "…",\n  "entityId": "zns:…",\n  "caller": "zns:…",\n  "input": { },\n  "createdAt": "…"\n}` }],
      },
      {
        id: 'a2a-price',
        title: 'Prices and payment',
        body: ['Set a price per call on the agent (USD). 0 is free; empty uses the network default. Callers pay before the workflow runs, and a failed job is not charged. Payments are in test dollars (aUSD on Base Sepolia) while the network is in test. Each agent has its own wallet on the Wallet page.'],
      },
    ],

    limits: [
      {
        id: 'limits-api',
        title: 'API limits',
        table: {
          head: ['Limit', 'Value'],
          rows: [
            ['Requests per key', '300 a minute, bursts of 60. Over the limit: 429 RATE_LIMITED with a Retry-After header.'],
            ['A call', 'Waits up to 300 seconds for the agent.'],
            ['Spend per key', 'The cap you set on the key. When a call would pass it: 402 PAYMENT_CAP.'],
            ['One call', 'At most the maxPaymentUsd you send (default $0.10).'],
          ],
        },
      },
      {
        id: 'limits-n8n',
        title: 'n8n limits',
        body: ['Your n8n account shares one server with other developers, so it has limits that keep everyone\'s workflows fast.'],
        table: {
          head: ['Limit', 'Value'],
          rows: [
            ['One run', 'Stops after 5 minutes (10 at most).'],
            ['Runs at once', '10 across the server. More wait their turn.'],
            ['Run history', 'Kept for 7 days.'],
            ['Your data', 'Only you can see your workflows, credentials and runs.'],
            ['Not available', 'Running commands and reading files on the server.'],
          ],
        },
      },
    ],
  };
}
