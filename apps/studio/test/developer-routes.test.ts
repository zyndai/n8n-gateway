// T5.2 (docs/DEVELOPER_PORTAL_PLAN.md): every /api/developer route against the real handlers. Only the session, the
// store and the Gateway are stood in for. The rule under test: only a finished developer gets in, and only to their own things.
import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeveloperSetupDeps } from '../lib/developer-setup';
import { setupDeveloperN8n } from '../lib/developer-setup';
import type { StudioSession } from '../lib/session-cookie';
import { createStore, type Store } from '../lib/store';
import { FakeGateway } from './helpers/fakeGateway';
import { FakeN8nAccounts } from './helpers/fakeN8nAccounts';

vi.mock('server-only', () => ({}));

const h = vi.hoisted(() => ({
  session: null as unknown,
  developers: new Set<string>(),
  guided: new Set<string>(),
  store: null as unknown,
  gw: null as unknown,
  deps: null as unknown,
}));

vi.mock('@/lib/session', () => ({
  getSession: async () => h.session,
  getSignedInUser: async () => null,
  isDeveloperDone: (uid: string) => h.developers.has(uid),
  isGuidedDone: (uid: string) => h.guided.has(uid),
}));
vi.mock('@/lib/data', () => ({ forgetAgents: () => {} }));
vi.mock('@/lib/store/server', () => ({ getStore: () => h.store }));
vi.mock('@/lib/developer-server', () => ({
  devApi: (s: StudioSession) => (h.gw as FakeGateway).as(s.did),
  developerSetupDeps: () => h.deps,
}));

import * as agentActivate from '../app/api/developer/agents/[id]/activate/route';
import * as agentDeactivate from '../app/api/developer/agents/[id]/deactivate/route';
import * as agentOne from '../app/api/developer/agents/[id]/route';
import * as agents from '../app/api/developer/agents/route';
import * as calls from '../app/api/developer/calls/route';
import * as keyOne from '../app/api/developer/keys/[id]/route';
import * as keyRotate from '../app/api/developer/keys/[id]/rotate/route';
import * as keys from '../app/api/developer/keys/route';
import * as n8nPassword from '../app/api/developer/n8n/password/route';
import * as n8nReset from '../app/api/developer/n8n/reset/route';
import * as n8nRoute from '../app/api/developer/n8n/route';
import * as usage from '../app/api/developer/usage/route';
import * as wallet from '../app/api/developer/wallet/route';

const KEY = randomBytes(32).toString('hex');
const maya: StudioSession = { uid: 'user-maya', did: 'zns:dev:maya', handle: 'maya-x7k2', name: 'Maya', email: 'maya@example.com' };
const sam: StudioSession = { uid: 'user-sam', did: 'zns:dev:sam', handle: 'sam-x7k2', name: 'Sam', email: 'sam@example.com' };

let store: Store;
let gw: FakeGateway;
let n8n: FakeN8nAccounts;
let deps: DeveloperSetupDeps;
const saved = { ...process.env };

beforeEach(() => {
  store = createStore(':memory:', { log: { info: () => {} } });
  gw = new FakeGateway();
  n8n = new FakeN8nAccounts();
  deps = { store, gateway: gw, n8n, secretsKey: KEY, gatewayUrlForN8n: 'http://gateway:8080', spendCapUsd: '5', log: { info: () => {}, warn: () => {} } };
  Object.assign(h, { store, gw, deps, session: maya, developers: new Set([maya.uid, sam.uid]), guided: new Set<string>() });
  process.env.DEVELOPER_N8N = '1';
  process.env.STUDIO_SECRETS_KEY = KEY;
  process.env.DEV_N8N_URL = 'https://n8n.example';
  delete process.env.STUDIO_PREVIEW;
  delete process.env.STUDIO_PUBLIC_URL;
});
afterEach(() => {
  store.close();
  process.env = { ...saved };
});

