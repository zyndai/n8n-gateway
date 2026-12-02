// R1 and R2 (docs/studio/DESIGN.md §2): the choice, the name, the claim, and every way they can be interrupted.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GatewayError } from '../lib/gateway/client';
import { cleanName, Onboarding, OnboardingError, type OnboardingUser } from '../lib/onboarding';
import { createStore, type Store } from '../lib/store';
import { FakeGateway } from './helpers/fakeGateway';

const maya: OnboardingUser = { id: 'user-maya', name: 'Maya R.', email: 'maya@example.com' };

/** An in-memory stand-in for n8n's credential list. */
class FakeN8n {
  credentials: { id: string; name: string }[] = [];
  creates = 0;
  failCreate = false;
  async findCredentials(_type: string, name: string) {
    return this.credentials.filter((c) => c.name === name).map((c) => ({ id: c.id }));
  }
  async createCredential(body: { name: string }) {
    this.creates++;
    if (this.failCreate) throw new Error('n8n down');
    const c = { id: `cred-${this.creates}`, name: body.name };
    this.credentials.push(c);
    return { id: c.id };
  }
}

let store: Store;
let gw: FakeGateway;
let n8n: FakeN8n;
let svc: Onboarding;

beforeEach(() => {
  store = createStore(':memory:', { log: { info: () => {} } });
  gw = new FakeGateway();
  n8n = new FakeN8n();
  svc = new Onboarding({
    store,
    setup: { gateway: gw, n8n, gatewayUrlForN8n: 'http://gateway:8080', spendCapUsd: '5' },
    log: { warn: () => {} },
  });
});
afterEach(() => store.close());

const stageOf = (u = maya) => store.accounts.get(u.id)?.stage;

describe('cleanName', () => {
  it('trims, collapses spaces and control characters, and enforces 1-100 characters', () => {
    expect(cleanName('  Maya   Rao ')).toBe('Maya Rao');
    expect(cleanName('Maya\u0000\nRao')).toBe('Maya Rao');
    expect(cleanName('a'.repeat(100))).toHaveLength(100);
    expect(cleanName('a'.repeat(101))).toBeNull();
    for (const bad of ['', '   ', '\n\t', null, undefined, 42, {}]) expect(cleanName(bad)).toBeNull();
  });
});

