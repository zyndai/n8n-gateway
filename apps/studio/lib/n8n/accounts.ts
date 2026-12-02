// Accounts on the shared n8n for developers (docs/DEVELOPER_PORTAL_PLAN.md, P1.4). Checked on n8n 2.47.0 (Phase 0):
//   - the owner's API key (scopes user:create, user:list, user:read, user:delete) invites a member through the
//     public API and gets the invitation token back; no email is needed;
//   - POST /rest/invitations/accept {token, firstName, lastName, password} turns it into an account;
//   - POST /rest/login signs a member in (it is rate limited: 429 after a burst, so it is used only when it must be);
//   - a member creates credentials in their own project and changes their own password over REST.
// n8n's /rest routes are internal and can change between versions: everything that touches them is in this file.
// A password is only ever a request body. It is never put in a URL, a log line or an error message.
import { N8nError } from './rest';

export interface N8nAccountsConfig {
  /** Where Studio reaches n8n (inside the Docker network), no trailing slash. */
  baseUrl: string;
  /** The owner's API key. */
  apiKey: string;
}

/** The browser id n8n ties a session to. Studio's server uses one fixed id for the sessions it opens itself. */
export const SERVER_BROWSER_ID = 'zynd-studio-server';

export interface MemberSession {
  /** The `n8n-auth` cookie value. */
  cookie: string;
}

export interface Invited {
  id: string;
  /** The one-time invitation token. */
  token: string;
}

export interface N8nAccounts {
  /** Invites `email` as a member. Null when that email already has an active account (a member or the owner). A pending invitation is replaced with a fresh one. */
  invite(email: string): Promise<Invited | null>;
  /** Turns an invitation into an account with this password. */
  accept(token: string, name: { firstName: string; lastName: string }, password: string): Promise<void>;
  /** Signs in as the member. Throws N8nError with status 401 for a wrong password and 429 when n8n is rate limiting sign-ins. */
  signIn(email: string, password: string): Promise<MemberSession>;
  /** Creates a credential in the member's own project. */
  createCredential(session: MemberSession, body: { name: string; type: string; data: Record<string, string> }): Promise<{ id: string }>;
  /** Changes the member's own password, signing in with the current one. */
  changePassword(email: string, current: string, next: string): Promise<void>;
  /** The member's user id and whether they still have to accept, or null when there is no such user. */
  findUser(email: string): Promise<{ id: string; pending: boolean } | null>;
  /** Deletes the user and, with them, their workflows and credentials. Quietly succeeds when there is no such user. */
  deleteUser(email: string): Promise<void>;
}

const firstLine = (text: string): string | undefined => {
  try {
    const m = (JSON.parse(text) as { message?: unknown }).message;
    return typeof m === 'string' ? m.split('\n')[0]?.slice(0, 200) : undefined;
  } catch {
    return undefined;
  }
};

