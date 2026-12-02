// P1.2-P1.8 (docs/DEVELOPER_PORTAL_PLAN.md): the sealed secrets, the password, the n8n account client against a fake
// n8n, and the setup steps with every way they can stop half way.
import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PasswordResetError, N8N_CREDENTIAL_NAME, N8N_KEY_NAME, readPassword, removeDeveloperN8n, resetPassword, setupDeveloperN8n, n8nFirstName, type DeveloperSetupDeps } from '../lib/developer-setup';
import { createN8nAccounts, SERVER_BROWSER_ID } from '../lib/n8n/accounts';
import { N8nError } from '../lib/n8n/rest';
import { generatePassword, isAcceptablePassword, PASSWORD_LENGTH } from '../lib/password';
import { openSecret, sealSecret, validSecretsKey } from '../lib/secrets';
import type { StudioSession } from '../lib/session-cookie';
import { createStore, type Store } from '../lib/store';
import { FakeGateway } from './helpers/fakeGateway';
import { FakeN8nAccounts } from './helpers/fakeN8nAccounts';

const KEY = randomBytes(32).toString('hex');

describe('sealed secrets (P1.2)', () => {
  it('round-trips, and a fresh IV makes every seal different', () => {
    const a = sealSecret('hunter2', KEY, 'p', 'user-1');
    const b = sealSecret('hunter2', KEY, 'p', 'user-1');
    expect(a).not.toBe(b);
    expect(openSecret(a, KEY, 'p', 'user-1')).toBe('hunter2');
    expect(a).not.toContain('hunter2');
  });

  it('refuses a tampered value, another purpose, another owner and another key', () => {
    const sealed = sealSecret('hunter2', KEY, 'p', 'user-1');
    const [iv, tag, body] = sealed.split('.') as [string, string, string];
    expect(openSecret(`${iv}.${tag}.${Buffer.from('x').toString('base64url')}`, KEY, 'p', 'user-1')).toBeNull();
    expect(openSecret(sealed, KEY, 'other', 'user-1')).toBeNull();
    expect(openSecret(sealed, KEY, 'p', 'user-2')).toBeNull();
    expect(openSecret(sealed, randomBytes(32).toString('hex'), 'p', 'user-1')).toBeNull();
    expect(openSecret('not-sealed', KEY, 'p')).toBeNull();
    expect(openSecret(`${iv}.${tag}`, KEY, 'p', 'user-1')).toBeNull();
    expect(body.length).toBeGreaterThan(0);
  });

  it('wants a 64 character hex key', () => {
    expect(validSecretsKey(KEY)).toBe(true);
    for (const bad of [undefined, '', 'abc', 'z'.repeat(64), KEY.slice(1)]) expect(validSecretsKey(bad)).toBe(false);
    expect(() => sealSecret('x', 'short', 'p')).toThrow(/64 hex/);
  });
});

describe('the n8n password (P1.5)', () => {
  it('is 20 characters that n8n accepts, with no look-alike characters', () => {
    for (let i = 0; i < 500; i++) {
      const p = generatePassword();
      expect(p).toHaveLength(PASSWORD_LENGTH);
      expect(isAcceptablePassword(p)).toBe(true);
      expect(p).not.toMatch(/[0O1lI]/);
    }
  });

  it('is different every time', () => {
    expect(new Set(Array.from({ length: 200 }, () => generatePassword())).size).toBe(200);
  });
});

describe('n8nFirstName', () => {
  it('keeps what n8n accepts and falls back to a neutral name', () => {
    expect(n8nFirstName('Maya Rao')).toBe('Maya Rao');
    expect(n8nFirstName("Zoë O'Neil-Smith")).toBe("Zoë O'Neil-Smith");
    expect(n8nFirstName('<script>alert(1)</script> http://x.y')).not.toMatch(/[<>/:]/);
    expect(n8nFirstName('a'.repeat(80))).toHaveLength(32);
    expect(n8nFirstName('###')).toBe('Zynd');
    expect(n8nFirstName('')).toBe('Zynd');
  });
});