describe('the choice (R1)', () => {
  it('shows the choice first and provisions nothing', () => {
    expect(svc.profile(maya)).toEqual({ experience: null, stage: 'choose', displayName: null, handle: null, returning: false });
    expect(gw.provisionCalls).toEqual([]);
    expect(gw.lookups).toEqual([]);
  });

  it('Developer, new person: the same read-only look-up, then the name step. Nothing is provisioned yet', async () => {
    const out = await svc.choose(maya, 'developer');
    expect(out).toMatchObject({ next: '/welcome/name', profile: { experience: 'developer', stage: 'name', handle: null, displayName: 'Maya R.' } });
    expect(out.session).toBeUndefined();
    expect(gw.provisionCalls).toEqual([]);
    expect(gw.lookups).toEqual([maya.id]);
    expect(n8n.creates).toBe(0);
    expect(store.activity.recent(maya.id).map((e) => e.type)).toEqual(['experience_selected']);
  });

  it('Developer cannot be switched to Guided, and repeating the same choice changes nothing', async () => {
    await svc.choose(maya, 'developer');
    await expect(svc.choose(maya, 'guided')).rejects.toMatchObject({ code: 'already_chosen' });
    expect(await svc.choose(maya, 'developer')).toMatchObject({ next: '/welcome/name' });
    expect(gw.provisionCalls).toEqual([]);
    expect(store.activity.count(maya.id, 'experience_selected')).toBe(1);
  });

  it('Developer who already has an identity keeps it and goes straight to the portal, with a session and no guided credential', async () => {
    gw.existingDeveloper = { developerId: 'zns:dev:old', handle: 'ada-lovelace-x7k2', name: 'Ada Lovelace' };
    const out = await svc.choose(maya, 'developer');
    expect(out).toMatchObject({ next: '/developer', profile: { experience: 'developer', stage: 'done', handle: 'ada-lovelace-x7k2', returning: true } });
    expect(out.session).toMatchObject({ did: 'zns:dev:old', handle: 'ada-lovelace-x7k2', email: maya.email });
    expect(gw.provisionCalls).toEqual([]);
    expect(gw.apiKeys).toHaveLength(0);
    expect(n8n.creates).toBe(0);
  });

  it('Guided, new person: asks the Gateway read-only, then the name step, with Google\'s name to start from', async () => {
    const out = await svc.choose(maya, 'guided');
    expect(out).toMatchObject({ next: '/welcome/name', profile: { experience: 'guided', stage: 'name', displayName: 'Maya R.', handle: null, returning: false } });
    expect(out.session).toBeUndefined();
    expect(gw.lookups).toEqual([maya.id]);
    expect(gw.provisionCalls).toEqual([]);
  });

  it('Guided, repeated: still the name step, still nothing provisioned', async () => {
    await svc.choose(maya, 'guided');
    expect(await svc.choose(maya, 'guided')).toMatchObject({ next: '/welcome/name' });
    expect(gw.provisionCalls).toEqual([]);
    expect(store.activity.count(maya.id, 'experience_selected')).toBe(1);
  });

  it('Guided, already has an identity: keeps the handle and the name, skips the name step, ends at done', async () => {
    gw.existingDeveloper = { developerId: 'zns:dev:old', handle: 'ada-lovelace-x7k2', name: 'Ada Lovelace' };
    const out = await svc.choose(maya, 'guided');
    expect(out.next).toBe('/home');
    expect(out.profile).toEqual({ experience: 'guided', stage: 'done', displayName: 'Ada Lovelace', handle: 'ada-lovelace-x7k2', returning: true });
    expect(out.session).toMatchObject({ uid: maya.id, did: 'zns:dev:old', handle: 'ada-lovelace-x7k2', name: 'Ada Lovelace', email: maya.email });
    // Read-only lookup: the Gateway was never asked to create or rename anything.
    expect(gw.provisionCalls).toEqual([]);
    expect(n8n.creates).toBe(1);
  });

  it('Guided, already has an identity, workspace fails: stays "claimed" with the handle, and "Try again" finishes', async () => {
    gw.existingDeveloper = { developerId: 'zns:dev:old', handle: 'ada-lovelace-x7k2', name: 'Ada Lovelace' };
    n8n.failCreate = true;
    await expect(svc.choose(maya, 'guided')).rejects.toMatchObject({ code: 'workspace', profile: { stage: 'claimed', handle: 'ada-lovelace-x7k2', returning: true } });
    expect(stageOf()).toBe('claimed');
    n8n.failCreate = false;
    const again = await svc.choose(maya, 'guided');
    expect(again).toMatchObject({ next: '/home', profile: { stage: 'done', handle: 'ada-lovelace-x7k2' } });
    expect(again.session).toBeDefined();
    // The key that the failed attempt created was revoked, so only one live key remains.
    expect(gw.apiKeys.filter((k) => !k.revokedAt)).toHaveLength(1);
  });

  it('Guided, the Gateway cannot be asked: nothing changes, and they can try again', async () => {
    gw.findDeveloper = async () => {
      throw new GatewayError('down', 502, 'UNREACHABLE');
    };
    await expect(svc.choose(maya, 'guided')).rejects.toMatchObject({ code: 'registry', profile: { stage: 'choose', experience: null } });
    expect(stageOf()).toBe('choose');
  });
});

