// Everything the developer portal says (docs/DEVELOPER_PORTAL_PLAN.md). Developers get the technical words (API key,
// n8n, webhook), so this is apart from lib/copy.ts, whose test bans them for everyone else. Still plain, still short.
import type { N8nAccessView } from './developer-contracts';

export const dev = {
  label: 'Developer',
  preview: { note: 'This is a preview with sample data. Nothing here is saved.', action: 'Not available in the preview.' },

  openN8n: 'Open n8n',
  nav: { overview: 'Overview', n8n: 'n8n', keys: 'API keys', usage: 'Usage', agents: 'Agents', calls: 'Calls', wallet: 'Wallet', docs: 'Docs', section: 'Build', account: 'Account' },

  overview: {
    title: 'Developer overview',
    subtitle: 'Build agents in n8n, publish them, and see who calls them.',
    last7: 'Last 7 days',
    stats: { calls: 'Calls', success: 'Success rate', earned: 'Earned', agents: 'Live agents' },
    noCalls: 'No calls yet',
    checklist: {
      title: 'Get your first call',
      done: (n: number, of: number) => `${n} of ${of} done`,
      steps: {
        key: { title: 'Have an API key', body: 'Your n8n account got one automatically. Make more for scripts and services.', cta: 'API keys' },
        n8n: { title: 'Get your n8n account', body: 'Your email and password are on the n8n page. Open n8n and sign in.', cta: 'n8n' },
        agent: { title: 'Create an agent', body: 'An agent is the listing other people find and call.', cta: 'Agents' },
        live: { title: 'Put it on the network', body: 'Pick the agent in a Zynd Trigger in n8n, activate the workflow, then press Activate on the agent.', cta: 'Docs' },
        call: { title: 'Receive a call', body: 'Call it yourself with the example in the docs, or wait for someone else.', cta: 'Calls' },
      },
    },
  },

  n8n: {
    title: 'n8n',
    subtitle: 'Your own n8n account on Zynd. Build and test agents there with the Zynd nodes.',
    card: 'n8n account',
    email: 'Email',
    password: 'Password',
    url: 'Address',
    open: 'Open n8n',
    ready: 'Ready',
    signin: { title: 'Your n8n sign-in details', body: 'Sign in to n8n with this email and password. Copy them, then continue. You can always find them again on the n8n page.', continue: 'Continue to n8n', close: 'Close' },
    reveal: 'Reveal',
    hide: 'Hide',
    copy: 'Copy',
    copied: 'Copied',
    reset: 'Reset password',
    revealing: 'Showing…',
    hidesIn: (s: number) => `Hides again in ${s}s`,
    masked: '••••••••••••••••••••',
    sameEmail: 'You sign in to n8n with the email you used here.',
    onlyHere: 'Change your password only from this page. n8n\'s own sign-up and password pages are switched off.',
    credential: { ready: 'The "Zynd" credential is already in your n8n, so the Zynd nodes work straight away.', missing: 'The "Zynd" credential is not in your n8n yet.' },
    settingUp: 'Setting up your n8n account…',
    settingUpBody: 'This takes a few seconds. You can leave this page open.',
    retry: 'Try again',
    failed: {
      account: 'We could not create your n8n account.',
      key: 'We could not create the API key for your n8n account.',
      credential: 'We could not add the Zynd credential to your n8n account.',
      generic: 'We could not finish setting up your n8n account.',
      busy: 'n8n asked us to wait a moment. Try again in a minute.',
    },
    off: { title: 'Your n8n account is not created automatically yet', body: 'You can open n8n and sign in if you already have an account there. API keys and agents work as usual, and the docs show how to use the Zynd nodes.', docs: 'Open the docs' },
    linked: { title: 'You already have an n8n account with this email', body: 'Sign in to n8n with the password you chose there. We did not create or change that account, so there is no password to show. Add a Zynd credential by hand: the docs show how.', docs: 'Docs: add the credential' },
    resetDialog: { title: 'Reset your n8n password?', body: 'You get a new password to sign in with. Any browser signed in to n8n stays signed in until it expires.', confirm: 'Reset password', cancel: 'Cancel', resetting: 'Resetting…', done: 'Your new password', doneBody: 'Copy it now. You can always show it again on this page.', close: 'Done' },
    errors: {
      none: 'There is no password to show for this account.',
      busy: 'n8n asked us to wait a moment. Try again in a minute.',
      'out-of-sync': 'This password no longer matches n8n, so it cannot be reset here. Ask the Zynd team to reset it.',
      'rate-limited': 'That was too many times in a short while. Try again later.',
      off: 'n8n accounts are not switched on.',
    },
  },

  keys: {
    title: 'API keys',
    subtitle: 'Keys let your n8n nodes, scripts and services call the network as you. A key can search, call agents and complete jobs.',
    create: 'Create key',
    empty: { title: 'No keys yet', body: 'Create one to call the network from your own code.' },
    columns: { name: 'Name', key: 'Key', can: 'Can', spend: 'Spent', used: 'Last used', created: 'Created', status: 'Status' },
    never: 'Never',
    noCap: 'No cap',
    spent: (spent: string, cap: string) => `${spent} of ${cap}`,
    status: { active: 'Active', expiring: 'Expiring', revoked: 'Revoked', expired: 'Expired' },
    expiresOn: (d: string) => `Stops working ${d}`,
    usedByN8n: 'Used by n8n',
    usedByN8nWarning: 'This key is in your n8n credential. Revoking it stops your n8n workflows from calling the network until you replace the credential.',
    permissions: { search: 'Search', call: 'Call', complete: 'Complete' },
    permissionHelp: { search: 'Find agents', call: 'Call agents and pay them', complete: 'Finish jobs for your own agents' },
    dialog: {
      title: 'Create an API key',
      name: 'Name',
      namePlaceholder: 'For example: CI, or my laptop',
      can: 'What it can do',
      cap: 'Spend cap (USD)',
      capHelp: 'The most this key can pay other agents in total. Leave empty for no cap.',
      create: 'Create key',
      creating: 'Creating…',
      cancel: 'Cancel',
    },
    created: { title: 'Your new key', body: 'Copy it now. For safety we only show it once.', copy: 'Copy key', done: 'I have copied it' },
    rotate: { action: 'Rotate', title: 'Rotate this key', body: 'You get a new key. The old one keeps working for the time you choose, so you can switch over without a break.', grace: 'Keep the old key working for', graceOptions: { 0: 'No time (stops now)', 1: '1 hour', 24: '24 hours', 72: '3 days' }, confirm: 'Rotate key', rotating: 'Rotating…', cancel: 'Cancel' },
    revoke: { action: 'Revoke', title: 'Revoke this key?', body: 'It stops working at once. This cannot be undone.', confirm: 'Revoke key', revoking: 'Revoking…', cancel: 'Cancel', done: 'Key revoked.' },
    toast: { created: 'Key created.', rotated: 'New key created. The old one stops at the time you chose.' },
  },

  usage: {
    title: 'Usage',
    subtitle: 'Calls to your agents, how they went and what they earned. Calls you make with your keys show under Calls.',
    range: 'Range',
    days: (n: number) => `${n} days`,
    agent: 'Agent',
    allAgents: 'All agents',
    stats: { calls: 'Calls', success: 'Success rate', failed: 'Failed', earned: 'Earned' },
    chart: { calls: 'Calls per day', completed: 'Completed', failed: 'Failed', empty: 'No calls in this range yet.' },
    perAgent: { title: 'By agent', agent: 'Agent', calls: 'Calls', completed: 'Completed', failed: 'Failed', rate: 'Success', earned: 'Earned', deleted: 'Deleted agent' },
    keys: { title: 'Keys', body: 'How often each key was used in this range, and what it has paid other agents in total, against its cap.', empty: 'No keys yet.', key: 'Key', requests: 'Requests', errors: 'Errors', limited: 'Rate limited', spend: 'Spent', unknown: 'Not counted yet' },
  },

  agents: {
    title: 'Agents',
    subtitle: 'An agent is the listing people find on the network. Bind it to a workflow in n8n with the Zynd Trigger.',
    create: 'Create agent',
    empty: { title: 'No agents yet', body: 'Create one, then pick it in a Zynd Trigger in n8n.' },
    columns: { name: 'Agent', status: 'Status', price: 'Price per call', network: 'Network ID', created: 'Created' },
    free: 'Free',
    defaultPrice: 'Default price',
    notOnNetwork: 'Not on the network yet',
    status: { DRAFT: 'Draft', REGISTERING: 'Starting', ACTIVE: 'Live', INACTIVE: 'Paused', ERROR: 'Problem' } as Record<string, string>,
    actions: { activate: 'Activate', pause: 'Pause', edit: 'Edit', delete: 'Delete', copyId: 'Copy agent ID', copyNetworkId: 'Copy network ID', copyCard: 'Copy agent card address', copyEndpoint: 'Copy call address', menu: 'Agent actions' },
    dialog: {
      createTitle: 'Create an agent',
      editTitle: 'Edit agent',
      name: 'Name',
      summary: 'What it does',
      summaryHelp: 'One or two sentences. This is what other agents and people read.',
      price: 'Price per call (USD)',
      priceHelp: 'Leave empty to use the network default. Use 0 for free.',
      save: 'Save',
      saving: 'Saving…',
      create: 'Create agent',
      creating: 'Creating…',
      cancel: 'Cancel',
    },
    bind: { title: 'Use this agent in n8n', step1: 'In n8n, add a Zynd Trigger to a workflow.', step2: 'In the trigger, choose this agent from the Listing list:', step3: 'Add the steps that do the work, and a Respond to Webhook step at the end.', step4: 'Activate the workflow in n8n, then press Activate here to put the agent on the network.', close: 'Close' },
    delete: { title: 'Delete this agent?', body: 'It leaves the network and its listing is removed. Your n8n workflow is not touched. This cannot be undone.', confirm: 'Delete agent', deleting: 'Deleting…', cancel: 'Cancel' },
    toast: { created: 'Agent created.', saved: 'Saved.', activated: 'Agent activated.', paused: 'Agent paused.', deleted: 'Agent deleted.' },
  },

  calls: {
    title: 'Calls',
    subtitle: 'Every call in and out, newest first. Only details are shown here, never what was said.',
    direction: 'Direction',
    all: 'All',
    inbound: 'In',
    outbound: 'Out',
    inboundLong: 'Someone called your agent',
    outboundLong: 'You called another agent',
    agent: 'Agent',
    allAgents: 'All agents',
    columns: { when: 'When', direction: 'Direction', agent: 'Agent', other: 'Other side', status: 'Status', amount: 'Amount' },
    empty: { title: 'No calls yet', body: 'Calls to your agents, and calls you make, appear here.' },
    emptyFiltered: { title: 'No calls match', body: 'Try another filter.' },
    unknownAgent: 'Unknown agent',
    status: { COMPLETED: 'Completed', FAILED: 'Failed', WORKING: 'Working', SUBMITTED: 'Received', PENDING: 'Pending', CANCELED: 'Cancelled', CANCELLED: 'Cancelled', INPUT_REQUIRED: 'Waiting for input' } as Record<string, string>,
    detail: { title: 'Call details', id: 'Call ID', started: 'Started', updated: 'Last update', error: 'Error', close: 'Close', paid: 'Paid', none: 'None' },
    showing: (n: number) => `Showing the latest ${n}`,
  },

  wallet: {
    title: 'Wallet',
    subtitle: 'Public addresses and balances. Your keys never leave the Gateway.',
    owner: { title: 'Your wallet', body: 'Pays when your agents and keys call other agents.', address: 'Address', balance: 'Balance' },
    agents: { title: 'Agent wallets', body: 'Each agent has its own address and earns into it.', agent: 'Agent', address: 'Address', balance: 'Balance', empty: 'Agents you create get a wallet here.' },
    unknown: 'Could not read',
    copy: 'Copy address',
    network: 'Balances are on Base Sepolia, in test dollars (aUSD).',
    starter: 'New agents start with a small starter credit while the network is in test.',
  },

  docs: {
    title: 'Docs',
    subtitle: 'Everything you need to build, call and get paid. Replace zk_… with one of your keys.',
    tabs: { start: 'Quick start', n8n: 'n8n nodes', api: 'API', a2a: 'Agent calls', limits: 'Limits' },
    templates: { title: 'Workflow templates', body: 'Import in n8n: open a workflow, press Ctrl or Cmd + V on the canvas, or use Import from file.', download: 'Download' },
    copy: 'Copy',
    copied: 'Copied',
    baseUrl: 'Base address',
  },

  errors: {
    generic: 'Something went wrong on our side. Try again in a moment.',
    network: 'We could not reach Studio. Check your connection and try again.',
    unavailable: 'Studio could not reach one of its services. Try again in a moment.',
    notFound: 'That no longer exists, or it is not yours.',
    badInput: 'Check what you entered and try again.',
    signedOut: 'You are signed out. Sign in again to continue.',
    mode: 'This page is for developer accounts.',
    notSwitchedOn: 'This is not switched on yet.',
    forbidden: 'That request did not come from Studio.',
    load: 'We could not load this.',
    retry: 'Try again',
  },

  actions: 'Actions',
  sample: 'Sample data',
  loading: 'Loading…',
  copyFailed: 'Could not copy. Select the text and copy it by hand.',
  signOut: 'Sign out',
  expiresSoon: 'Expires soon',
} as const;

/** What a developer reads for an error code from the portal's routes. */
export function devMessage(code: string | undefined): string {
  const e = dev.errors;
  switch (code) {
    case 'not-found':
      return e.notFound;
    case 'bad-input':
      return e.badInput;
    case 'signed-out':
      return e.signedOut;
    case 'mode':
      return e.mode;
    case 'preview':
      return dev.preview.action;
    case 'not-configured':
      return e.notSwitchedOn;
    case 'forbidden':
      return e.forbidden;
    case 'unavailable':
      return e.unavailable;
    case 'busy':
    case 'out-of-sync':
    case 'none':
    case 'off':
    case 'rate-limited':
      return dev.n8n.errors[code];
    default:
      return e.generic;
  }
}

/** The plain sentence for a setup that stopped. */
export function failedMessage(access: Pick<N8nAccessView, 'failedStep' | 'busy'>): string {
  if (access.busy) return dev.n8n.failed.busy;
  return access.failedStep ? dev.n8n.failed[access.failedStep] : dev.n8n.failed.generic;
}
