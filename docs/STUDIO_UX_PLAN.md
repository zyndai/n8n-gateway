# Studio plan: fonts, chat, caching and loaders

26 Nov 2026 · Status: **steps 1–3 built, uncommitted, waiting for owner review; steps 4–6 not started**

## Summary

Studio (`apps/studio`, branch `studio-mvp`) gets:

- one clear font everywhere
- a fast, full-width chat with many saved chats per assistant
- data kept in the browser and refreshed in the background
- loaders that match the pages

The work runs in six steps. Steps 1–3 are reviewed with the owner before steps 4–6 start.

| Topic | Owner decision |
| --- | --- |
| Main font | Inter everywhere, headlines included. No serif or italic display font. |
| Mono font | JetBrains Mono, bundled, for IDs, wallets, DIDs and code |
| Body size | 16px base (roomy, for non-developers) |
| Type cleanup | Font plus one named size scale; weights 400 / 500 / 600 only |
| Chats | Many chats per assistant, at `/chat/<assistant>/<chat>` |
| Chat storage | On the server, in Studio's SQLite store; browser chats imported once |
| Past chats | A panel inside the chat page that slides closed, with New chat at the top |
| Chat wait | Measure on live first, then fix, then measure again |
| Data layer | TanStack Query: in-browser cache with background refresh |
| Refresh timing | Varies by type of data (see step 3); paused while the tab is hidden |
| Cache across reload | sessionStorage, tied to the account; balances and credit never stored |

**Build order**

1. Fonts and type scale
2. Measure the chat wait on live
3. Data cache, loaders and chat speed fixes, then measure again
4. Chats saved on the server
5. Full-width chat page and past-chats panel
6. Formatted (markdown) answers

## What is wrong today

There are seven problems. Each one is traced to code on `studio-mvp` as of commit `ed94609`.

| Problem | Cause in the code |
| --- | --- |
| Fonts look mixed, headline looks italic | Two families: Inter for body text, and Instrument Serif for the Home and /chat headlines (`SerifTitle`, `components/ds/page.tsx:10`). The mono font is the OS default. `app/global-error.tsx` uses `system-ui`. |
| Text sizes are inconsistent | Three systems at once: Tailwind defaults (`text-sm` ×95, `text-xs` ×35), our own tokens (`text-small` ×64 and others) and about 45 one-off values like `text-[15px]` and `text-[10.5px]`. Weights run from 400 to 700. |
| Chat page is cramped and plain | The conversation is capped at 780px (`--chat-column`) and centred. User messages are 27px. Answers are a plain `<p>`, so markdown shows as raw `#`, `-` and `\|`. |
| Chat takes 5–8s to open after sending | Before showing anything, `/chat/[id]` waits for `agentsFor().network(id)` (wallet balance from the chain plus the n8n tool setup). It also re-reads the agent list when its 15s cache expires (listings, wallet, 365 days of analytics). There is no `loading.tsx`, so the old page stays up with no feedback. |
| One chat per assistant, no history | Each assistant has one thread in localStorage (`studio.chat.<id>`). There is no list of past chats and no New chat. |
| Pages reload on every return | 33 files set `force-dynamic`. The browser keeps a visited page for only 30s (`staleTimes.dynamic`). 8 places call `router.refresh()`, which rebuilds the whole page after an action. |
| Loaders overflow and don't match | Only 3 `loading.tsx` files exist, and none uses `PageFrame`, so they have no page padding. Fixed widths (`w-96`, `h-[28rem]`) overflow on small screens, and they use `rounded-xl` where cards use `rounded-card`. The `/agents` loader belongs to a page that only redirects to Home. Home, Review, Activity, Settings and Chat have no loader. Inline placeholders in chat and the builder use yet another style. |

## Step 1: Fonts and type scale

Use one family (Inter Variable) everywhere, JetBrains Mono for machine strings, and one named size scale at a 16px base. This step goes first because every later step uses the new sizes.

| Token | Size / line height | Weight | Used for |
| --- | --- | --- | --- |
| `text-display` | 36 / 44 | 600 | Home headline (replaces the 40–48px serif) |
| `text-heading` | 24 / 32 | 600 | Page and document titles |
| `text-title` | 18 / 26 | 600 | Card and section titles |
| `text-lead` | 20 / 28 | 500 | The user's own chat message (was 27px) |
| `text-body` | 16 / 24 | 400 | Default: body, tables, sidebar, assistant replies |
| `text-small` | 14 / 20 | 400–500 | Secondary text and metadata |
| `text-caption` | 12 / 16 | 500 | Badges and labels; nothing smaller than 12px |