describe('the name and the claim (R2)', () => {
  beforeEach(async () => {
    await svc.choose(maya, 'guided');
  });

  it('claims a username from the name, prepares the workspace and ends at done with a session to seal', async () => {
    const out = await svc.submitName(maya, '  Maya   Rao ');
    expect(gw.provisionCalls).toEqual([{ userId: maya.id, name: 'Maya Rao' }]);
    expect(out.next).toBe('/home');
    expect(out.profile).toEqual({ experience: 'guided', stage: 'done', displayName: 'Maya Rao', handle: 'maya-rao-x7k2', returning: false });
    expect(out.session).toMatchObject({ uid: maya.id, handle: 'maya-rao-x7k2', name: 'Maya Rao', email: maya.email });
    expect(n8n.credentials).toHaveLength(1);
    expect(store.activity.recent(maya.id).map((e) => e.type)).toEqual(expect.arrayContaining(['claim_succeeded', 'workspace_ready']));
  });

  it('a double click claims once: the second call finds it done and returns the same handle', async () => {
    const [a, b] = await Promise.all([svc.submitName(maya, 'Maya Rao'), svc.submitName(maya, 'Maya Rao')]);
    expect(gw.provisionCalls).toHaveLength(1);
    expect(a.profile.handle).toBe(b.profile.handle);
    expect(b.session?.handle).toBe(a.session?.handle);
    expect(n8n.creates).toBe(1);
    expect(gw.apiKeys).toHaveLength(1);
  });

  it('a reload after done (the same request again, even with another name) returns the same owner and handle', async () => {
    const first = await svc.submitName(maya, 'Maya Rao');
    const again = await svc.submitName(maya, 'Someone Else');
    expect(again.profile).toEqual(first.profile);
    expect(gw.provisionCalls).toHaveLength(1);
    expect(store.accounts.get(maya.id)?.displayName).toBe('Maya Rao');
  });

  it('a registry outage keeps the typed name, goes back to the name step and offers a retry that works', async () => {
    gw.provisionFails = new GatewayError('registry down', 502, 'GATEWAY_UNAVAILABLE');
    await expect(svc.submitName(maya, 'Maya Rao')).rejects.toMatchObject({ code: 'registry', profile: { stage: 'name', displayName: 'Maya Rao', handle: null } });
    expect(stageOf()).toBe('name');
    expect(store.accounts.get(maya.id)?.developerId).toBeNull();
    expect(store.activity.count(maya.id, 'claim_failed')).toBe(1);

    gw.provisionFails = null;
    const ok = await svc.submitName(maya, 'Maya Rao');
    expect(ok.profile).toMatchObject({ stage: 'done', handle: 'maya-rao-x7k2' });
  });

  it('a failure after the claim keeps the handle ("Finishing setup… Try again") and the retry does not claim again', async () => {
    n8n.failCreate = true;
    await expect(svc.submitName(maya, 'Maya Rao')).rejects.toMatchObject({ code: 'workspace', profile: { stage: 'claimed', handle: 'maya-rao-x7k2', displayName: 'Maya Rao' } });
    expect(stageOf()).toBe('claimed');
    n8n.failCreate = false;
    const ok = await svc.submitName(maya, 'Maya Rao');
    expect(gw.provisionCalls).toHaveLength(1);
    expect(ok.profile).toMatchObject({ stage: 'done', handle: 'maya-rao-x7k2' });
    expect(ok.session?.handle).toBe('maya-rao-x7k2');
  });

  it('an interrupted claim (the process died while "claiming") resumes at the next submit', async () => {
    store.accounts.startClaim(maya.id, 'Maya Rao');
    expect(stageOf()).toBe('claiming');
    const ok = await svc.submitName(maya, 'Maya Rao');
    expect(ok.profile.stage).toBe('done');
    expect(gw.provisionCalls).toHaveLength(1);
  });

  it('refuses an empty, blank or over-long name before touching anything', async () => {
    for (const bad of ['', '   ', 'x'.repeat(101), null, 7]) await expect(svc.submitName(maya, bad)).rejects.toMatchObject({ code: 'name_invalid' });
    expect(gw.provisionCalls).toEqual([]);
    expect(stageOf()).toBe('name');
  });

  it('never shows "Verified" for a claim: the profile carries no verification at all', async () => {
    const out = await svc.submitName(maya, 'Maya Rao');
    expect(JSON.stringify(out.profile)).not.toMatch(/verif/i);
  });
});

describe('the invariant: nothing is provisioned before a choice', () => {
  it('submitName without a choice is refused and provisions nothing', async () => {
    await expect(svc.submitName(maya, 'Maya Rao')).rejects.toBeInstanceOf(OnboardingError);
    await expect(svc.submitName(maya, 'Maya Rao')).rejects.toMatchObject({ code: 'wrong_stage' });
    expect(gw.provisionCalls).toEqual([]);
    expect(n8n.creates).toBe(0);
  });
});

