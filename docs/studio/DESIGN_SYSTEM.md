# Zynd Studio — Design system

> **Restyle (26 November 2026):** the colour, gradient, radii, shell and icon sections below describe the earlier lavender look. The current look is in [RESTYLE.md](RESTYLE.md): neutral canvas, black primary buttons, violet/cyan/gold only for charts and markers, no gradients, 10px controls and 14px cards, Hugeicons via `components/icons.tsx`, Instrument Serif for the Home headline, a top toolbar, and Chat / Overview modes on Home.

26 November 2026 · for [PRD.md](PRD.md) and [DESIGN.md](DESIGN.md)
Code: `apps/studio/app/globals.css` (tokens) · `apps/studio/components/ui/*` (shadcn/ui, customised) · `apps/studio/components/ds/*` (Studio components) · Storybook: `npm run storybook -w apps/studio`

**Stack:**
- shadcn/ui on Radix primitives (the `radix-ui` package);
- Tailwind CSS 4 (`@theme inline` tokens);
- class-variance-authority for variants;
- Lucide React icons;
- cmdk for the @ picker;
- Storybook 9 (`@storybook/nextjs-vite`) with the a11y and vitest addons.

**Visual reference.** The owner's "Prodify" written spec. Studio takes **its look only**: canvas, cards, radii, pills, purple and mint, the document-style chat and gradient AI buttons. The content, names and features are Studio's. §7 lists what was deliberately left out.

---

## 1. Principles

1. **Restrained and spacious.**
   - White cards on a pale lavender canvas, with thin borders and minimal shadow.
   - Generous whitespace; one idea per card.
2. **One accent, one highlight.** Purple marks actions and focus; mint marks things that are fine, done or in progress. Gradients are rare and mean "AI": the Ask button, the floating button, the assistant avatar, the hero line.
3. **Plain words.**
   - Never say listing, wallet, workflow, token, entity, n8n, x402, hash or similar (§5).
   - Money is dollars.
   - IDs appear only as values inside a collapsed "evidence" list.
4. **Document-like conversation.** Chat is open text on the page, not bubbles. The person's words are large; the assistant's answer reads like a short document, with artifact cards for receipts and drafts.
5. **Honest states.** Every surface has explicit loading, empty, error, unavailable and sample states. A sample is always marked; an outage is never shown as zero or as "failed".
6. **Accessible by default.**
   - WCAG AA contrast and visible focus rings.
   - Every control works from the keyboard; icons have labels.
   - Motion is subtle and turns off under `prefers-reduced-motion`.

## 2. Tokens

Tokens are CSS variables on `:root` in `globals.css`, exposed to Tailwind through `@theme inline`. The existing shadcn variable names are kept, so the stock components pick up the new values. The theme is light only (no dark mode in this delivery). Each colour is set in hex for traceability to the reference.

### 2.1 Colour

| Token | Value | Use |
| --- | --- | --- |
| `--canvas` (also `--background`) | `#F8F8FF` | Page background |
| `--surface` (also `--card`, `--popover`, `--sidebar`) | `#FFFFFF` | Cards, sidebar, composer, popovers |
| `--foreground` | `#16151C` | Main text |
| `--muted-foreground` | `#6B6B7B` | Secondary text, column headers, subtitles |
| `--border` (also `--input`) | `#E9E9EF` | Hairlines and card borders |
| `--primary` | `#7861DC` | Filled buttons, active nav icon, selected states, links on white |
| `--primary-strong` | `#6A52D0` | Purple **text** on tinted backgrounds, and hover on primary |
| `--primary-foreground` | `#FFFFFF` | Text on primary |
| `--lavender-soft` (also `--accent`, `--secondary`) | `#F1EEFC` | Active nav pill, soft buttons, meeting-style panels, chips |
| `--lavender-softer` | `#F6F4FE` | Hover on white, the faint grid |
| `--mint` | `#49CFC3` | Mint **fills and marks**: progress, check circles, square markers, gradient stop. **Never text.** |
| `--mint-soft` | `#E6F8F6` | Mint badge background |
| `--mint-ink` | `#0F766E` | Mint **text** (on white or `--mint-soft`) |
| `--indigo` | `#5B6CF0` | Assistant marker colour 2 |
| `--teal` | `#2BB3A8` | Assistant marker colour 3 |
| `--pink-soft` / `--pink-ink` | `#FDECF2` / `#B4235A` | "Needs you" badge; urgent text |
| `--orange-soft` / `--orange-ink` | `#FEF3E2` / `#B45309` | "Held" or paused badge |
| `--grey-soft` / `--grey-ink` | `#F1F1F4` / `#52525B` | "Done" or draft badge |
| `--danger` (also `--destructive`) | `#C2410C` | Destructive actions, error text |
| `--ring` | `#7861DC` | Focus ring (2px, offset 2px, on white or canvas) |

