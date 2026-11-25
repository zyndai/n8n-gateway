// Every word the user reads lives in this file, so the plain-language rule is easy to check and change.
// No "listing", "workflow", "wallet", "x402", "n8n" or "API key" here: those are the Details toggle's business.

export const copy = {
  brand: { name: 'Zynd Studio', tagline: 'Build an assistant by describing it.' },

  nav: { agents: 'Assistants', signOut: 'Sign out', credit: 'Credit', account: 'Account' },

  signIn: {
    title: 'Welcome to Zynd Studio',
    body: 'Describe an assistant in plain words, try it, and let other assistants hire it.',
    google: 'Continue with Google',
    working: 'Setting up your space…',
    fine: 'We use your Google name and email to set up your space. Nothing else.',
    previewHint: 'This is a preview with sample data. No sign-in needed.',
    errors: {
      setup: 'We could not set up your space just now. Please try again in a minute.',
      callback: 'Google sign-in did not finish. Please try again.',
      denied: 'Google sign-in was cancelled.',
      config: 'Studio is not switched on yet. Please check back soon.',
    },
  },

  agents: {
    title: 'Your assistants',
    subtitle: 'Assistants you have built. Publish one to let other assistants hire it.',
    create: 'Create assistant',
    creditLeft: 'credit left',
    earned: 'earned',
    empty: {
      title: 'Build your first assistant',
      body: 'Tell Studio what you need done. It finds helpers, builds the assistant and tests it for you. Try one of these:',
    },
    ideas: [
      { title: 'Watch client flights', body: 'Checks a flight and drafts an update for you to approve.' },
      { title: 'Check a new supplier before I pay them', body: 'Looks up the company and screens its payment details for risk.' },
      { title: 'Summarise any web page for me', body: 'Send a link, get a short and honest summary back.' },
      { title: 'Tell me if a crypto address looks risky', body: 'Screens an address and explains the result in a few lines.' },
    ],
  },

  status: { draft: 'Draft', live: 'Live', paused: 'Paused' },

  create: {
    title: 'Create assistant',
    chatTitle: 'Tell us what it should do',
    placeholder: 'For example: check a new supplier before I pay them…',
    send: 'Send',
    previewTitle: 'Your assistant',
    previewEmpty: 'Your assistant appears here as you describe it.',
    nameLabel: 'Name',
    doesLabel: 'What it does',
    helpersLabel: 'Helpers it uses',
    helpersNone: 'No helpers yet',
    costLabel: 'Cost per use',
    costNote: 'About what one use costs your assistant in helpers.',
    stepsTitle: 'Progress',
    steps: ['Finding helpers', 'Building', 'Testing', 'Ready'],
    ready: 'Your assistant is ready. Try it, then publish it when you are happy.',
    open: 'Open assistant',
    notReady: 'The assistant builder is not switched on yet. Please check back soon.',
    creditSent: (amount: string) => `Your assistant starts with ${amount} of credit.`,
    creditNone: 'Your assistant was created without starter credit, so it cannot hire helpers yet.',
    continueHint: 'Want a change? Just say what to adjust.',
    stop: 'Stop',
    activityTitle: 'What is happening',
    resume: 'Continue where you left off',
  },

  agent: {
    tabs: { chat: 'Chat', edit: 'Make changes', activity: 'Activity', settings: 'Settings' },
    publish: 'Publish',
    chatPlaceholder: 'Ask your assistant something…',
    chatEmpty: 'Ask your assistant something to try it out.',
    used: (helpers: number, cost: string) => `used ${helpers} ${helpers === 1 ? 'helper' : 'helpers'} · ${cost}`,
    usedNone: 'used no helpers · $0.00',
    details: 'Details',
    hideDetails: 'Hide details',
    working: 'Working on it…',
    activity: {
      title: 'Recent activity',
      you: 'You tried it',
      other: 'Another assistant hired it',
      empty: 'Nothing here yet. Try your assistant or publish it to see activity.',
      loadFailed: 'We could not load the recent activity just now. Please reload the page in a moment.',
      earned: (amount: string) => `earned ${amount}`,
      spent: (amount: string) => `cost ${amount}`,
      done: 'Done',
      failed: 'Did not finish',
    },
    settings: {
      title: 'Settings',
      name: 'Name',
      description: 'What it does',
      descriptionHelp: 'Shown to other assistants. 200 characters at most.',
      price: 'Price per use',
      priceHelp: 'What another assistant pays each time it hires yours.',
      save: 'Save changes',
      pause: 'Pause assistant',
      pauseHelp: 'Other assistants can no longer hire it. You can publish again any time.',
      delete: 'Delete assistant',
      deleteHelp: 'Removes the assistant for good.',
      deleteTitle: 'Delete this assistant?',
      deleteBody: (credit: string) => `This cannot be undone. Any credit left on the assistant (${credit}) is lost.`,
      deleteConfirm: 'Delete assistant',
      cancel: 'Cancel',
    },
    notAvailable: 'This assistant cannot be used from the app yet.',
    notBuilt: 'This assistant has not been built yet.',
    finishBuilding: 'Finish building it',
    saved: 'Saved',
    paused: 'Your assistant is paused.',
    deleted: 'Assistant deleted.',
  },

  // Changing an agent that already exists (S4.1), on the agent page.
  edit: {
    chatTitle: 'What should change?',
    placeholder: 'For example: also check sanctions lists…',
    intro: 'Tell your assistant what to change, in plain words. Studio makes the change and tests it.',
    introLive: 'Tell your assistant what to change, in plain words. Studio makes the change and tests it. A change that passes its test goes live by itself, and your assistant keeps working in the meantime.',
    steps: ['Finding helpers', 'Updating', 'Testing', 'Ready'],
    live: {
      updated: 'Done. Your live assistant now uses this change.',
      held: 'Your live assistant still uses its earlier version, because this change has not passed a test yet.',
      failed: 'We could not put this change live just now. Please send it again in a minute.',
    },
  },

  publish: {
    title: 'Publish your assistant',
    body: 'Check how it will look to other assistants. Once it is live, anyone can hire it for the price below.',
    name: 'Name',
    description: 'What it does',
    price: 'Price per use (USD)',
    confirm: 'Publish assistant',
    cancel: 'Cancel',
    note: 'The name and description cannot be changed everywhere after publishing, so check them now.',
    done: 'Your assistant is live.',
  },

  account: { signedInAs: 'Signed in as', totalCredit: 'Total credit', unknownCredit: 'Not available right now' },

  preview: { banner: 'Preview with sample data' },

  // P1 design system: the default words of the shared components (components/ds). Screens pass their own titles;
  // these are the labels, states and accessible names the components fall back to.
  ds: {
    sample: 'Sample',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    create: 'Create',
    refresh: 'Refresh',
    tryAgain: 'Try again',
    copy: 'Copy',
    copied: 'Copied',
    edit: 'Edit',
    cancel: 'Cancel',
    send: 'Send',
    sendEdited: 'Send again',
    more: 'More',
    showMore: 'Show more',
    showLess: 'Show less',
    allSet: "You're all set",
    done: 'Done',
    emptyGroup: 'Nothing here yet',
    balance: {
      available: 'Available to use in Zynd',
      updated: (when: string) => `Updated ${when}`,
      unavailable: "Couldn't load right now",
      none: 'Nothing here yet',
    },
    passport: {
      claimed: 'Claimed',
      ready: 'Ready to verify',
      draft: 'Private draft',
      checking: 'Checking…',
      verified: 'Zynd identity verified',
      failed: "Couldn't verify",
      unavailable: "Couldn't check right now",
      verify: 'Verify identity',
      verifyAgain: 'Check again',
      lastChecked: (when: string) => `Last checked ${when}`,
      neverChecked: 'Not checked yet',
      evidence: 'What we checked',
      zyndId: 'Zynd ID',
      draftId: 'Draft ID',
      networkId: 'Network ID',
      keyPrint: 'Key fingerprint',
      notPublished: 'Not on the network yet. Publish to verify.',
      short: { claimed: 'Not checked yet', verified: 'Verified', failed: "Couldn't verify", unavailable: "Couldn't check" },
    },
    composer: {
      placeholder: 'Type @ to choose an assistant',
      pick: 'Choose an assistant',
      needTarget: 'Choose an assistant with @ first.',
      noMatch: 'No assistants match',
      removeTarget: 'Remove assistant',
      yours: 'Your assistants',
      matches: (n: string) => (n === '1' ? '1 assistant matches. Use the up and down arrows, then Enter.' : `${n} assistants match. Use the up and down arrows, then Enter.`),
    },
    message: {
      you: 'You',
      thinking: 'Working on it…',
      failed: 'Something went wrong with this answer.',
    },
    floatingAsk: 'Ask an assistant',
  },

  // Plain words and a next step for every error the user can meet (S4.2 uses these everywhere).
  /** S5.3: the agent taking shape, and what the builder is doing, as the person reads it. */
  /** S6: the live picture of what an agent does while it answers. */
  network: {
    title: 'Your assistant\u2019s network',
    you: 'Your assistant',
    creditLeft: 'credit left',
    idle: 'Ready. Ask a question and watch your assistant get to work.',
    thinking: 'Thinking it through\u2026',
    searching: (query: string) => `Looking for help: \u201c${query}\u201d`,
    searchingPlain: 'Looking for someone who can help\u2026',
    found: (count: string) => `Found ${count} that could help`,
    foundNone: 'Found nobody suitable',
    talking: (name: string) => `Asking ${name}\u2026`,
    paid: (name: string, amount: string) => `Paid ${name} ${amount}`,
    paidNothing: (name: string) => `${name} answered`,
    failed: (name: string) => `${name} did not answer`,
    done: 'Answer ready',
    perUse: (amount: string) => `${amount} per use`,
    freeToAsk: 'price not shown',
    paidTotal: (amount: string) => `paid ${amount}`,
    uses: (n: string) => `${n} ${n === '1' ? 'time' : 'times'}`,
    spent: 'Paid in this chat',
    agentsMet: 'Helpers used',
    empty: 'Helpers your assistant finds and pays will appear here.',
    show: 'Show the network',
    hide: 'Hide the network',
    candidate: 'Could help',
    yourTools: 'Its own helpers',
    log: 'What happened',
    ownHelper: 'Helper',
    dataSource: 'Data',
    webReader: 'Web',
    foundAgent: 'Found on the network',
  },

  build: {
    parts: {
      network: 'Other assistants hire it',
      chat: 'You try it here',
      request: 'Reads the request',
      brain: 'Thinks it through',
      answer: 'Sends the answer',
      helper: 'Helper',
      source: 'Data source',
      web: 'Reads public web pages',
    },
    states: { planned: 'Planned', building: 'Building', ready: 'Ready', testing: 'Trying', used: 'Used', failed: 'Did not answer' },
    usesTitle: 'It can use',
    noTools: 'Answers from its own knowledge',
    perUse: (price: string) => `up to ${price} per use`,
    paid: (cost: string) => `paid ${cost}`,
    searching: (query: string) => `Searching the network for "${query}"`,
    found: (n: string) => (n === '1' ? 'Found 1 possible helper' : `Found ${n} possible helpers`),
    foundNone: 'No helpers matched: it can work without one',
    sources: (n: string) => `Looked at ${n} data sources`,
    planned: (name: string) => `Planned "${name}"`,
    described: (name: string) => `Updated the name and description of "${name}"`,
    saving: 'Putting your assistant together',
    saved: 'Your assistant is put together and saved',
    savingFailed: 'Could not put your assistant together',
    reading: 'Looking at how your assistant works now',
    changing: 'Making the change',
    changed: 'Change saved',
    trying: (question: string) => `Trying it: "${question}"`,
    answered: (question: string, seconds: string) => `Tried "${question}": it answered in ${seconds} s`,
    noAnswer: 'It did not answer',
    helperUsed: (name: string, cost: string) => `${name} answered · ${cost}`,
    helperSilent: (name: string) => `${name} did not answer`,
    switched: (name: string, how: string) => `${name} did not answer, so it now gets ${how}`,
    plainText: 'plain text',
    namedFields: 'named fields',
    leftOut: (name: string) => `${name} did not answer, so it was left out for now`,
    noCredit: 'Not tried: your assistant has no credit for its helpers yet',
    ready: 'Ready',
  },

  errors: {
    outOfCredit: 'Your assistant has run out of credit, so it cannot hire helpers right now. Credit top-ups are not available yet: please ask the Studio team to add some.',
    helperFailed: 'A helper did not answer. Please try again.',
    tookTooLong: 'This took too long. Please try again.',
    generic: 'Something went wrong on our side. Please try again in a moment.',
    unavailable: 'Studio could not reach one of its services just now. Please try again in a moment.',
    network: 'We could not reach Studio. Please check your connection and try again.',
    cutOff: 'This was interrupted before it finished. Your assistant is saved: send your message again to carry on.',
    loadFailedTitle: 'This page did not load',
    loadFailed: 'We could not load this page just now. Please try again in a moment.',
    retry: 'Try again',
    notFound: 'We could not find that assistant.',
    signedOut: 'Please sign in again to continue.',
    notBuilt: 'This assistant has not been built yet. Finish building it first.',
    notReady: 'This assistant is not finished yet. Open the builder to finish it.',
    notLive: 'This assistant is not live.',
    limit: 'You have reached the most assistants you can have. Delete one to make another.',
    registration: 'We could not put your assistant on the network just now. Please try again in a minute.',
    badInput: 'Please check what you entered and try again.',
    notSwitchedOn: 'This is not switched on yet. Please check back soon.',
    forbidden: 'That did not come from Studio. Please reload the page and try again.',
    busy: 'Your assistant is still being worked on. Please wait for it to finish.',
    mode: 'Please finish setting up your account first.',
    rateLimited: 'That was a lot of checks in a short time. Please wait a minute and try again.',
    registry: "We couldn't reach the network. Please try again.",
  },

  // The frame of the guided app: sidebar, and the pages before it (docs/studio/PRD.md R1, R2, §5).
  shell: {
    nav: { home: 'Home', ask: 'Ask', review: 'Needs review', activity: 'Activity' },
    assistants: 'Your assistants',
    create: 'Create',
    noAssistants: 'No assistants yet',
    settings: 'Settings',
    signOut: 'Sign out',
    yourPassport: 'Your passport',
    share: { title: (name: string) => `Share ${name} with other businesses on Zynd`, action: 'See how it will look' },
    skip: 'Skip to the content',
  },

  welcome: {
    title: 'How would you like to get started?',
    subtitle: 'Pick the one that fits you. You will not need to handle any keys or settings.',
    guided: { title: 'Guided setup', body: 'Help me create and use an assistant.' },
    developer: { title: 'Developer setup', body: 'I build my own integrations.' },
    choose: 'Choose',
    working: 'One moment…',
    welcomeBack: (handle: string) => `Welcome back, @${handle}`,
    welcomeBackBody: 'Your assistants and username are kept exactly as they were.',
    registry: "We couldn't reach the network. Please try again.",
    workspace: 'Your username is claimed, but we could not finish getting things ready. Please try again.',
    chosen: 'You have already chosen how to use Studio.',
  },

  name: {
    title: 'What should we call you?',
    body: 'We turn your name into your username. It cannot be changed later.',
    label: 'Your name',
    hint: 'Up to 100 characters.',
    invalid: 'Please type a name of 1 to 100 characters.',
    continue: 'Continue',
    steps: ['Saving your name', 'Claiming your username', 'Getting your workspace ready'],
    claimedTitle: 'You are all set',
    claimedAs: (name: string, handle: string) => `${name} · @${handle}`,
    open: 'Go to Home',
    registryKept: "We couldn't reach the network, but your name is saved. Please try again.",
    finishing: (handle: string) => `Your username @${handle} is claimed. Finishing setup…`,
    tryAgain: 'Try again',
  },

  developerPreview: {
    badge: 'Preview',
    title: 'Developer setup',
    body: 'This is a preview of what is coming for people who build their own integrations. Nothing here is switched on yet: you cannot create, run, verify, publish or fund anything from this page.',
    examples: [
      { title: 'Your own integrations', body: 'Connect Studio to the systems you already use.' },
      { title: 'Runs you can inspect', body: 'See every step an assistant took, in detail.' },
      { title: 'Publish with your own price', body: 'Choose what other businesses pay each time they use it.' },
    ],
    dashboard: 'Open the developer dashboard',
    signOut: 'Sign out',
  },

  // What a passport says in plain words (PRD R3). The state names are in `ds.passport`.
  passports: {
    ownerTitle: 'Your Zynd passport',
    ownerSubtitle: (handle: string) => `@${handle}`,
    ownerVerified: (handle: string, when: string) => `We checked that @${handle} belongs to your Zynd ID on the network, and that Zynd holds the matching key, signed ${when}.`,
    ownerClaimed: 'Your username is claimed. Check your identity to see it confirmed on the network.',
    assistantVerified: (handle: string) => `We checked that this assistant's ID is registered on the network, that its public card is signed by its own key, and that you (@${handle}) signed for it.`,
    assistantReady: 'This assistant is on the network. Check it to see its identity confirmed.',
    notPublished: "Couldn't verify: not on the network yet. Publish to verify.",
    draftNote: 'This assistant is private until you publish it. Until then it only has a Draft ID.',
    failed: "Couldn't verify. What we hold does not match the network's records. Try again, and if it keeps happening please tell the Studio team.",
    unavailable: "We couldn't reach the network to check. That is not a failure: please try again in a moment.",
    ownerLabel: 'Owner',
    purposeLabel: 'What it does',
    justNow: 'just now',
    checkLabels: {
      registry_key_binds_id: "The network's key matches your Zynd ID",
      handle_resolves: 'Your username points to you',
      stored_key_matches: 'Zynd holds the matching key',
      live_signature: 'A fresh signature checks out',
      registry_entity_key: 'The network knows this assistant by its own key',
      id_derives_from_key: 'Its ID comes from that key',
      card_signature: 'Its public card is signed by its own key',
      owner_signed_agent: 'You signed for it',
      registry_owner: 'The network lists you as its owner',
    } as Record<string, string>,
    close: 'Close',
  },

  // Home (PRD R4).
  home: {
    title: 'Home',
    greeting: (first: string) => `Hello, ${first}`,
    hero: 'How can I help you today?',
    pills: { ask: 'Ask an assistant', review: 'Review drafts', create: 'Create an assistant', verify: 'Verify identity' },
    composerHint: 'Type @ to choose an assistant.',
    composerLabel: 'Ask an assistant something',
    review: {
      title: 'Needs your review',
      groups: { needsYou: 'Needs you', held: 'Held', done: 'Done' },
      columns: { item: 'Item', assistant: 'Assistant', when: 'When' },
      empty: 'Nothing is waiting for you.',
      seeAll: 'See all',
      count: (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`,
      rowLabel: (title: string) => `Review ${title}`,
    },
    activity: { title: 'Recent activity', empty: 'Nothing yet. Ask an assistant something to get started.', seeAll: 'See all activity' },
    assistants: {
      title: 'Your assistants',
      create: 'Create an assistant',
      ready: (balance: string) => `Ready · ${balance}`,
      paused: (reason: string) => `Paused · ${reason}`,
      unfinished: 'Not finished · Continue building',
      passport: (name: string) => `Open ${name}'s passport`,
    },
    balance: { title: 'Your balance' },
    next: {
      title: 'Next steps',
      verify: 'Verify your passport',
      first: 'Try your first assistant',
      review: 'Review a draft',
    },
    starter: {
      badge: 'Example',
      title: 'Watch client flights',
      body: 'Checks a flight and drafts a short update for you to approve before anything is sent.',
      action: 'Create an assistant',
    },
  },

  // The review inbox: Needs you, Held, Done (PRD R6).
  review: {
    title: 'Needs review',
    subtitle: 'Drafts waiting for you, and answers held back until their data is checked again.',
    drawerTitle: 'Review',
    draft: 'Draft update',
    source: 'Source',
    reasonLabel: 'Why it is here',
    reasons: {
      asks_before: 'This assistant asks you before it acts.',
      stale_source: 'The flight data was older than we like, so this answer is held.',
      unverified_source: "We couldn't confirm the data came from its source, so this answer is held.",
    },
    approve: 'Approve',
    dismiss: 'Dismiss',
    approved: 'Approved. Sending is not switched on, so nothing was sent.',
    approvedShort: 'Approved, not sent',
    dismissed: 'Dismissed',
    heldNote: 'This update stays held. Ask again later to get fresh data.',
    close: 'Close',
    failed: 'We could not save that just now. Please try again.',
  },

  // Recent activity, in plain words.
  feed: {
    runCompleted: (name: string) => `${name} answered`,
    runHeld: (name: string) => `${name} answered, held for review`,
    reviewCreated: 'A draft is waiting for your review',
    reviewApproved: 'Update approved, not sent',
    reviewDismissed: 'Update dismissed',
    ownerVerify: 'Your identity was checked',
    agentVerify: (name: string) => `${name}'s passport was checked`,
    assistantCreated: (name: string) => `${name} was created`,
    published: (name: string) => `${name} was published`,
    claim: 'Your username was claimed',
    usedByOther: 'Used by another business',
    verified: 'Verified',
    notVerified: "Couldn't verify",
    unavailable: "Couldn't check",
    held: 'Held',
    failed: 'Failed',
    today: 'Today',
    yesterday: 'Yesterday',
  },

  // The chat page (PRD R4).
  chat: {
    title: 'Ask',
    back: 'Back to Home',
    yourName: 'You',
    needTarget: 'Choose an assistant with @',
    chooseTitle: 'Who do you want to ask?',
    chooseBody: 'Type @ and pick one of your assistants, then ask your question.',
    noAssistants: 'You have no assistants yet. Create one to start asking.',
    createFirst: 'Create an assistant',
    notReady: (name: string) => `${name} can't be asked right now.`,
    placeholder: 'Type @ to choose an assistant',
    placeholderFor: (name: string) => `Ask ${name} something…`,
    steps: { working: 'Working on it…', checkingSource: 'Checking the source…' },
    showNetwork: 'Show the network',
    hideNetwork: 'Hide the network',
    receipt: {
      title: (source: string, provider: string) => `${source} · ${provider}`,
      signed: (when: string) => `Signed ${when}`,
      free: 'Free',
      paidBy: { assistant: (name: string, amount: string) => `${amount} from ${name}'s balance`, you: (amount: string) => `${amount} from your balance`, unknown: (amount: string) => amount },
      details: 'Source details',
      download: 'Download receipt',
      more: 'More',
      verifiedLine: 'The data was signed by the source it says it came from, for this exact question.',
      unverifiedLine: "We couldn't confirm who signed this data.",
      staleLine: 'This data is older than we like.',
      dataUpdated: (when: string) => `The provider last updated it ${when}`,
      signedAtLabel: 'Signed',
      checkedAtLabel: 'Checked',
      costLabel: 'Cost',
      paidByLabel: 'Paid from',
      dataLabel: 'Data',
      paidFrom: { assistant: (name: string) => `${name}'s balance`, you: 'Your balance', unknown: 'Unknown' },
      sourceLabel: 'Source',
      statusLabel: 'Status',
      fresh: 'Current',
      stale: 'Stale',
      unverified: 'Not confirmed',
    },
    draftCard: { title: 'Draft client update', waiting: 'Waiting for your review', approved: 'Approved, not sent', dismissed: 'Dismissed', held: 'Held', open: 'Open', dismiss: 'Dismiss', approve: 'Approve' },
    edit: 'Edit',
    copy: 'Copy',
  },

  // The assistant's own page (PRD §5): Overview, Make changes, Activity, Settings.
  overview: {
    tabs: { overview: 'Overview', edit: 'Make changes', activity: 'Activity', settings: 'Settings' },
    ask: 'Ask it',
    passportTitle: 'Passport',
    purpose: { title: 'What it does', reads: 'Reads', rule: 'Its rule', asksBefore: 'Asks you before', notSet: 'Not set yet', never: 'Nothing: it never acts for you' },
    balance: 'Its balance',
    reliability: {
      title: 'Reliability',
      building: 'Reliability history is still building.',
      sampleHeading: 'What buyers will see once there is history',
      sampleLine: (pct: string, ok: string, total: string) => `${pct}% sample reliability · ${ok} of ${total} checks on time and current · last 7 days`,
      held: '1 check was held',
      note: "Sample figures, not this assistant's own results.",
    },
  },

  // Sharing an assistant with other businesses (PRD R7). Everything labelled Sample is an example, never real.
  share: {
    title: 'How it will look to other businesses',
    intro: 'This is what other businesses will see. It shows no client details, chats or receipts.',
    publisher: 'Published by',
    receive: 'What they receive',
    receiveFallback: 'A short answer with its source, ready to use.',
    sampleOutput: 'Example of what it returns',
    exampleAnswer: 'BA 117 on 7 July is delayed about 45 minutes and now leaves at 15:25. Source: flight data, signed and checked.',
    price: 'Price per use',
    perUse: 'each time it is used',
    earningsTitle: 'What a sale could look like',
    earningsNote: 'An illustration with placeholder figures, not a real sale and not part of your balance.',
    buyerPays: 'The buyer pays',
    specialist: 'The data source is paid',
    platform: 'Zynd fee',
    youKeep: 'You keep',
    publishFirst: 'Publish it to put it on the network. Then check its passport.',
    live: 'It is live on the network.',
    verifyAfter: 'Check its passport',
  },

  settingsPage: { username: 'Username', usernameNote: 'Your username was claimed once and does not change, even if you change your name later.' },

  notFound: { title: 'Nothing here', body: 'That page does not exist, or it is not yours.', back: 'Back to your assistants' },
} as const;

/** What a person reads for an error code from Studio's API. Never raw text. */
export function apiMessage(code: string | undefined, kind?: string): string {
  const e = copy.errors;
  if (kind === 'credit') return e.outOfCredit;
  if (kind === 'helper') return e.helperFailed;
  if (kind === 'timeout') return e.tookTooLong;
  switch (code) {
    case 'not-found':
      return e.notFound;
    case 'signed-out':
      return e.signedOut;
    case 'no-workflow':
      return e.notBuilt;
    case 'not-ready':
      return e.notReady;
    case 'not-live':
      return e.notLive;
    case 'limit':
      return e.limit;
    case 'registration':
      return e.registration;
    case 'bad-input':
      return e.badInput;
    case 'preview':
    case 'not-configured':
      return e.notSwitchedOn;
    case 'unavailable':
      return e.unavailable;
    case 'forbidden':
      return e.forbidden;
    case 'busy':
      return e.busy;
    case 'mode':
      return e.mode;
    case 'rate-limited':
      return e.rateLimited;
    case 'registry':
      return e.registry;
    default:
      return e.generic;
  }
}