describe('Developer: name, claim, portal', () => {
  it('claims a handle like a guided person, makes no key and no credential, and ends in the portal with a session', async () => {
    await svc.choose(maya, 'developer');
    const out = await svc.submitName(maya, 'Maya Rao');
    expect(out).toMatchObject({ next: '/developer', profile: { experience: 'developer', stage: 'done', handle: 'maya-rao-x7k2', displayName: 'Maya Rao' } });
    expect(out.session).toMatchObject({ handle: 'maya-rao-x7k2', name: 'Maya Rao', email: maya.email });
    expect(gw.provisionCalls).toHaveLength(1);
    // The n8n account is the portal's own setup: onboarding makes no key and no guided credential.
    expect(gw.apiKeys).toHaveLength(0);
    expect(n8n.creates).toBe(0);
    expect(store.activity.count(maya.id, 'workspace_ready')).toBe(1);
  });

  it('a registry outage returns to the name step with the name kept, and a retry works', async () => {
    await svc.choose(maya, 'developer');
    gw.provisionFails = new GatewayError('down', 502, 'GATEWAY_UNAVAILABLE');
    await expect(svc.submitName(maya, 'Maya Rao')).rejects.toMatchObject({ code: 'registry' });
    expect(store.accounts.get(maya.id)).toMatchObject({ stage: 'name', displayName: 'Maya Rao' });
    gw.provisionFails = null;
    expect(await svc.submitName(maya, 'Maya Rao')).toMatchObject({ next: '/developer' });
  });

  it('repeating the name step returns the same handle and the portal', async () => {
    await svc.choose(maya, 'developer');
    const first = await svc.submitName(maya, 'Maya Rao');
    const again = await svc.submitName(maya, 'Maya Rao');
    expect(again).toMatchObject({ next: '/developer', profile: { handle: first.profile.handle } });
    expect(gw.provisionCalls).toHaveLength(1);
  });
});

describe('resume (after Google, or when the cookie is gone)', () => {
  it('routes by stage', async () => {
    expect(await svc.resume(maya)).toEqual({ next: '/welcome' });
    svc.profile(maya);
    expect(await svc.resume(maya)).toEqual({ next: '/welcome' });
    await svc.choose(maya, 'guided');
    expect(await svc.resume(maya)).toEqual({ next: '/welcome/name' });
    store.accounts.startClaim(maya.id, 'Maya Rao');
    expect(await svc.resume(maya)).toEqual({ next: '/welcome/name' });
    expect(gw.provisionCalls).toEqual([]);
  });

  it('a developer who has not finished goes to the name step; a finished one gets the portal and a session without any network call', async () => {
    await svc.choose(maya, 'developer');
    expect(await svc.resume(maya)).toEqual({ next: '/welcome/name' });
    const done = await svc.submitName(maya, 'Maya Rao');
    const calls = gw.provisionCalls.length;
    const out = await svc.resume(maya);
    expect(out).toMatchObject({ next: '/developer', session: { handle: done.profile.handle, name: 'Maya Rao', email: maya.email } });
    expect(gw.provisionCalls).toHaveLength(calls);
    expect(n8n.creates).toBe(0);
  });

  it('a developer account from before developers had an identity is asked for a name', async () => {
    store.accounts.ensure(maya.id);
    store.db.prepare("UPDATE account SET experience = 'developer', stage = 'done' WHERE user_id = ?").run(maya.id);
    expect(await svc.resume(maya)).toEqual({ next: '/welcome/name' });
    expect(store.accounts.get(maya.id)).toMatchObject({ experience: 'developer', stage: 'name', handle: null });
    expect(await svc.submitName(maya, 'Maya Rao')).toMatchObject({ next: '/developer' });
  });

  it('a finished guided person gets Home and a session (the idempotent recovery), with the same handle', async () => {
    await svc.choose(maya, 'guided');
    const first = await svc.submitName(maya, 'Maya Rao');
    const out = await svc.resume(maya);
    expect(out.next).toBe('/home');
    expect(out.session).toMatchObject({ handle: first.profile.handle, name: 'Maya Rao' });
    // The recovery re-asked the Gateway (idempotent there), but made no second identity, key or credential.
    expect(n8n.creates).toBe(1);
    expect(gw.apiKeys).toHaveLength(1);
  });
});

describe('two people stay apart', () => {
  it('one person\'s choice, name and handle never reach another', async () => {
    const lena: OnboardingUser = { id: 'user-lena', name: 'Lena', email: 'lena@example.com' };
    await svc.choose(maya, 'guided');
    await svc.choose(lena, 'developer');
    await svc.submitName(maya, 'Maya Rao');
    expect(store.accounts.get(lena.id)).toMatchObject({ experience: 'developer', handle: null });
    expect(store.accounts.get(lena.id)?.displayName).not.toBe('Maya Rao');
    expect(store.accounts.get(maya.id)).toMatchObject({ experience: 'guided', handle: 'maya-rao-x7k2' });
  });
});