**Measured contrast (WCAG 2.x):**

| Pair | Ratio | Allowed for |
| --- | --- | --- |
| White on `#7861DC` | 4.62 : 1 | Normal text (AA) |
| `#7861DC` on white | 4.62 : 1 | Normal text (AA) |
| `#7861DC` on canvas `#F8F8FF` | 4.37 : 1 | Large or bold text and icons only; use `--primary-strong` for small text |
| `#7861DC` on `#F1EEFC` | 4.05 : 1 | Icons only; use `--primary-strong` (5.6 : 1 on white) for text |
| `#49CFC3` on white | 1.91 : 1 | **Never text** (fills and marks only) |
| `#0F766E` on `#E6F8F6` | 4.98 : 1 | Mint badge text |
| `#16151C` on canvas | 17.15 : 1 | Body text |
| `#6B6B7B` on white / canvas | 5.23 / 4.95 : 1 | Secondary text |
| `#B4235A` on `#FDECF2` | 5.54 : 1 | Badge |
| `#B45309` on `#FEF3E2` | 4.58 : 1 | Badge |
| `#52525B` on `#F1F1F4` | 6.86 : 1 | Badge |
| `#E9E9EF` on white | 1.21 : 1 | Decorative borders only; never the only signal of a control's boundary when focused |

### 2.2 Gradients

| Token | Value | Use |
| --- | --- | --- |
| `--gradient-brand` | `linear-gradient(135deg, #7861DC 0%, #9B87F0 60%, #C9BDF8 100%)` | The **Ask an assistant** pill, floating AI button, share card, assistant avatar |
| `--gradient-hero` | `linear-gradient(90deg, #1A9488 0%, #4F7FE6 45%, #7861DC 100%)` | The **How can I help you today?** text (`background-clip: text`). The reference's mint (#49CFC3) is only 1.81:1 on the canvas, so the stops are darkened: 3.52 / 3.60 / 4.37 : 1, all ≥ 3:1 for large text. |
| `--gradient-outline` | `linear-gradient(90deg, #49CFC3, #7861DC)` | 1px outline on secondary header pills (a padding-box/border-box double background) |
| `--glow-ai` | `0 8px 24px -6px rgb(120 97 220 / .45), 0 0 0 6px rgb(73 207 195 / .10)` | Floating AI button, assistant avatar |

### 2.3 Typography

- **Family:** Inter Variable (already self-hosted through `@fontsource-variable/inter`). Headings use `letter-spacing: -0.02em`; body text `-0.01em`.

| Token | Size / line | Weight | Use |
| --- | --- | --- | --- |
| `text-display` | 40 / 48 | 700 | Home greeting ("Hello, Maya") |
| `text-hero` | 36 / 44 | 600 | Gradient line |
| `text-chat-user` | 27 / 38 | 500 | The person's message on the chat page |
| `text-doc-title` | 24 / 32 | 600 | Generated document title, page titles |
| `text-title` | 18 / 26 | 600 | Card titles ("Needs your review") |
| `text-chat-assistant` | 18 / 28 | 400 | Assistant answer |
| `text-body` | 15 / 22 | 400 | Default |
| `text-small` | 13 / 18 | 400–500 | Subtitles, table cells, meta |
| `text-micro` | 11 / 14 | 600, uppercase, 0.04em | Status badges ("NEEDS YOU") |

### 2.4 Space, radii, elevation, layout