describe('the n8n accounts client (P1.4)', () => {
  type Reply = { status?: number; body?: unknown; cookies?: string[] };
  const calls: { url: string; method: string; headers: Record<string, string>; body: unknown }[] = [];
  const fakeFetch = (replies: Reply[]): typeof fetch =>
    (async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), method: init?.method ?? 'GET', headers: (init?.headers ?? {}) as Record<string, string>, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const r = replies.shift() ?? { status: 500 };
      const headers = new Headers();
      for (const c of r.cookies ?? []) headers.append('set-cookie', c);
      return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status ?? 200, headers });
    }) as typeof fetch;
  beforeEach(() => void (calls.length = 0));

  const cfg = { baseUrl: 'http://n8n:5678/', apiKey: 'owner-key' };

  it('invites through the public API with the owner key and reads the token from the link', async () => {
    const n8n = createN8nAccounts(cfg, fakeFetch([{ body: [{ user: { id: 'u1', email: 'a@b.c', inviteAcceptUrl: 'http://localhost:5678/signup?inviterId=1&token=tok.en.123' }, error: '' }] }]));
    expect(await n8n.invite('a@b.c')).toEqual({ id: 'u1', token: 'tok.en.123' });
    expect(calls[0]).toMatchObject({ url: 'http://n8n:5678/api/v1/users', method: 'POST', body: [{ email: 'a@b.c', role: 'global:member' }] });
    expect(calls[0]?.headers['X-N8N-API-KEY']).toBe('owner-key');
  });

  it('reads an empty answer as "this email already has an account"', async () => {
    expect(await createN8nAccounts(cfg, fakeFetch([{ body: [] }])).invite('a@b.c')).toBeNull();
  });

  it('accepts an invitation with the password in the body only', async () => {
    await createN8nAccounts(cfg, fakeFetch([{ body: { data: {} } }])).accept('tok', { firstName: 'A', lastName: 'B' }, 'Secret-pass-1');
    expect(calls[0]).toMatchObject({ url: 'http://n8n:5678/rest/invitations/accept', method: 'POST', body: { token: 'tok', password: 'Secret-pass-1' } });
    expect(calls[0]?.url).not.toContain('Secret');
    expect(calls[0]?.headers['browser-id']).toBe(SERVER_BROWSER_ID);
  });

  it('signs in and returns the session cookie; says 401 for a wrong password and 429 for the rate limit', async () => {
    const ok = createN8nAccounts(cfg, fakeFetch([{ body: { data: {} }, cookies: ['n8n-auth=abc.def.ghi; Path=/; HttpOnly'] }]));
    expect(await ok.signIn('a@b.c', 'pw')).toEqual({ cookie: 'abc.def.ghi' });
    await expect(createN8nAccounts(cfg, fakeFetch([{ status: 401, body: { message: 'Wrong username or password' } }])).signIn('a@b.c', 'bad')).rejects.toMatchObject({ status: 401 });
    await expect(createN8nAccounts(cfg, fakeFetch([{ status: 429 }])).signIn('a@b.c', 'pw')).rejects.toMatchObject({ status: 429 });
    await expect(createN8nAccounts(cfg, fakeFetch([{ body: {} }])).signIn('a@b.c', 'pw')).rejects.toMatchObject({ status: 502 });
  });

  it('creates a credential with the member cookie and the same browser id', async () => {
    const n8n = createN8nAccounts(cfg, fakeFetch([{ body: { data: { id: 'c1' } } }]));
    expect(await n8n.createCredential({ cookie: 'abc' }, { name: 'Zynd', type: 'zyndApi', data: { apiKey: 'k' } })).toEqual({ id: 'c1' });
    expect(calls[0]?.headers).toMatchObject({ Cookie: 'n8n-auth=abc', 'browser-id': SERVER_BROWSER_ID });
  });

  it('finds a user by email, and treats 404 as "no such user"', async () => {
    expect(await createN8nAccounts(cfg, fakeFetch([{ body: { id: 'u1', isPending: true } }])).findUser('a+b@c.d')).toEqual({ id: 'u1', pending: true });
    expect(calls[0]?.url).toBe('http://n8n:5678/api/v1/users/a%2Bb%40c.d');
    expect(await createN8nAccounts(cfg, fakeFetch([{ status: 404, body: { message: 'not found' } }])).findUser('x@y.z')).toBeNull();
  });

  it('deletes by id after looking the email up, and does nothing when there is no user', async () => {
    await createN8nAccounts(cfg, fakeFetch([{ body: { id: 'u1' } }, { status: 204 }])).deleteUser('a@b.c');
    expect(calls.map((c) => `${c.method} ${c.url.replace('http://n8n:5678/api/v1', '')}`)).toEqual(['GET /users/a%40b.c', 'DELETE /users/u1']);
    calls.length = 0;
    await createN8nAccounts(cfg, fakeFetch([{ status: 404 }])).deleteUser('a@b.c');
    expect(calls).toHaveLength(1);
  });

  it('never puts a password in an error message', async () => {
    const err = await createN8nAccounts(cfg, fakeFetch([{ status: 400, body: { message: 'bad request\nSecret-pass-1' } }])).accept('t', { firstName: 'A', lastName: 'B' }, 'Secret-pass-1').catch((e: unknown) => e as Error);
    expect(String((err as Error).message)).not.toContain('Secret-pass-1');
  });

  it('says n8n could not be reached when the network fails', async () => {
    const down = (async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;
    await expect(createN8nAccounts(cfg, down).invite('a@b.c')).rejects.toMatchObject({ status: 502, message: 'n8n could not be reached' });
  });
});

