# Zynd Studio — Restyle plan (26 November 2026)

**Status:** built (26 November 2026), uncommitted on `studio-mvp`, on top of the earlier uncommitted work (voice typing, thinking orb, sample analytics). The R0 checkpoint commit was skipped on the owner's instruction ("implement this before this commit"). The new dependencies are installed (Hugeicons free, Instrument Serif) and `lucide-react` is removed. Both open questions were answered by going ahead: the real activity feed leaves the UI (still recorded, `/api/activity` stays).

Checked: typecheck, lint and 580 tests pass (including `test/restyle-guard.test.ts`). The Home composer, Overview and shell were looked at in Storybook at desktop width. **Not yet checked in a live signed-in session:** the real Home page, Chat-mode shortcut cards and recent conversations, the toolbar menus, the Chat/Overview switch animation, the 1024 / 390px layouts, and the rest-of-app pages (R7) beyond the mechanical colour and icon sweep. Storybook a11y run and screenshots (R9) are also still to do.

Built differently from the plan:
- Icons: `components/icons.tsx` exports the familiar glyph names (`Home`, `Trash2`, `Loader2`…) backed by Hugeicons, so call sites only changed their import path.
- Lavender aliases were deleted straight away rather than kept during the sweep (`bg-muted` / `bg-track` instead).
- The `/chat` composer keeps its expanding behaviour but is no longer a pill.