- **Space:** a 4px grid. Common values are 8, 12, 16, 20, 24, 28 (column gap) and 36 (main padding).
- **Radii:** 8 (inputs inside cards, small tiles), 12 (menu items, nav pills), 18 (artifact cards, composer on narrow screens), **20 (cards, composer)**, `9999px` (pills, avatars, the send button).
- **Elevation:**

  | Token | Value | Use |
  | --- | --- | --- |
  | `shadow-hairline` | `0 1px 0 rgb(22 21 28 / .03)` | Cards |
  | `shadow-card-hover` | `0 4px 16px -8px rgb(22 21 28 / .10)` | Hover on clickable cards |
  | `shadow-composer` | `0 12px 40px -12px rgb(120 97 220 / .25)` | The chat composer |
  | `shadow-pill` | `0 6px 16px -6px rgb(120 97 220 / .45)` | The gradient Ask pill |

- **Layout:**

  | Element | Value |
  | --- | --- |
  | Sidebar | 270px fixed at ≥ 1024px, with a 1px right border |
  | Main padding | 36px (24px at < 1024px, 16px at < 640px) |
  | Home grid | two equal columns with a 28px gap at ≥ 1280px; one column below. Each column stacks its own cards, so there are no empty grid rows. |
  | Chat column | max 1060px, centred; the conversation starts about 125px from the top on desktop |
  | Breakpoints | 390 (phone), 640, 768, 1024 (sidebar becomes a sheet below this), 1280, 1440, 1680 (reference desktop) |

### 2.5 Iconography

- **Library:** Lucide React, outline, `strokeWidth` 1.75.
- **Sizes:** 18–20px in navigation and cards, 16px inside pills and table rows.
- **Colour:** icons in card headers use `--primary`.
- **Labels:** an icon-only button always has `aria-label` and a tooltip.
- **Four-point star:** the assistant tile icon is a custom SVG (`components/ds/icons/star4.tsx`), not Lucide.

### 2.6 Motion

| Token | Duration | Easing | Use |
| --- | --- | --- | --- |
| `motion-fast` | 120ms | `cubic-bezier(.2,.8,.2,1)` | Hover and press |
| `motion-base` | 200ms | same | Popovers, collapse and expand, drawer |
| `motion-reveal` | 600–1200ms total | linear per chunk | Streaming reveal of an answer |
| `caret-blink` | 1s steps | none | Typing caret |

Under `prefers-reduced-motion: reduce`: the reveal becomes instant, the caret is static, popovers only fade, and the network graph uses fades (as today).

## 3. Layout patterns

### 3.1 App shell (`AppShell`)

```
┌──────────────┬─────────────────────────────────────────────────────────────┐
│ ProfileSel ▾ │  main (canvas, padding 36)                                  │
│              │                                                             │
│ ⌂ Home       │                                                             │
│ ✦ Ask        │                                                             │
│ ☐ Needs rev 2│                                                             │
│ ◷ Activity   │                                                             │
│ ──────────── │                                                             │
│ Your assist. │                                                             │
│      [+Create]                                                             │
│ ■ Flight W.  │                                                             │
│ ■ Supplier c.│                                                             │
│              │                                                             │
│ ⚙ Settings   │                                                             │
│ ┌──────────┐ │                                                             │
│ │ ✦ zynd   │ │  (share card: only when a ready, unpublished assistant      │
│ │ Share …  │ │   exists)                                                   │
│ │[Preview] │ │                                                             │
│ └──────────┘ │                                                             │
└──────────────┴─────────────────────────────────────────────────────────────┘
```

Below 1024px the sidebar is a left **Sheet**, opened by a menu button in a slim top bar that shows the logo and the profile avatar.

### 3.2 Home