const session: StudioSession = { uid: 'user-1', did: 'zns:dev:user-1', handle: 'maya-x7k2', name: 'Maya Rao', email: 'Maya@Example.com' };

let store: Store;
let gw: FakeGateway;
let n8n: FakeN8nAccounts;
let deps: DeveloperSetupDeps;

beforeEach(() => {
  store = createStore(':memory:', { log: { info: () => {} } });
  gw = new FakeGateway();
  n8n = new FakeN8nAccounts();
  deps = { store, gateway: gw, n8n, secretsKey: KEY, gatewayUrlForN8n: 'http://gateway:8080', spendCapUsd: '5', log: { info: () => {}, warn: () => {} } };
});
afterEach(() => store.close());

describe('the setup steps (P1.6)', () => {
  it('creates the account, a key and the credential, and keeps the password sealed', async () => {
    const row = await setupDeveloperN8n(deps, session);
    expect(row).toMatchObject({ state: 'ready', email: 'maya@example.com', failedStep: null });
    const member = n8n.members.get('maya@example.com');
    expect(member?.pending).toBe(false);
    expect(member?.credentials).toHaveLength(1);
    expect(member?.credentials[0]).toMatchObject({ name: N8N_CREDENTIAL_NAME, type: 'zyndApi' });
    expect(member?.credentials[0]?.data).toMatchObject({ apiUrl: 'http://gateway:8080' });
    expect(member?.credentials[0]?.data.apiKey).toBeTruthy();
    expect(gw.apiKeys.filter((k) => k.name === N8N_KEY_NAME)).toHaveLength(1);
    // The row never holds the password in the clear, and the reveal path opens it.
    expect(JSON.stringify(row)).not.toContain(member?.password as string);
    expect(readPassword(deps, session.uid)).toBe(member?.password);
    expect(store.activity.has(session.uid, 'dev_n8n_ready')).toBe(true);
  });

  it('is idempotent: a second run changes nothing', async () => {
    await setupDeveloperN8n(deps, session);
    const calls = n8n.calls.length;
    const keys = gw.apiKeys.length;
    expect((await setupDeveloperN8n(deps, session)).state).toBe('ready');
    expect(n8n.calls).toHaveLength(calls);
    expect(gw.apiKeys).toHaveLength(keys);
  });

  it('a double click runs the setup once', async () => {
    const [a, b] = await Promise.all([setupDeveloperN8n(deps, session), setupDeveloperN8n(deps, session)]);
    expect(a).toEqual(b);
    expect(n8n.calls.filter((c) => c.startsWith('invite'))).toHaveLength(1);
  });

  it('leaves an account it did not create alone: no password, no credential', async () => {
    n8n.external.add('maya@example.com');
    const row = await setupDeveloperN8n(deps, session);
    expect(row).toMatchObject({ state: 'linked_external', passwordEnc: null, credentialId: null });
    expect(readPassword(deps, session.uid)).toBeNull();
    expect(n8n.calls).toEqual(['invite maya@example.com']);
    expect(gw.apiKeys).toHaveLength(0);
  });

  it('treats the same email in another case as the same account', async () => {
    n8n.external.add('maya@example.com');
    expect((await setupDeveloperN8n(deps, { ...session, email: 'MAYA@EXAMPLE.COM' })).state).toBe('linked_external');
  });

  it('refuses to start without a secrets key, and without an email', async () => {
    await expect(setupDeveloperN8n({ ...deps, secretsKey: '' }, session)).rejects.toMatchObject({ step: 'config' });
    await expect(setupDeveloperN8n(deps, { ...session, uid: 'u2', email: '  ' })).rejects.toMatchObject({ step: 'account' });
    expect(store.developerN8n.get('u2')).toBeNull();
  });

  it('an invitation that fails leaves a failed row, and "try again" finishes', async () => {
    n8n.failNext.invite = new N8nError('n8n could not be reached', 502);
    await expect(setupDeveloperN8n(deps, session)).rejects.toMatchObject({ step: 'account', busy: false });
    expect(store.developerN8n.get(session.uid)).toMatchObject({ state: 'failed', failedStep: 'account' });
    expect((await setupDeveloperN8n(deps, session)).state).toBe('ready');
  });

  it('stopping between storing the password and accepting is resumed with the same password', async () => {
    n8n.failNext.accept = new N8nError('n8n could not be reached', 502);
    await expect(setupDeveloperN8n(deps, session)).rejects.toMatchObject({ step: 'account' });
    const stored = readPasswordRaw();
    expect(stored).toBeTruthy();
    expect((await setupDeveloperN8n(deps, session)).state).toBe('ready');
    expect(n8n.members.get('maya@example.com')?.password).toBe(stored);
  });

  it('after the account was accepted but the row was not updated, it signs in with the stored password instead of inviting again', async () => {
    n8n.failNext.createCredential = new N8nError('n8n could not be reached', 502);
    await expect(setupDeveloperN8n(deps, session)).rejects.toMatchObject({ step: 'credential' });
    const invites = n8n.calls.filter((c) => c.startsWith('invite')).length;
    await setupDeveloperN8n(deps, session);
    expect(n8n.calls.filter((c) => c.startsWith('invite'))).toHaveLength(invites);
    expect(n8n.members.get('maya@example.com')?.credentials).toHaveLength(1);
  });

  it('a failed credential revokes the key it made, so no key nobody can read is left', async () => {
    n8n.failNext.createCredential = new N8nError('n8n is down', 502);
    await expect(setupDeveloperN8n(deps, session)).rejects.toMatchObject({ step: 'credential' });
    expect(gw.apiKeys.every((k) => k.revokedAt)).toBe(true);
    expect(store.developerN8n.get(session.uid)?.gatewayKeyId).toBeNull();
  });

  it('a Gateway failure is the key step', async () => {
    gw.keysFail = true;
    await expect(setupDeveloperN8n(deps, session)).rejects.toMatchObject({ step: 'key' });
    expect(store.developerN8n.get(session.uid)).toMatchObject({ state: 'failed', failedStep: 'key', credentialId: null });
  });

  it('says "busy" when n8n is rate limiting sign-ins', async () => {
    n8n.failNext.signIn = new N8nError('limited', 429);
    await expect(setupDeveloperN8n(deps, session)).rejects.toMatchObject({ step: 'credential', busy: true });
  });

  it('keeps one person\'s account out of another\'s row', async () => {
    await setupDeveloperN8n(deps, session);
    const other: StudioSession = { uid: 'user-2', did: 'zns:dev:user-2', handle: 'sam-x7k2', name: 'Sam', email: 'sam@example.com' };
    await setupDeveloperN8n(deps, other);
    expect(readPassword(deps, 'user-1')).not.toBe(readPassword(deps, 'user-2'));
    // A sealed password for one person does not open for another, even with the same key.
    const mine = store.developerN8n.get('user-1')?.passwordEnc as string;
    expect(openSecret(mine, KEY, 'developer-n8n-password', 'user-2')).toBeNull();
  });

  const readPasswordRaw = () => {
    const enc = store.developerN8n.get(session.uid)?.passwordEnc;
    return enc ? openSecret(enc, KEY, 'developer-n8n-password', session.uid) : null;
  };
});