const ORIGIN = 'http://studio.test';
const get = (path: string) => new Request(`${ORIGIN}${path}`, { method: 'GET' });
const send = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, { method, headers: { origin: ORIGIN, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the tests read a few fields off whatever the route sent
const read = async (res: Response) => ({ status: res.status, body: (await res.json()) as Record<string, any>, cache: res.headers.get('cache-control') });

/** Every route, as a call that answers with a Response. */
const ROUTES: [string, () => Promise<Response>, 'read' | 'write'][] = [
  ['GET n8n', () => n8nRoute.GET(get('/api/developer/n8n')), 'read'],
  ['POST n8n', () => n8nRoute.POST(send('POST', '/api/developer/n8n', {})), 'write'],
  ['POST n8n/password', () => n8nPassword.POST(send('POST', '/api/developer/n8n/password', {})), 'write'],
  ['POST n8n/reset', () => n8nReset.POST(send('POST', '/api/developer/n8n/reset', {})), 'write'],
  ['GET keys', () => keys.GET(get('/api/developer/keys')), 'read'],
  ['POST keys', () => keys.POST(send('POST', '/api/developer/keys', { name: 'k' })), 'write'],
  ['DELETE keys/:id', () => keyOne.DELETE(send('DELETE', '/api/developer/keys/k1'), ctx('k1')), 'write'],
  ['POST keys/:id/rotate', () => keyRotate.POST(send('POST', '/api/developer/keys/k1/rotate', { graceHours: 24 }), ctx('k1')), 'write'],
  ['GET usage', () => usage.GET(get('/api/developer/usage')), 'read'],
  ['GET agents', () => agents.GET(get('/api/developer/agents')), 'read'],
  ['POST agents', () => agents.POST(send('POST', '/api/developer/agents', { name: 'a', summary: 'b' })), 'write'],
  ['PATCH agents/:id', () => agentOne.PATCH(send('PATCH', '/api/developer/agents/l1', { name: 'n' }), ctx('l1')), 'write'],
  ['DELETE agents/:id', () => agentOne.DELETE(send('DELETE', '/api/developer/agents/l1'), ctx('l1')), 'write'],
  ['POST agents/:id/activate', () => agentActivate.POST(send('POST', '/api/developer/agents/l1/activate', {}), ctx('l1')), 'write'],
  ['POST agents/:id/deactivate', () => agentDeactivate.POST(send('POST', '/api/developer/agents/l1/deactivate', {}), ctx('l1')), 'write'],
  ['GET calls', () => calls.GET(get('/api/developer/calls')), 'read'],
  ['GET wallet', () => wallet.GET(get('/api/developer/wallet')), 'read'],
];

describe('who gets in', () => {
  it.each(ROUTES)('%s refuses a signed-out visitor', async (_n, call) => {
    h.session = null;
    expect(await read(await call())).toMatchObject({ status: 401, body: { error: 'signed-out' } });
  });

  it.each(ROUTES)('%s refuses a guided account, even with a valid session', async (_n, call) => {
    h.developers = new Set();
    h.guided = new Set([maya.uid]);
    expect(await read(await call())).toMatchObject({ status: 403, body: { error: 'mode' } });
  });

  it.each(ROUTES)('%s refuses an unfinished developer account', async (_n, call) => {
    h.developers = new Set();
    expect(await read(await call())).toMatchObject({ status: 403, body: { error: 'mode' } });
  });

  it.each(ROUTES)('%s refuses everything in preview mode', async (_n, call) => {
    process.env.STUDIO_PREVIEW = '1';
    expect(await read(await call())).toMatchObject({ status: 403, body: { error: 'preview' } });
  });

  it('never touches the Gateway or n8n for someone who is refused', async () => {
    h.session = null;
    for (const [, call] of ROUTES) await call();
    expect(gw.developers).toEqual([]);
    expect(n8n.calls).toEqual([]);
  });

  it.each(ROUTES.filter(([, , kind]) => kind === 'write'))('%s refuses a request from another site', async (_n, call) => {
    // Rebuild the same call with a foreign origin by wrapping fetch-style: the guard reads the Origin header.
    const real = globalThis.Request;
    class Foreign extends real {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(input, { ...init, headers: { ...(init?.headers as Record<string, string>), origin: 'https://evil.test' } });
      }
    }
    globalThis.Request = Foreign;
    try {
      expect(await read(await call())).toMatchObject({ status: 403, body: { error: 'forbidden' } });
    } finally {
      globalThis.Request = real;
    }
  });

  it('refuses a write without a JSON body', async () => {
    const res = await keys.POST(new Request(`${ORIGIN}/api/developer/keys`, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'text/plain' }, body: 'name=k' }));
    expect(res.status).toBe(415);
  });

  it('never caches an answer', async () => {
    expect((await read(await keys.GET(get('/api/developer/keys')))).cache).toBe('no-store');
  });
});