1. **Packages:** remove `@fontsource/instrument-serif` and add `@fontsource-variable/jetbrains-mono`. Update the imports in `app/layout.tsx` and `.storybook/preview.tsx`.
2. **Tokens:** in `app/globals.css`, delete `--font-serif`, point `--font-mono` at JetBrains Mono, replace the type scale with the table above, and make `text-body` the default on `body`.
3. **Headline:** rename `SerifTitle` to `PageTitle` (Inter, `text-display`). Update its 2 app callers (`home-chat.tsx`, `chat-view.tsx`) and 3 stories.
4. **Sweep:** replace every Tailwind size (`text-sm`, `xs`, `base`, `xl`, `2xl`, `3xl`) and every one-off `text-[…]` with a scale token:
    - main content → `text-body`
    - secondary text → `text-small`
    - anything under 12px → `text-caption`

    Remove `font-bold`.
5. **Error page:** switch the inline font in `global-error.tsx` to the Inter stack.
6. **Numbers:** tables, money and counts use `tabular-nums` so columns line up.

**Risk:** moving from 15px to 16px makes the layout roomier. Labels in the 270px sidebar, cards and the top toolbar may get cut off. Fix those with spacing, never by shrinking text.

**Done when:** a search of `apps/studio` finds zero `font-serif`, zero `text-[…]` sizes and zero `font-bold`.

## Step 2: Measure the chat wait

Find out which server read causes the 5–8s before changing anything. This only reads data and spends no credit.

1. Add temporary timing logs to `app/(app)/chat/[id]/page.tsx` around `requireGuidedSession`, `listAgents` and `agentsFor(session).network(id)`. Inside `network()`, time the wallet balance and the relay `setup()` separately.
2. On the live server, open a chat from `/chat` twice: once while the agent-list cache is warm, and once after it has expired (over 15s).
3. Record each timing below, then remove the logs.

Measured 26 Nov against the real Gateway and n8n, with the signed-in person's developer id (read-only, no credit spent). The three Gateway reads and the n8n read were timed 3 times each by a script that calls Studio's own services. The sign-in check was timed through the running dev server. The page timings were taken in the browser against the dev server.

| Read | Suspected cost | Measured (median) |
| --- | --- | --- |
| `requireGuidedSession` | small | about 0.25s (Supabase check plus SQLite) |
| `listAgents` (cache warm) | small | about 0 |
| `listAgents` (cache expired) | large | about 2.6s: listings 0.8s, then wallet 1.8s in parallel with analytics 0.7s |
| `network(id)`: wallet balance from the chain | large | about 1.75s (the same chain read again) |
| `network(id)`: n8n relay `setup()` | medium | about 0.9s (plus about 2s the first time, for the credential lookup) |
| `network(id)` whole | | about 2.5s: listing 0.7s, then the slower of wallet and `setup()` |
| `/chat/<id>` page as the browser saw it | | 3.3s warm, 4.0s expired |

Finding: the wait was two chain wallet reads, one inside `listAgents` and one inside `network(id)`, plus the n8n read. Both waited in the server page. `requireGuidedSession` was not the problem.

**Target after step 3:** under 300ms from pressing send to seeing the thread with your message.

**After step 3 (same dev server, same browser):** the `/chat/<id>` page request takes 0.46–0.6s warm and 0.53s with the agent-list cache expired (was 3.3s and 4.0s). The page no longer waits for the chain or n8n. The 300ms target for send-to-message was not timed end to end: the question and the thinking indicator now come from the loader, but that needs a live chat message (spends credit), so it is waiting for the owner's OK.

## Step 3: Data cache, loaders and chat speed

Pages read from an in-browser cache that refreshes quietly in the background, so a page you've seen opens instantly. Every route has a loader, and each loader looks like the page it stands in for.

### 3a. Data cache (TanStack Query)

- **Packages:** `@tanstack/react-query`, its persist-client add-on and its sync-storage persister, with exact versions pinned. A provider goes in `app/(app)/layout.tsx`.
- **Defaults:**
    - Data counts as fresh for 30s and is kept for 30 minutes.
    - It refetches when you come back to the tab.
    - Timers pause while the tab is hidden.
    - A failed request is retried once.
- **Pages stop waiting for the server:**
    - The server page only checks that you're signed in.
    - Content reads from the cache, and a skeleton shows only when nothing is cached yet.
    - On a full page load, the data the layout already reads (assistants and the review count) fills the cache.
- **Actions update the cache:** the 8 `router.refresh()` calls are replaced. Approve, dismiss, rename and delete change the screen immediately, then confirm with the server. If the server refuses, the screen goes back and you see a toast.
- **Saved across a reload:**
    - The cache is kept in sessionStorage, for this tab only, keyed by account.
    - Balances and credit are never saved; they show a placeholder until the first refresh arrives.
    - Signing out clears it.