describe('reading and resetting the password', () => {
  it('shows nothing until the account is ready', () => {
    expect(readPassword(deps, session.uid)).toBeNull();
    store.developerN8n.ensure(session.uid, 'maya@example.com');
    expect(readPassword(deps, session.uid)).toBeNull();
  });

  it('a reset changes it in n8n and in Studio, and the old one stops working', async () => {
    await setupDeveloperN8n(deps, session);
    const old = readPassword(deps, session.uid) as string;
    const next = await resetPassword(deps, session.uid);
    expect(next).not.toBe(old);
    expect(isAcceptablePassword(next)).toBe(true);
    expect(readPassword(deps, session.uid)).toBe(next);
    expect(n8n.members.get('maya@example.com')?.password).toBe(next);
    await expect(n8n.signIn('maya@example.com', old)).rejects.toMatchObject({ status: 401 });
    expect(store.activity.has(session.uid, 'dev_n8n_password_reset')).toBe(true);
  });

  it('keeps the stored password when n8n refuses the change', async () => {
    await setupDeveloperN8n(deps, session);
    const old = readPassword(deps, session.uid);
    n8n.failNext.changePassword = new N8nError('down', 502);
    await expect(resetPassword(deps, session.uid)).rejects.toMatchObject({ reason: 'unavailable' });
    expect(readPassword(deps, session.uid)).toBe(old);
  });

  it('says out-of-sync when the password was changed somewhere Studio does not control, and busy when n8n limits sign-ins', async () => {
    await setupDeveloperN8n(deps, session);
    (n8n.members.get('maya@example.com') as { password: string }).password = 'changed-elsewhere-1A';
    await expect(resetPassword(deps, session.uid)).rejects.toMatchObject({ reason: 'out-of-sync' });
    n8n.failNext.changePassword = new N8nError('limited', 429);
    await expect(resetPassword(deps, session.uid)).rejects.toMatchObject({ reason: 'busy' });
  });

  it('has nothing to reset for a linked or missing account', async () => {
    await expect(resetPassword(deps, 'nobody')).rejects.toBeInstanceOf(PasswordResetError);
    n8n.external.add('maya@example.com');
    await setupDeveloperN8n(deps, session);
    await expect(resetPassword(deps, session.uid)).rejects.toMatchObject({ reason: 'none' });
  });
});

describe('taking a developer off n8n (P1.8)', () => {
  it('deletes the n8n user, revokes the key and forgets the row', async () => {
    await setupDeveloperN8n(deps, session);
    await removeDeveloperN8n(deps, session);
    expect(n8n.members.has('maya@example.com')).toBe(false);
    expect(gw.apiKeys.every((k) => k.revokedAt)).toBe(true);
    expect(store.developerN8n.get(session.uid)).toBeNull();
  });

  it('never deletes an n8n account Studio did not create', async () => {
    n8n.external.add('maya@example.com');
    n8n.members.set('maya@example.com', { id: 'theirs', email: 'maya@example.com', password: 'x', pending: false, token: null, credentials: [] });
    await setupDeveloperN8n(deps, session);
    await removeDeveloperN8n(deps, session);
    expect(n8n.members.has('maya@example.com')).toBe(true);
    expect(store.developerN8n.get(session.uid)).toBeNull();
  });

  it('is fine when there is nothing to remove', async () => {
    await expect(removeDeveloperN8n(deps, session)).resolves.toBeUndefined();
  });
});