describe('the n8n account', () => {
  it('reads "none" before setup, then sets up, then reads "ready" without the password', async () => {
    expect((await read(await n8nRoute.GET(get('/api/developer/n8n')))).body).toMatchObject({ state: 'none', email: 'maya@example.com', url: 'https://n8n.example' });
    const done = await read(await n8nRoute.POST(send('POST', '/api/developer/n8n', {})));
    expect(done).toMatchObject({ status: 200, body: { state: 'ready', hasCredential: true } });
    const view = await read(await n8nRoute.GET(get('/api/developer/n8n')));
    const actual = n8n.members.get('maya@example.com')?.password as string;
    expect(JSON.stringify(view.body)).not.toContain(actual);
    expect(Object.keys(view.body)).not.toContain('password');
    expect(n8n.members.get('maya@example.com')?.credentials).toHaveLength(1);
  });

  it('says off, and does nothing, when developer n8n accounts are not switched on', async () => {
    process.env.DEVELOPER_N8N = '0';
    expect((await read(await n8nRoute.GET(get('/api/developer/n8n')))).body.state).toBe('off');
    expect(await read(await n8nRoute.POST(send('POST', '/api/developer/n8n', {})))).toMatchObject({ status: 409, body: { error: 'off' } });
    expect(n8n.calls).toEqual([]);
  });

  it('a failed setup answers 502 with where it stopped, and a retry finishes', async () => {
    gw.keysFail = true;
    const failed = await read(await n8nRoute.POST(send('POST', '/api/developer/n8n', {})));
    expect(failed).toMatchObject({ status: 502, body: { error: 'unavailable', access: { state: 'failed', failedStep: 'key' } } });
    expect(JSON.stringify(failed.body)).not.toContain('keys down');
    gw.keysFail = false;
    expect((await read(await n8nRoute.POST(send('POST', '/api/developer/n8n', {})))).body.state).toBe('ready');
  });

  it('reveals the password only to its owner, records it, and does not cache it', async () => {
    await setupDeveloperN8n(deps, maya);
    const res = await read(await n8nPassword.POST(send('POST', '/api/developer/n8n/password', {})));
    expect(res).toMatchObject({ status: 200, cache: 'no-store' });
    expect(res.body.password).toBe(n8n.members.get('maya@example.com')?.password);
    expect(store.activity.count(maya.uid, 'dev_n8n_password_shown')).toBe(1);
    // Sam, signed in as Sam, has no account of his own yet: he cannot read Maya's.
    h.session = sam;
    expect(await read(await n8nPassword.POST(send('POST', '/api/developer/n8n/password', {})))).toMatchObject({ status: 404, body: { error: 'none' } });
  });

  it('limits the reveal to ten an hour', async () => {
    await setupDeveloperN8n(deps, maya);
    h.session = { ...maya, uid: 'user-limit', did: 'zns:dev:limit' };
    h.developers.add('user-limit');
    store.developerN8n.ensure('user-limit', 'limit@example.com');
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await n8nPassword.POST(send('POST', '/api/developer/n8n/password', {}))).status);
    // The account is not ready, so the answer is 404, but only the first ten are even looked at: the 11th is refused.
    expect(statuses.slice(0, 10).every((s) => s === 404)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });

  it('a reset returns the new password once, and the old one stops working', async () => {
    await setupDeveloperN8n(deps, maya);
    const old = n8n.members.get('maya@example.com')?.password;
    const res = await read(await n8nReset.POST(send('POST', '/api/developer/n8n/reset', {})));
    expect(res.status).toBe(200);
    expect(res.body.password).not.toBe(old);
    expect(n8n.members.get('maya@example.com')?.password).toBe(res.body.password);
  });

  it('a reset with nothing to reset says none', async () => {
    expect(await read(await n8nReset.POST(send('POST', '/api/developer/n8n/reset', {})))).toMatchObject({ status: 404, body: { error: 'none' } });
  });
});