- **Your place on each page is kept:** the past-chats panel open or closed, the network panel toggle, the draft in each chat, and the scroll position in each chat.
- **Server side:** when the agent-list cache expires, the server answers from the old copy while it re-reads in the background. Frequent refreshes then don't trigger the slow chain and analytics reads.

All hooks live in one file, `lib/queries.ts`. They use the API routes that already exist: `/api/agents`, `/api/balances`, `/api/inbox`, `/api/activity`, `/api/identity` and `/api/agents/[id]/network`.

| Data | Background refresh | Saved across reload |
| --- | --- | --- |
| Review count and inbox | every 20s | yes |
| Chats list | every 20s | yes |
| Assistants | every 60s | yes, without credit figures |
| Activity | every 60s | yes |
| Balances (from the chain) | every 2 min | no |
| Network panel | every 5s, only while a run is going | no |
| One chat's messages | when a run finishes, no timer | yes |

### 3b. Loaders

- **One skeleton set** in `components/ds/skeletons.tsx`, built on `PageFrame` (same padding, width and narrow option as real pages). There is one skeleton per page:
    - Home
    - assistant detail
    - Review
    - Activity
    - Settings
    - Chat (panel, conversation and composer)
    - the builder
- **Look:**
    - percentage widths with `max-w-full`
    - `rounded-card` corners
    - the `--track` grey
    - a soft shimmer that stops if reduced motion is turned on
- **A `loading.tsx` for every route.** Delete `app/(app)/agents/loading.tsx`, because `/agents` only redirects to Home.
- **Inline placeholders** in `chat-view.tsx` and `builder.tsx` use the same pieces. Spinners stay only inside busy buttons.
- With the cache, skeletons appear only on the first visit to a page in a tab.

### 3c. Chat speed fixes

1. `/chat/[id]` stops waiting for `network(id)`. The network panel loads it from `/api/agents/[id]/network` after the page shows, with a placeholder meanwhile.
2. Add the chat `loading.tsx` so a click shows the chat layout immediately.
3. Your message and the thinking indicator appear the moment you press send.
4. Preload the chat route as soon as an assistant is picked with @.
5. Measure again with the step 2 logs and record the result.

## Step 4: Chats saved on the server

Each assistant can have many chats. They are stored per account in Studio's SQLite store, so they follow the person across browsers and devices.

- **Database:** a new migration at the end of `lib/store/migrations.ts` adds two tables:
    - `chat`: id, account, assistant, title, created and updated times
    - `chat_turn`: chat, order, role, text, time, and details as JSON (receipts, draft id, cost, network calls, failed flag)

    A `Chats` store class sits beside the others in `lib/store/`.
- **Ownership:** every read and write is limited to the signed-in account. Another person's chat returns "not found", the same as a chat that doesn't exist.
- **API:**
    - `GET` / `POST /api/chats`: list chats (optionally for one assistant) and create one
    - `GET` / `PATCH` / `DELETE /api/chats/[chatId]`: read, rename and delete
- **Answers saved by the server:** when a run finishes, the server writes the reply into the chat, so it's kept even if the tab was closed mid-run.
- **Starting chats:** a chat is created only when its first message is sent, so empty chats don't pile up. Its title is the first question cut to about 60 characters, and it can be renamed.
- **In-flight runs:** the pending ask and active run (`lib/pending-ask.ts`) are keyed by chat instead of by assistant.
- **Import:** on first load, threads in the browser (`studio.chat.<id>`) are sent to the server as chats, then removed locally.
- **Home:** "Recent conversations" reads from the server.

| Route | Shows |
| --- | --- |
| `/chat` | A new chat; pick the assistant with @ |
| `/chat/<assistant>` | That assistant's latest chat (old links keep working) |
| `/chat/<assistant>/<chat>` | One specific chat |

## Step 5: Full-width chat page and past-chats panel

The chat page uses the whole width: past chats on the left, the conversation filling the middle, and the network panel on the right when it's turned on.

```
┌ Sidebar ──┬ Past chats ───── « ┬ Conversation ─────────────────────┬ Network panel ──┐
│ Home      │ [ + New chat ]     │ @Assistant · New chat · Network   │ Shown on toggle │
│ Assistants│ Today              │ ───────────────────────────────── │ Loads after the │
│ Review    │   Q3 summary       │ You: the question (20px)          │ page            │
│ Settings  │   Vendor check     │                                   │ Refreshes every │
│           │ Yesterday          │ Answer in markdown: headings,     │ 5s during a run │
│           │   Draft email      │ lists, tables, code               │                 │
│           │ Older              │ Copy · Retry · used 2 helpers     │                 │
│           │                    │                                   │                 │
│           │                    │ [ Composer, aligned to this pane ]│                 │
└───────────┴────────────────────┴───────────────────────────────────┴─────────────────┘
   270px      260px, collapsible          fills the rest               26rem, optional
```