export function createN8nAccounts(cfg: N8nAccountsConfig, fetchImpl: typeof fetch = fetch): N8nAccounts {
  const base = cfg.baseUrl.replace(/\/+$/, '');

  async function send(url: string, init: { method: string; headers?: Record<string, string>; body?: unknown }): Promise<{ status: number; text: string; res: Response }> {
    let res: Response;
    try {
      res = await fetchImpl(url, {
        method: init.method,
        headers: { Accept: 'application/json', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new N8nError('n8n could not be reached', 502);
    }
    return { status: res.status, text: await res.text(), res };
  }

  /** A public API call as the owner. */
  const pub = async (method: string, path: string, body?: unknown) => {
    const out = await send(`${base}/api/v1${path}`, { method, headers: { 'X-N8N-API-KEY': cfg.apiKey }, body });
    return out;
  };
  const fail = (out: { status: number; text: string }, what: string): never => {
    throw new N8nError(firstLine(out.text) ?? `n8n answered ${out.status} to ${what}`, out.status);
  };
  const member = (session: MemberSession) => ({ Cookie: `n8n-auth=${session.cookie}`, 'browser-id': SERVER_BROWSER_ID });

  const api: N8nAccounts = {
    async invite(email) {
      const out = await pub('POST', '/users', [{ email, role: 'global:member' }]);
      if (out.status < 200 || out.status >= 300) return fail(out, 'the invitation');
      let list: unknown;
      try {
        list = JSON.parse(out.text);
      } catch {
        throw new N8nError('n8n sent a reply that is not JSON', 502);
      }
      const item = (Array.isArray(list) ? list[0] : undefined) as { user?: { id?: unknown; inviteAcceptUrl?: unknown }; error?: unknown } | undefined;
      // An active account answers with an empty list: n8n will not invite an email it already knows.
      if (!item?.user || typeof item.user.inviteAcceptUrl !== 'string') {
        if (typeof item?.error === 'string' && item.error) throw new N8nError('n8n refused the invitation', 502);
        return null;
      }
      let token: string | null = null;
      try {
        token = new URL(item.user.inviteAcceptUrl).searchParams.get('token');
      } catch {
        /* handled below */
      }
      if (!token || typeof item.user.id !== 'string') throw new N8nError('n8n did not return an invitation token', 502);
      return { id: item.user.id, token };
    },

    async accept(token, name, password) {
      const out = await send(`${base}/rest/invitations/accept`, {
        method: 'POST',
        headers: { 'browser-id': SERVER_BROWSER_ID },
        body: { token, firstName: name.firstName, lastName: name.lastName, password },
      });
      if (out.status < 200 || out.status >= 300) fail(out, 'accepting the invitation');
    },

    async signIn(email, password) {
      const out = await send(`${base}/rest/login`, { method: 'POST', headers: { 'browser-id': SERVER_BROWSER_ID }, body: { emailOrLdapLoginId: email, password } });
      if (out.status === 429) throw new N8nError('n8n is limiting sign-ins for a moment', 429);
      if (out.status === 401 || out.status === 400) throw new N8nError('n8n did not accept the sign-in', 401);
      if (out.status < 200 || out.status >= 300) return fail(out, 'the sign-in');
      const cookie = out.res.headers
        .getSetCookie()
        .map((c) => /^n8n-auth=([^;]+)/.exec(c)?.[1])
        .find(Boolean);
      if (!cookie) throw new N8nError('n8n did not start a session', 502);
      return { cookie };
    },

    async createCredential(session, body) {
      const out = await send(`${base}/rest/credentials`, { method: 'POST', headers: member(session), body });
      if (out.status < 200 || out.status >= 300) return fail(out, 'creating the credential');
      let id: unknown;
      try {
        id = (JSON.parse(out.text) as { data?: { id?: unknown } }).data?.id;
      } catch {
        /* handled below */
      }
      if (typeof id !== 'string' || !id) throw new N8nError('n8n did not return the new credential', 502);
      return { id };
    },

    async changePassword(email, current, next) {
      const session = await api.signIn(email, current);
      const out = await send(`${base}/rest/me/password`, { method: 'PATCH', headers: member(session), body: { currentPassword: current, newPassword: next } });
      if (out.status < 200 || out.status >= 300) fail(out, 'changing the password');
    },

    async findUser(email) {
      // The public API takes an id or an email. A 404 means there is no such user.
      const out = await pub('GET', `/users/${encodeURIComponent(email)}`);
      if (out.status === 404) return null;
      if (out.status < 200 || out.status >= 300) return fail(out, 'looking the user up');
      try {
        const u = JSON.parse(out.text) as { id?: unknown; isPending?: unknown };
        return typeof u.id === 'string' ? { id: u.id, pending: u.isPending === true } : null;
      } catch {
        throw new N8nError('n8n sent a reply that is not JSON', 502);
      }
    },

    async deleteUser(email) {
      const found = await api.findUser(email);
      if (!found) return;
      const out = await pub('DELETE', `/users/${encodeURIComponent(found.id)}`);
      if (out.status !== 404 && (out.status < 200 || out.status >= 300)) fail(out, 'deleting the user');
    },
  };
  return api;
}