describe('API keys', () => {
  it('creates a key whose plaintext is in the reply once, and lists it without the plaintext', async () => {
    const created = await read(await keys.POST(send('POST', '/api/developer/keys', { name: 'CI', permissions: ['call'], spendCapUsd: '2' })));
    expect(created).toMatchObject({ status: 201, body: { name: 'CI', permissions: ['call'], spendCapUsd: '2' } });
    expect(created.body.key).toMatch(/^zk_/);
    const list = await read(await keys.GET(get('/api/developer/keys')));
    expect(list.body.keys).toHaveLength(1);
    expect(JSON.stringify(list.body)).not.toContain(created.body.key);
  });

  it('marks the key behind the n8n credential', async () => {
    await setupDeveloperN8n(deps, maya);
    await keys.POST(send('POST', '/api/developer/keys', { name: 'CI' }));
    const list = (await read(await keys.GET(get('/api/developer/keys')))).body.keys as { name: string; usedByN8n: boolean }[];
    expect(Object.fromEntries(list.map((k) => [k.name, k.usedByN8n]))).toEqual({ n8n: true, CI: false });
  });

  it('refuses bad input before asking the Gateway', async () => {
    for (const body of [{}, { name: '' }, { name: 'k', permissions: ['root'] }, { name: 'k', spendCapUsd: '-5' }]) {
      expect((await keys.POST(send('POST', '/api/developer/keys', body))).status).toBe(400);
    }
    expect(gw.keyCalls).toEqual([]);
  });

  it('rotates with an offered grace period and refuses any other', async () => {
    const k = (await read(await keys.POST(send('POST', '/api/developer/keys', { name: 'CI' })))).body;
    expect((await keyRotate.POST(send('POST', `/api/developer/keys/${k.id}/rotate`, { graceHours: 48 }), ctx(k.id))).status).toBe(400);
    expect((await keyRotate.POST(send('POST', `/api/developer/keys/${k.id}/rotate`, { graceHours: 24 }), ctx(k.id))).status).toBe(200);
  });

  it('revokes, and refuses a malformed id before it reaches the Gateway', async () => {
    const k = (await read(await keys.POST(send('POST', '/api/developer/keys', { name: 'CI' })))).body;
    expect((await keyOne.DELETE(send('DELETE', `/api/developer/keys/${k.id}`), ctx(k.id))).status).toBe(200);
    expect((await keyOne.DELETE(send('DELETE', '/api/developer/keys/..%2Fx'), ctx('../x'))).status).toBe(400);
  });
});

describe('agents', () => {
  it('creates a draft, edits it, activates, pauses and deletes it', async () => {
    const made = await read(await agents.POST(send('POST', '/api/developer/agents', { name: 'Flight check', summary: 'Checks a flight', priceUsd: '0.05' })));
    expect(made).toMatchObject({ status: 201, body: { name: 'Flight check', status: 'DRAFT', category: 'general', tags: ['n8n'], priceUsd: '0.05' } });
    const id = made.body.id as string;
    expect((await read(await agentOne.PATCH(send('PATCH', `/api/developer/agents/${id}`, { name: 'Flights', priceUsd: null }), ctx(id)))).body).toMatchObject({ name: 'Flights', priceUsd: null });
    expect((await read(await agentActivate.POST(send('POST', `/api/developer/agents/${id}/activate`, {}), ctx(id)))).body.status).toBe('ACTIVE');
    expect((await read(await agentDeactivate.POST(send('POST', `/api/developer/agents/${id}/deactivate`, {}), ctx(id)))).body.status).toBe('INACTIVE');
    expect((await agentOne.DELETE(send('DELETE', `/api/developer/agents/${id}`), ctx(id))).status).toBe(200);
    expect((await read(await agents.GET(get('/api/developer/agents')))).body.agents).toEqual([]);
  });

  it('an agent that is not theirs answers not-found, not an error page', async () => {
    for (const call of [() => agentOne.PATCH(send('PATCH', '/api/developer/agents/nope', { name: 'x' }), ctx('nope')), () => agentOne.DELETE(send('DELETE', '/api/developer/agents/nope'), ctx('nope')), () => agentActivate.POST(send('POST', '/api/developer/agents/nope/activate', {}), ctx('nope'))]) {
      expect(await read(await call())).toMatchObject({ status: 404, body: { error: 'not-found' } });
    }
  });

  it('the portal cannot set a workflow, a category or tags', async () => {
    const made = await read(await agents.POST(send('POST', '/api/developer/agents', { name: 'a', summary: 'b', workflowId: 'w1', category: 'finance', tags: ['x'] })));
    expect(made.body).toMatchObject({ category: 'general', tags: ['n8n'], workflowId: null });
    expect((await agentOne.PATCH(send('PATCH', `/api/developer/agents/${made.body.id}`, { workflowId: 'w2' }), ctx(made.body.id))).status).toBe(400);
  });

  it('lists newest first', async () => {
    await agents.POST(send('POST', '/api/developer/agents', { name: 'first', summary: 's' }));
    await agents.POST(send('POST', '/api/developer/agents', { name: 'second', summary: 's' }));
    expect(((await read(await agents.GET(get('/api/developer/agents')))).body.agents as { name: string }[]).map((a) => a.name)).toEqual(['second', 'first']);
  });
});