**Past-chats panel**

- About 260px wide, between the main sidebar and the conversation.
- "+ New chat" at the top. Chats are grouped by Today, Yesterday, Previous 7 days and Older, each with its assistant's colour dot and time.
- Each chat has a menu with Rename and Delete; Delete asks you to confirm.
- A collapse button slides the panel closed in about 200ms using the `--ease-out-soft` curve. There's no animation if reduced motion is turned on. The open or closed state is remembered.
- On a phone it becomes a slide-in sheet, opened from a Chats button in the chat header.

**Conversation**

- The 780px cap goes. Text lines stay a readable length (about 900px), while tables, code and cards can use the full width of the middle pane.
- The composer lines up with the conversation pane, not the window, so it respects both side panels.
- User messages drop from 27px to `text-lead` (20px).
- The chat header shows the assistant chip, a New chat button and the network toggle.

## Step 6: Formatted answers

Assistant answers render as formatted markdown instead of plain text, using `react-markdown` with `remark-gfm`. Raw HTML stays blocked, which is the library's default.

| Element | How it shows |
| --- | --- |
| Headings, paragraphs, bold | Type scale from step 1 |
| Lists | Bulleted and numbered, nested |
| Links | Open in a new tab |
| Inline code | JetBrains Mono on a `--track` background |
| Code blocks | Copy button, sideways scroll, no wrapping |
| Tables | Header row, `tabular-nums`, sideways scroll on overflow |
| Quotes and dividers | Hairline border, muted text |

- It works while the answer is streaming in: the partial text renders as markdown.
- Each answer gets a footer with Copy, Retry and "used 2 helpers · $0.05". The helper count and cost are already saved with each answer.

## Built so far (steps 1–3)

- **Step 1:** done. Inter plus bundled JetBrains Mono, the 7-token scale at a 16px base, `SerifTitle` renamed `PageTitle`, `font-bold` and every one-off size gone, `tabular-nums` on tables and money. `test/type-guard.test.ts` enforces it.
- **Step 2:** done, numbers above. The temporary timing logs were not added to the page: the dev server was stale and could not be restarted by me, so the numbers come from a script and the browser instead.
- **Step 3a:** TanStack Query pinned at 5.108.4, `lib/queries.ts`, the provider in `app/(app)/layout.tsx`, sessionStorage persistence tied to the account without balances or credit and cleared on sign-out, the server-side stale-while-revalidate for the agent list (`lib/swr.ts`), all 9 `router.refresh()` calls replaced (approve, dismiss, rename, pause and delete are instant with a rollback and toast; publish and builder re-read the list; the two onboarding hand-offs do a full load). Added `GET /api/agents` and `GET /api/agents/[id]/activity`, which did not exist. Your place is kept for the network toggle, each chat's draft and scroll.
- **Step 3b:** `components/ds/skeletons.tsx`, a `loading.tsx` for every route, `agents/loading.tsx` deleted. A Storybook test renders each skeleton at 375, 768 and 1440px and fails on sideways scroll.
- **Step 3c:** the chat page no longer waits for `network(id)`, the panel loads it afterwards, the loader shows the question just sent, the route is prefetched when an assistant is picked with @.
- **Not built:** the review count and chats list intervals that belong to step 4 (chats) are not there yet; the global `/api/activity` feed has no reader so it has no hook.
- **Checks:** 622 unit tests, typecheck, lint, 60 Storybook tests (with the accessibility check) pass. Live: Home and a chat page checked signed in on the dev server, no console errors. Not checked live: approving, deleting, a real chat send, narrow-window resize.

## Checks and approvals

Each step is checked before the next starts. Nothing is committed until the owner has reviewed it.

**Checks**

- Unit tests (`vitest`):
    - the `Chats` store and API, including that one account can't read another's chats
    - the query hooks
    - the cache updates after actions
- A Storybook test that renders every skeleton at 375px, 768px and 1440px and fails if anything scrolls sideways.
- Storybook stories for the past-chats panel, a formatted answer and each loading state.
- Searches confirm there is no `font-serif`, no `text-[…]` size, no `font-bold` and no `router.refresh()` left.
- Typecheck, lint and the full test suite.
- Before and after timings from step 2.
- A signed-in pass on live: open old chats, start a new chat, collapse the panel, resize the window.
- Never run `build:studio` while `next dev` is running; it breaks dev.

**Needs owner approval**

- [x] Go-ahead for steps 1–3
- [ ] Review of steps 1–3 before steps 4–6
- [ ] Sending a real chat message on live, because it spends assistant credit (otherwise test in preview mode)
- [ ] Commit, after review
