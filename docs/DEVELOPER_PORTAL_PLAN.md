# Developer portal: implementation plan

2 Dec 2026 · Status: **built and tested locally, uncommitted and not deployed.** Built steps are removed from this file; what is left is below. Operating notes are in [RUNBOOK.md](RUNBOOK.md#developer-portal).

## What we are building

People who choose **Developer** at `/welcome` get a developer portal inside Studio instead of the link to zynd.ai:

- **Same look as Studio** (tokens, Inter and JetBrains Mono, the `ds` sidebar, cards and tables). **No chat, no composer, no "build with AI", no guided story or tour.**
- **An API usage portal:** API keys, usage and spend, their agents (listings), calls, wallet, and API docs.
- **n8n access:** Studio creates an n8n account on `n8n-gateway.zynd.ai` with **the same email they signed in with** and a password Studio generates. The portal shows that password (reveal and copy) and an **Open n8n** button. They sign in to n8n themselves with that email and password. There is no n8n sign-up and no invitation email.
- Their n8n account already holds a **Zynd API credential** with a Gateway key, so the Zynd and Zynd Trigger nodes work on the first try.

Owner decisions this plan follows (2 Dec): real email (not an alias); the password is shown in the dashboard (no one-click sign-in for now); the live n8n instance `n8n-gateway.zynd.ai`, set through config so a separate instance can replace it later; Studio's theme.

## What the 2 Dec spike proved (n8n 2.47.0, no email set up)

- `POST /rest/invitations` as the owner, then `POST /rest/invitations/accept` with `{token, firstName, lastName, password}`, creates a working member account entirely from the server.
- A member sees only their own workflows, credentials and executions (403 on the owner's), and cannot invite users.
- **Leak:** `GET /rest/users` shows every account's name and email to any member, including the owner's. With real emails this must be closed at the proxy (N3.1) before the first outside developer is invited.
- A server-side `POST /rest/login` works. The session is tied to the `browser-id` header, which only matters for the one-click sign-in we are not building now (see "Later").

## What is left

- [ ] **Live check (T5.4).** One test developer on the live server, from Google sign-in through a call showing under Calls and Usage, also at 390 px. Studio's sign-in needs Supabase, so this cannot run locally.
- [ ] **Turn it on safely.** Put `scripts/deploy/nginx-n8n.conf` on the n8n host, run `scripts/deploy/check-n8n-proxy.sh https://n8n-gateway.zynd.ai` (must end "All rules hold"), give Studio's n8n key the `user:*` scopes, set `STUDIO_SECRETS_KEY`, then `DEVELOPER_N8N=1` (RUNBOOK, "Developer portal").
- [ ] **N3.5 network check.** Member workflows can reach anything on `zynd-n8n-net`: confirm n8n's Postgres, the Gateway's `/internal/v1` and `/metrics`, and Studio's internal routes each need a credential.
- [ ] **Commit** (nothing is committed yet).

## What was checked

- n8n 2.47.0 (Phase 0): the owner's API key (scopes `user:create`, `user:list`, `user:read`, `user:delete`) invites a member through the public API; `/rest/invitations/accept` creates the account; an active or owner email answers an empty list; a member can change their own password and create credentials in their own project; `/rest/login` is rate limited (429).
- Against n8n **with the Zynd nodes** (the repo's image): Studio's real setup creates the account and a `Zynd` credential of type `zyndApi` in the member's own project; sign-in, password reset and removal work.
- Through nginx with the real rules, in a browser as a member: the editor, credentials, executions and API settings work; the only refused request is the sidebar's silent `GET /rest/users`.
- Studio 1061 tests, Gateway 573 (with Postgres), typecheck and lint clean, 22 Storybook stories (accessibility, no sideways scroll at 375 px).

## Risks and what we do about them

- **Passwords Studio can read back.** They are stored encrypted, not hashed, because the portal shows them. Only the n8n password is stored this way, and only for an account on our own n8n. Reveal needs a click, is rate-limited and is recorded. Losing `STUDIO_SECRETS_KEY` means resetting every password (P2.3); it doesn't lock anyone out.
- **Real emails on a shared instance.** Closed by N3.1. Until N3.1 is live and checked (T5.4), developer provisioning stays behind a flag (`DEVELOPER_N8N=0`). With the flag off, the portal still works, just without the n8n account.
- **Shared instance.** Developers share n8n with every Studio agent. A runaway workflow slows everyone (N3.4 limits it) and member workflows can reach the Docker network (N3.5). Moving developers to a separate instance later is a `DEV_N8N_URL` change plus moving accounts.
- **n8n internal API.** Invitations, accepting them and password changes go through `/rest/*`, which n8n can change between versions. They live in one file (`accounts.ts`), with a test against the pinned version; re-run Phase 0 before any n8n upgrade.
- **Licence.** Outside developers building on an n8n we host may need n8n's Embed licence (Sustainable Use License). Get an answer before inviting outside developers; it doesn't block building.

## Decisions still open

- **D-P1** Developers get the default `AGENT_KEY_SPEND_CAP_USD` on their `n8n` key, and the starter credit? (Plan assumes the same cap and credit as guided users.)
- **D-P2** Is the Code node allowed for developers? (Plan assumes yes. In 2.x it runs in a task runner.)
- **D-P3** Publish `n8n-nodes-zynd` 0.1.0 to npm, so Docs can offer "use your own n8n" too?
- **D-P4** Can a person switch between Guided and Developer later? (Plan: no, as today.)

## Later (not in this plan)

- One-click sign-in to n8n from the portal (a sign-in bridge on the n8n domain; proved in the 2 Dec spike).
- A separate builders instance for developers.
- A read-only network directory in the portal.