describe('usage, calls and wallet', () => {
  it('fills every day of the range and passes the agent filter', async () => {
    gw.series = [{ day: new Date().toISOString().slice(0, 10), listingId: 'l1', calls: 2, completed: 2, failed: 0, revenueUsd: '0.100000' }];
    const res = await read(await usage.GET(get('/api/developer/usage?days=7')));
    expect(res.body.series).toHaveLength(7);
    expect(res.body.series.at(-1)).toMatchObject({ calls: 2, revenueUsd: '0.10' });
    expect((await usage.GET(get('/api/developer/usage?days=5'))).status).toBe(400);
    expect((await usage.GET(get('/api/developer/usage?listingId=../x'))).status).toBe(400);
  });

  it('adds requests per key when the Gateway counts them, and leaves them out when it does not', async () => {
    gw.keyUsage = [{ keyId: 'k1', requests: 40, errors: 3, rateLimited: 2, series: [] }];
    const counted = await read(await usage.GET(get('/api/developer/usage?days=7')));
    expect(counted.body.keys).toEqual([{ keyId: 'k1', requests: 40, errors: 3, rateLimited: 2 }]);
    expect(JSON.stringify(counted.body)).not.toContain('series":[]');
    gw.keyUsageFails = true;
    const older = await read(await usage.GET(get('/api/developer/usage?days=7')));
    expect(older.status).toBe(200);
    expect(older.body).not.toHaveProperty('keys');
  });

  it('lists calls with the filters, and refuses a bad one', async () => {
    gw.tasks = [{ id: 't1', listingId: 'l1', direction: 'INBOUND', callerId: null, status: 'COMPLETED', paymentUsd: '0.05', error: null, createdAt: 'a', updatedAt: 'b' }, { id: 't2', listingId: 'l2', direction: 'OUTBOUND', callerId: null, status: 'FAILED', paymentUsd: null, error: 'x', createdAt: 'a', updatedAt: 'b' }];
    expect((await read(await calls.GET(get('/api/developer/calls?listingId=l1')))).body.calls).toHaveLength(1);
    expect((await calls.GET(get('/api/developer/calls?direction=UP'))).status).toBe(400);
  });

  it('shows addresses and balances, and says unavailable when the chain cannot be read', async () => {
    gw.seed({ name: 'A' });
    expect((await read(await wallet.GET(get('/api/developer/wallet')))).body).toMatchObject({ payer: expect.stringMatching(/^0x/), listings: [{ name: 'A' }] });
    gw.walletFails = true;
    expect(await read(await wallet.GET(get('/api/developer/wallet')))).toMatchObject({ status: 502, body: { error: 'unavailable' } });
  });

  it('the Gateway is always asked as the signed-in developer, never as someone named in the request', async () => {
    await keys.GET(get('/api/developer/keys?developer=zns:dev:sam'));
    await usage.GET(get('/api/developer/usage?developerId=zns:dev:sam'));
    expect(new Set(gw.developers)).toEqual(new Set(['zns:dev:maya']));
  });
});