```
Wed, November 26
Hello, Maya
How can I help you today?  [✦ Ask an assistant] [Review drafts] [Create an assistant] [Verify identity]
┌ Ask composer: "Type @ to choose an assistant." ───────────────────────────── (↑) ┐
┌ Needs your review ─────────────┐   ┌ Your assistants ───────────────┐
│ ▾ NEEDS YOU • 1                │   │ [+ dashed]  Create an assistant│
│   Item        Assistant  When  │   │ [✦] Flight Watch  Ready • $1.95│
│   BA117 7 Jul Flight W.  Today │   │ [✦] Supplier check Paused …    │
│ ▸ HELD • 1    ▸ DONE • 3       │   └────────────────────────────────┘
└────────────────────────────────┘   ┌ Your balance ──────────────────┐
┌ Recent activity ───────────────┐   │ $12.50  Available to use in Zynd│
│ Flight check completed   $0.05 │   └────────────────────────────────┘
│ Flight Watch • Today 14:02     │   ┌ Next steps ────────────────────┐
└────────────────────────────────┘   │ ✓ Verify your passport …        │
                                     └────────────────────────────────┘          (✦) floating
```

### 3.3 Chat page

```
‹  Ask   · @Flight Watch ✓   [Show the network]

        (MR)  Is BA 117 on 7 July on time?                  ← 27px, document style
              ✎ ⧉
        (✦)   BA 117 London Heathrow → New York JFK is delayed 45 minutes …   ← 18px
              ┌ 📄 Flight status · AirnodeHub      ⓘ ⤓ ⋯ ┐
              │   Signed 14:02 · $0.05 from Flight Watch │
              └──────────────────────────────────────────┘
              ┌ ✉ Draft client update             ↗ 🗑 (✓)┐
              │   Waiting for your review                │
              └──────────────────────────────────────────┘
 ┌───────────────────────────────────────────────────────────────────────┐
 │ @  Type @ to choose an assistant                                  (↑) │   ← composer, fixed
 └───────────────────────────────────────────────────────────────────────┘
```

## 4. Components

Every component has Storybook stories for each listed state.

### 4.1 Customised shadcn/ui (`components/ui/*`)

| Component | Variants / changes | States |
| --- | --- | --- |
| **Button** | `primary` (filled purple), `gradient` (`--gradient-brand`, white text, sparkle slot, `shadow-pill`), `outline-gradient` (white fill, 1px mint→purple outline), `soft` (lavender), `ghost`, `destructive`, `link`. Sizes `sm` 32 / `md` 40 / `lg` 48; all pills; `icon` sizes 32 / 36 / 40 (round) | default, hover, active, focus-visible, disabled, loading (spinner, label kept) |
| **Card** | 20px radius, 1px border, `shadow-hairline`, padding 24 (20 on a phone); `CardHeader` takes `icon` (purple 20px), `title`, `actions` | default, interactive (hover lift), selected |
| **Badge** | `needs-you` (pink), `held` (orange), `done` (grey), `in-progress` (mint), `live` (mint), `draft` (grey), `paused` (orange), `sample` (dashed purple outline), `count` (purple pill) | none |
| **Dialog** | 20px radius, title 18/600, footer pills right-aligned | open, with form, destructive confirmation |
| **Sheet** (new) | `left` (mobile sidebar, 300px), `right` (review drawer, 480px, full width on a phone) | open or closed |
| **Popover** (new) | 16px radius, 1px border, `shadow-card-hover` | none |
| **Command** (new, cmdk) | Used inside Popover for the @ picker; rows 44px; a group heading | filtered, empty ("No assistants match"), disabled row with reason |
| **Dropdown menu** | 14px radius; items 36px with an icon slot | none |
| **Tooltip** (new) | Dark `#16151C`, 12px text | none |
| **Input / Textarea** | 12px radius, 44px tall, lavender focus ring | default, focus, invalid (danger text below), disabled |
| **Tabs** | Underline style on the assistant page: purple 2px indicator, 15px labels | none |
| **Avatar** | Initials on `--lavender-soft`; optional status dot (green verified, grey otherwise) | image, initials, with dot |
| **Skeleton** | `--lavender-softer` pulse, with radii matching what it stands in for | none |
| **Toast** (sonner) | White, 16px radius, icon by type, bottom-right (bottom-centre on a phone) | none |
| **Separator** | `--border` | none |

### 4.2 Studio components (`components/ds/*`)

**Shell**