The guided experience (P0–P11 in [STUDIO_PLAN.md](../STUDIO_PLAN.md#guided-experience-phase-status-26-november-2026)) is built. Its look came from the "Prodify" reference:
- a lavender canvas;
- purple for every button, active row, focus ring and badge;
- gradient "AI" pills;
- pill buttons and 20px cards;
- sparkle icons.

The owner finds it "kiddish". This restyle makes Studio read as a calm, professional AI assistant builder. Most of the screen is neutral; colour is kept for charts, status and small markers.

Inspiration: an "AI operations dashboard" text spec the owner supplied:
- a near-white canvas and slightly darker sidebar;
- black primary buttons;
- an Instrument Serif headline;
- Chat and Overview modes on Home;
- restrained data visualisation and staggered reveal motion.

Studio keeps its own content, words and data.

## Owner decisions

| Topic | Decision |
| --- | --- |
| Accent | Black and neutral. Violet only in charts, the AI orb and small markers. No gradient buttons. |
| Wording | Keep "assistant" (not "agent"). |
| Home | One page with a **Chat / Overview** switch at the top left and a live-assistants badge at the top right. |
| Analytics | The Analytics nav item and page go away; its content moves into Overview. `/activity` redirects to `/home?view=overview`. |
| Ask | The sidebar "Ask" item goes away. `/chat` and `/chat/[id]` keep working (reached from Home). |
| Today's Home cards | Needs your review, Your assistants, Balance: all move to Overview. Next steps is replaced by the Chat-mode shortcut cards. |
| Overview data | KPIs, charts, insights and the activity log use **hardcoded sample data**, labelled "Sample data". Review, assistants and balance stay real. |
| Icons | Switch to **Hugeicons** (free set). Remove `lucide-react`, the `Star4` sparkle and coloured icon tiles. |
| Shell extras | Yes: slim top toolbar, live-assistants badge. No: sidebar ⌘K search, collapsible rail. |
| Motion | Subtle, website timing (settles in about 1 s). Reduced motion shows final states. No demo/presentation layer. |

## Structure

### Sidebar
- The logo at the top.
- **Workspace:** Home, Needs review (with count).
- **Assistants:** your list (violet, cyan and gold markers) and "+ Create".
- **Bottom:** Settings and the account card (passport menu, sign out).
- The share promo becomes a white outlined card with a black button.
- `/chat/*` highlights Home.

### Top toolbar (every app page, about 64px, sticky, hairline)
- **Left:** an outlined "+ New assistant" button (`/agents/new`).
- **Right:** a review bell with the open count (`/review`) and an overflow menu (passport, settings, sign out).
- No Upgrade or Share buttons.
- On narrow screens it merges with the existing mobile bar (menu, logo, bell).

### Home
- **Under the toolbar:**
  - Left: the Chat / Overview segmented switch (grey track, sliding white raised pill).
  - Right: the live badge ("Live · 2": mint dot, thin green border, count chip). It counts published, ready assistants; with zero it shows a grey dot reading "None live yet".
- **URL:** `/home` (Chat, the default) and `/home?view=overview`, so back, refresh and links work.
- **Rendering:** the server renders both modes once. Switching only shows or hides them, with no refetch.

#### Chat mode (centred column, about 780px)
1. A small "Hello, {name}", then the serif headline "How can I help you today?" (Instrument Serif, about 48px, solid colour).
2. **Composer, two layers.**
   - The pale top bar holds the assistant picker and the "Type @" hint.
   - The white input card holds the thinking orb, a faint dotted texture to the right, the mic and a black send button.
   - Sending works as today: it opens `/chat/[id]`.
3. **Three shortcut cards:**
   - Review drafts (the footer shows the count);
   - Create an assistant;
   - Verify identity (opens the passport).
   
   Each card has a white title area, a tinted footer with an action and an arrow, and a small geometric mark in gold, cyan or violet. A card shows a ✓ when its step is done. The cards replace the header pills and Next steps.
4. **Recent conversations.** A light timeline: a thin connector, coloured dots, the last question asked, and the assistant name or time on the right.
   - It is built from the browser-stored threads (`studio.chat.<id>`).
   - Turns gain an optional timestamp from now on; older threads show no time.
   - Rows open `/chat/[id]`.
5. The floating AI button is removed.

#### Overview mode (full width)
1. **Three KPI cards** (sample, last 30 days):
   - **Assistant runs:** violet accent and a two-tone bar.
   - **Success rate:** cyan accent and a segmented bar with a marker.
   - **Total spend:** gold accent, a green sparkline with a fading area, and a change badge.
2. **Two panels:**
   - **Insights** (sample): faint dotted background, two or three short lines, a time-saved callout, small circles for your assistants.
   - **Performance:** three columns (runs, spend, cost per run) split by dashed dividers, with a value, a change and a coloured bar along each baseline. The 7 / 30 / 90-day control is in the header, and a compact trend chart sits below.
3. **Real cards:**
   - Needs your review.
   - Your assistants, with your balance.
4. **Activity log** (sample rows, full width): shaded header and fine grid lines. Columns: time, assistant (coloured dot), task, status chip (Done / Running / Waiting), duration, cost. It scrolls sideways on narrow screens. The spec's checkbox and department columns are left out (nothing would use them).

The spend breakdown and per-assistant table from Analytics are retired; their sample data feeds Insights and the activity log.

**Side effect to confirm:** with sample rows in the log, the real activity feed (runs, reviews, uses by other businesses) no longer appears in the UI. It is still recorded (`store.activity`, `/api/activity`).

## Visual system

### Colour tokens (`app/globals.css`)

| Role | Value |
| --- | --- |
| Canvas, cards | `#FDFDFD` |
| Sidebar, secondary surfaces | `#F7F7F7` |
| Tracks (segmented control, composer toolbar, table header) | `#F5F5F5` |
| Borders, dividers | `#E2E5E8` |
| Text / muted text and icons | `#1C1C1C` / `#62656D` |
| Primary button, count badge | `#171717`, white text |
| Hover / selected | `#F5F5F5` hover; selected = white raised surface |
| Focus ring | neutral dark, clearly visible (contrast checked) |
| Violet (charts, markers) | `#6048ED` on `#E5E0FD` |
| Cyan | `#50CAFA` on `#E7EFFB` |
| Gold | `#EEB723` |
| Green / live | `#49D77E` on `#F0F9F4` |
| Running / held chip | amber ink on `#FBF5E4` |
| Pending / failed chip | rose ink on `#FCF2F3` |

- **Removed:** `--gradient-brand`, `--gradient-hero`, `--gradient-outline`, `--glow-ai`, the purple shadows and the purple faint grid.
- **Lavender names:** they stay as aliases to neutral values during the sweep and are deleted at the end.

### Shape, type, icons
- **Corners:** controls 10px, cards 12–14px. Buttons are no longer pills.
- **Depth:** cards are flat with a 1px border. Selected controls get a hairline border and a short, diffuse shadow.
- **Type:**
  - Inter stays.
  - **Instrument Serif** (`@fontsource/instrument-serif`) only for the Home headline and the `/chat` empty-state title.
  - Navigation 13–15px, card titles 15–17px, KPIs 32–38px with `tabular-nums`.
- **Icons:** `@hugeicons/react` and `@hugeicons/core-free-icons` behind one `<Icon>` wrapper (1.5px stroke, muted, 16–18px). The `ThinkingOrb` is the only "AI" flourish.

## Phases

| Phase | What | Exit check |
| --- | --- | --- |
| R0 | Checkpoint commit of the current uncommitted work (dictation, analytics dashboard, thinking-orbs, avatars) | Clean tree on `studio-mvp` (needs the owner's OK) |
| R1 | Tokens and fonts in `globals.css` (table above) | Every page renders neutral; contrast check passes for all text and ring pairs |
| R2 | Hugeicons: wrapper, swap about 60 icons in about 40 files (including shadcn primitives and Sonner), change `LucideIcon` prop types, remove `lucide-react` and `Star4` | No `lucide-react` import left; typecheck clean |
| R3 | Primitives: buttons (black, outline, ghost; no gradient variants; 140 ms hover, 0.98 press), badges (count, sample, status), segmented tabs with a sliding pill, inputs, dialog, sheet, popover, command | Storybook primitives stories updated |
| R4 | Shell: sidebar regroup, top toolbar, live badge, mobile bar | Navigation works at 1440 / 1024 / 390px |
| R5 | Home Chat mode: headline, two-layer composer, shortcut cards, recent conversations (optional turn timestamp in `chat-view`) | Sending from Home still opens the right thread, once |
| R6 | Home Overview mode: KPI, Insights, Performance and Activity-log components on the sample data; move Review, Assistants and Balance cards in; delete `analytics-dashboard.tsx`, `next-steps.tsx` and the `/activity` page (redirect); update nav copy | `/activity` redirects; both modes render from one request |
| R7 | Rest of the app: chat thread page (chooser chips, network graph uses the token violet), Needs review page and drawer, assistant pages (tabs, builder blueprint), publish dialog, share preview, settings, sign-in, welcome, name, developer, error and not-found pages | No purple or gradient left anywhere |
| R8 | Motion (below) | Settles in about 1 s; reduced motion shows final states |
| R9 | Guard test (fails on `lucide-react`, `brand-gradient`, `hero-gradient-text`, `lavender`, `variant="gradient"`, raw `violet-*`); copy test for new labels; DESIGN_SYSTEM.md, PRD §5 (nav) and DESIGN §15 updated; Storybook stories for both Home modes; tests, lint, typecheck, Storybook a11y; screenshots at 1440 / 1280 / 1024 / 390px | All green; the owner signs off the look |

R0–R4 come first so the owner can check the look before Home is rebuilt.

### Motion
- **Controls:** hover darkens the label or border (120–160 ms); press compresses to 98%; the switch pill slides in about 200 ms. The sidebar, toolbar and live badge stay still.
- **To Overview:**
  1. Chat fades out (about 180 ms, small upward shift).
  2. The KPI cards rise left to right, about 80 ms apart: the outline appears first, then the label, the value and the chart.
  3. Values count up from zero; the violet bar grows from the left; the cyan segments fill in turn; the sparkline draws left to right, then its area fills; the badges fade in last.
  4. The middle panels follow, with insight lines one at a time.
  5. Then the activity-log frame, its header, and rows top to bottom (about 30 ms apart, up to 8).
  
  Space is reserved, so the layout never jumps. The whole sequence settles in 0.9–1.3 s.
- **To Chat:** a soft crossfade: the headline first, then the composer, shortcut cards and recent conversations, in about 400 ms.
- **Reduced motion:** a short fade with values and charts in their final states.
- **Implementation:** CSS keyframes, a stagger index and one `useCountUp` hook. No animation library.

### Responsive
- **Sidebar:** below 1024px it becomes a drawer, as it is today.
- **Switch:** stays under the toolbar.
- **Cards:**
  - KPI and panel cards stack to two columns, then one.
  - Shortcut cards stack to one column.
- **Activity log:** scrolls sideways.
- **Focus:** tabs and icon buttons keep a visible focus.

## Before starting (resolved)
1. R0 checkpoint commit: skipped; the restyle sits on top of the uncommitted work.
2. OK for two new dependencies: Instrument Serif (OFL) and Hugeicons free (MIT).
3. Confirm that the real activity feed may leave the UI, or say where to keep it (for example, a small "Recent" list under the review card in Overview).

## Working notes
- Do not run `npm run build:studio` while `next dev -p 3100` is running: they share `.next`.
- The copy test bans technical words: sample task names must avoid them (for example "workflow", "tokens", "credentials").
- `api/activity` is an API route and stays; only the page goes.