| Component | Props (summary) | States / notes |
| --- | --- | --- |
| `AppShell` | `sidebar`, `children`, `topbar?` | desktop, or sheet below 1024px |
| `Sidebar` | `profile`, `nav[]`, `assistants[]`, `promo?` | none |
| `SidebarNavItem` | `href`, `icon`, `label`, `count?`, `active` | active (lavender pill, purple icon), hover, focus |
| `SidebarSection` | `title`, `action?` ("+ Create" soft pill) | none |
| `SidebarAssistantItem` | `name`, `marker: 'purple'\|'indigo'\|'teal'`, `readiness` | ready, paused (muted, dot), unfinished |
| `ProfileSelector` | `name`, `handle`, `passport: PassportState`, `onOpenPassport`, `onSignOut` | Claimed, Verified (green dot), Couldn't verify |
| `PromoCard` | `title`, `body`, `action` | Gradient background, white pill button |

**Page parts**

| Component | Props (summary) | States / notes |
| --- | --- | --- |
| `PageHeader` | `date`, `greeting`, `hero`, `actions[]` | Actions wrap below the hero under 1280px |
| `HeroGradientText` | `children`, `as` | Falls back to `--primary` when `background-clip` is unsupported |
| `FaintGrid` | `className` | A 24px square grid at 4% purple, masked to fade by 60% of the height |
| `SectionCard` | `icon`, `title`, `actions?`, `children` | loading, empty, error |
| `GroupedTable` | `groups: {id, label, tone, count, rows, defaultOpen}[]`, `columns[]`, `onRowClick`, `footerAction?` | collapsed, expanded, empty group |
| `ListRow` | `title`, `subtitle`, `meta?`, `tone?`, `onClick?` | default, interactive |
| `AssistantTile` | `name`, `subtitle`, `tone`, `href`, `onPassport` | ready, paused, unfinished, long name (2-line clamp) |
| `CreateTile` | `href`, `label` | Dashed 1.5px `--border`, plus icon in a dashed rounded square |
| `BalancePanel` | `amount: BalanceAmount`, `onRefresh` | ok, zero ($0.00), unavailable, loading, no wallet yet |
| `ChecklistCard` | `items: {label, done, href}[]` | all done (collapses to *You're all set*) |
| `EmptyState` | `icon`, `title`, `body`, `actions` | none |
| `SampleBadge` | `label?` (default "Sample") | Must appear on every sample surface (Storybook checks the sample stories) |
| `GradientAIButton` | Button `gradient` plus a sparkle icon | none |
| `FloatingAIButton` | `href` | 56px circle, `--gradient-brand`, `--glow-ai`, bottom-right 24px; hidden on the chat page |

**Identity**

| Component | Props (summary) | States / notes |
| --- | --- | --- |
| `PassportChip` | `state: 'claimed'\|'ready'\|'checking'\|'verified'\|'failed'\|'unavailable'\|'draft'` | Colour plus icon plus text, never colour alone |
| `PassportCard` | `subject`, `result?`, `onVerify` | All the states above; draft shows the Draft ID and *Publish to verify* |
| `EvidenceList` | `items: {label, value}[]` | Collapsed by default; values monospaced, copy button |

**Conversation**

| Component | Props (summary) | States / notes |
| --- | --- | --- |
| `ConversationColumn` | `children` | max 1060px; bottom padding = composer height + 48px |
| `UserMessage` | `text`, `avatar`, `onEdit`, `onCopy` | default, editing (inline textarea and Send/Cancel) |
| `AssistantMessage` | `assistant`, `status: 'thinking'\|'streaming'\|'done'\|'error'`, `step?`, `text`, `children` (artifacts) | thinking (step line and caret), streaming reveal, done, error (plain message and **Try again**) |
| `StreamingText` | `text`, `onDone` | Reveals by word chunks over ≤ 1.2s; instant under reduced motion |
| `TypingCaret` | none | none |
| `ArtifactCard` | `icon`, `title`, `subtitle?`, `actions: {icon, label, onClick, tone?}[]`, `onOpen?` | default, hover, approved (mint check filled), dismissed (muted) |
| `ChatComposer` | `value`, `onChange`, `onSend`, `target?`, `onPickTarget`, `disabled?`, `placeholder` | empty (grey send), typing (purple send), sending (spinner), no target (inline hint), disabled |
| `MentionPicker` | `assistants: {id, name, shortId, readiness, reason?}[]`, `onPick`, `query` | open, filtered, no match, disabled rows |
| `MentionChip` | `name`, `shortId?`, `onRemove` | Purple-soft pill |

### 4.3 Accessibility contract

- **`MentionPicker`**
  - Typing `@`: the message box stays a plain text box (a `<textarea>` may not take `role="combobox"`, and axe refuses it). It points at the highlighted option with `aria-activedescendant` and at the listbox with `aria-controls`, and has `aria-autocomplete="list"`. A polite live region says how many assistants match.
  - The **@** button opens a searchable list (cmdk) that takes focus and handles its own ARIA.
  - Keys: `↑`/`↓` move, `Enter`/`Tab` pick, `Esc` closes, and typing filters.
  - Disabled options stay listed with their reason.
- **`ChatComposer`:** Enter sends; Shift+Enter adds a new line. The send button's `aria-label` is "Send". A live region announces the answer once it is done.
- **`GroupedTable`:** each group header is a `<button aria-expanded>`. Rows are links or buttons, never only clickable `<tr>`.
- **Focus:** every interactive element shows a 2px `--ring` focus ring. The Sheet and Dialog trap focus and return it on close.
- **Status:** status is never shown by colour alone; badges have text and chips have icons.

## 5. Content rules

- **Copy lives in `lib/copy.ts`.** `test/copy.test.ts` fails on these words (case-insensitive): listing, entity, zns, workflow, node, webhook, n8n, x402, API key, wallet, aUSD, USDC, tx hash, heartbeat, inactive, MCP, JSON, gateway, credential, token, stack, exception, undefined, null.
- **Say:** "assistant" (not agent) in guided screens; "balance"; "Zynd ID"; "Draft ID"; "source"; "signed".
- **Money** is always dollars from `formatUsd` (`$0.00`, `$0.0500` below one cent). No token symbols.
- **Raw identifiers** (Zynd ID, network ID, key fingerprint) appear only as **values** inside `EvidenceList`, never in labels or sentences.
- **Samples** carry `SampleBadge` and sample-specific copy ("Sample reliability", "Sample purchase").
- **Errors** say what happened in plain words plus the next step ("Couldn't load right now — Refresh"). Never print an error's own message.

## 6. Storybook

- **Setup**
  - `.storybook/main.ts` uses `@storybook/nextjs-vite`, with stories from `components/**/*.stories.tsx`.
  - Addons: `@storybook/addon-a11y` (runs on every story), `@storybook/addon-docs`, `@storybook/addon-vitest`.
  - `.storybook/preview.tsx` imports `app/globals.css` and Inter, sets the canvas background, and sets the viewports 390 / 1024 / 1440 / 1680.
- **Scripts**
  - `npm run storybook -w apps/studio` (dev, port 6006).
  - `npm run build-storybook -w apps/studio`.
  - `npm run test-storybook -w apps/studio`, run by vitest in CI (`studio-ci.yml`).
- **Coverage**
  - One file per component, with a story per state (§4).
  - `Foundations/*` stories: colours with contrast, type scale, radii, shadows, gradients and icons.
  - `Pages/*` compositions: Home, Chat, Welcome and Name, built from sample data with no network.
- **Rule:** a new `ds` component needs stories before it is used on a page.

## 7. Left out of the reference, on purpose

| Reference element | Why it is not in Studio |
| --- | --- |
| Horizontal calendar strip and "Meeting with VP" panel, Google Meet pill | Studio has no calendar or meetings |
| "My Goals" with progress bars | No goals feature; Recent activity uses the list-row pattern instead |
| "Projects" grid and "My Projects" sidebar list | Replaced by **Your assistants** (tiles and sidebar list) |
| Invite people card | No teams; the gradient card is reused for *Share your assistant* |
| Paperclip in the composer | No attachments; replaced by an **@** button |
| Task priority and due-date columns | Replaced by Item, Assistant and When in **Needs your review** |
| Online indicator text, a profile switcher for several accounts | One account; the dot shows passport state |
| "Prodify" name, wordmark and sample people | Zynd Studio branding; the person's own name and handle |
| Browser chrome and window controls | Never part of the app |
