// The developer portal's rules besides calling the Gateway (docs/DEVELOPER_PORTAL_PLAN.md, P2): what a route accepts,
// and what the pages are told.
import { describe, expect, it } from 'vitest';
import { errorBody } from '../lib/api-guard';
import { DevInputError, keysView, n8nAccessView, parseAgentPatch, parseCallsQuery, parseDays, parseId, parseNewAgent, parseNewKey, parseRotate, usageView } from '../lib/developer-service';
import { DeveloperSetupError, PasswordResetError } from '../lib/developer-setup';
import type { DeveloperEnv } from '../lib/env';
import { GatewayError } from '../lib/gateway/client';
import { HitLimiter } from '../lib/rate-limit';
import type { DeveloperN8nRow } from '../lib/store';

const bad = (fn: () => unknown) => expect(fn).toThrow(DevInputError);

describe('parseNewKey', () => {
  it('takes a name, defaults to every permission and keeps a spend cap', () => {
    expect(parseNewKey({ name: ' CI ' })).toEqual({ name: 'CI', permissions: ['search', 'call', 'complete'] });
    expect(parseNewKey({ name: 'k', permissions: ['search', 'search', 'call'], spendCapUsd: '5' })).toEqual({ name: 'k', permissions: ['search', 'call'], spendCapUsd: '5' });
    expect(parseNewKey({ name: 'k', spendCapUsd: 2.5 })).toMatchObject({ spendCapUsd: '2.5' });
    expect(parseNewKey({ name: 'k', spendCapUsd: '' })).not.toHaveProperty('spendCapUsd');
  });

  it('refuses what the Gateway would, before asking it', () => {
    for (const body of [null, [], 'x', {}, { name: '' }, { name: '   ' }, { name: 'a'.repeat(101) }, { name: 5 }, { name: 'k', permissions: [] }, { name: 'k', permissions: ['admin'] }, { name: 'k', permissions: 'search' }, { name: 'k', spendCapUsd: '-1' }, { name: 'k', spendCapUsd: '1e3' }, { name: 'k', spendCapUsd: 'abc' }]) bad(() => parseNewKey(body));
  });

  it('strips control characters from the name', () => {
    expect(parseNewKey({ name: 'a\u0000b\nc' }).name).toBe('a b c');
  });
});

describe('parseRotate / parseId / parseDays', () => {
  it('accepts only the offered grace periods', () => {
    for (const g of [0, 1, 24, 72]) expect(parseRotate({ graceHours: g })).toEqual({ graceHours: g });
    for (const g of [2, -1, '24', null, undefined, 1e9]) bad(() => parseRotate({ graceHours: g }));
    bad(() => parseRotate(null));
  });

  it('accepts ids made of letters, digits, dashes and underscores only', () => {
    expect(parseId('abc-123_X')).toBe('abc-123_X');
    for (const id of [undefined, '', '../etc', 'a/b', 'a b', 'a'.repeat(101), "a'b", 'a%2Fb']) bad(() => parseId(id));
  });

  it('allows 7, 30 or 90 days and defaults to 30', () => {
    expect(parseDays(null)).toBe(30);
    expect(parseDays('')).toBe(30);
    expect(parseDays('7')).toBe(7);
    expect(parseDays('90')).toBe(90);
    for (const d of ['0', '1', '365', 'abc', '30.5']) bad(() => parseDays(d));
  });
});

describe('agents', () => {
  it('a new agent is a general draft tagged n8n, with an optional price', () => {
    expect(parseNewAgent({ name: 'Flight check', summary: 'Checks a flight' })).toEqual({ name: 'Flight check', summary: 'Checks a flight', category: 'general', tags: ['n8n'] });
    expect(parseNewAgent({ name: 'a', summary: 'b', priceUsd: '0.05' })).toMatchObject({ priceUsd: '0.05' });
    expect(parseNewAgent({ name: 'a', summary: 'b', priceUsd: '0' })).toMatchObject({ priceUsd: '0' });
    for (const body of [{ name: 'a' }, { summary: 'b' }, { name: 'a', summary: 'b', priceUsd: '-1' }, { name: 'a', summary: 'x'.repeat(281) }, { name: 'a', summary: 'b', priceUsd: 'free' }]) bad(() => parseNewAgent(body));
  });

  it('cannot set the category, tags or workflow through the portal', () => {
    expect(parseNewAgent({ name: 'a', summary: 'b', category: 'finance', tags: ['x'], workflowId: 'w1' })).toMatchObject({ category: 'general', tags: ['n8n'] });
    expect(parseNewAgent({ name: 'a', summary: 'b', workflowId: 'w1' })).not.toHaveProperty('workflowId');
  });

  it('a patch changes name, summary or price, and null price means the default', () => {
    expect(parseAgentPatch({ name: 'New' })).toEqual({ name: 'New' });
    expect(parseAgentPatch({ priceUsd: null })).toEqual({ priceUsd: null });
    expect(parseAgentPatch({ priceUsd: '0.10', summary: 's' })).toEqual({ priceUsd: '0.10', summary: 's' });
    bad(() => parseAgentPatch({}));
    bad(() => parseAgentPatch({ tags: ['x'] }));
    bad(() => parseAgentPatch({ name: '' }));
  });
});

describe('parseCallsQuery', () => {
  const q = (s: string) => parseCallsQuery(new URLSearchParams(s));
  it('defaults to 50 and filters by direction and agent', () => {
    expect(q('')).toEqual({ limit: 50 });
    expect(q('direction=INBOUND&listingId=abc&limit=10')).toEqual({ direction: 'INBOUND', listingId: 'abc', limit: 10 });
    expect(q('direction=')).toEqual({ limit: 50 });
  });
  it('refuses anything else', () => {
    for (const s of ['direction=SIDEWAYS', 'limit=0', 'limit=101', 'limit=x', 'listingId=../x']) bad(() => q(s));
  });
});

describe('keysView', () => {
  const key = (id: string, over = {}) => ({ id, name: id, keyPrefix: 'zk_ab12', permissions: ['search'], spendCapUsd: null, expiresAt: null, revokedAt: null, ...over });
  it('marks the key behind the n8n credential, unless it was revoked', () => {
    expect(keysView([key('a'), key('b')], { gatewayKeyId: 'b' }).map((k) => k.usedByN8n)).toEqual([false, true]);
    expect(keysView([key('b', { revokedAt: '2026-12-01' })], { gatewayKeyId: 'b' })[0]?.usedByN8n).toBe(false);
    expect(keysView([key('a')], null)[0]?.usedByN8n).toBe(false);
  });
});

describe('usageView', () => {
  const now = new Date('2026-12-02T15:00:00Z');
  it('has one entry per day ending today, zeros included, and sums the listings of a day', () => {
    const v = usageView(7, [
      { day: '2026-12-02', listingId: 'a', calls: 3, completed: 2, failed: 1, revenueUsd: '0.100000' },
      { day: '2026-12-02', listingId: 'b', calls: 1, completed: 1, failed: 0, revenueUsd: '0.050000' },
      { day: '2026-11-30', listingId: 'a', calls: 2, completed: 2, failed: 0, revenueUsd: '0.200000' },
    ], [], now);
    expect(v.series.map((d) => d.day)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(v.series.at(-1)).toEqual({ day: '2026-12-02', calls: 4, completed: 3, failed: 1, revenueUsd: '0.15' });
    expect(v.series.at(-2)).toMatchObject({ calls: 0, revenueUsd: '0.00' });
    expect(v.series.at(-3)).toMatchObject({ day: '2026-11-30', calls: 2, revenueUsd: '0.20' });
  });

  it('adds money exactly (no floating point drift)', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ day: '2026-12-02', listingId: `l${i}`, calls: 1, completed: 1, failed: 0, revenueUsd: '0.100000' }));
    expect(usageView(1, rows, [], now).series[0]?.revenueUsd).toBe('1.00');
  });
});

describe('n8nAccessView', () => {
  const env = (on: boolean): DeveloperEnv => ({ n8nEnabled: on, secretsKey: 'k', n8nUrl: 'https://n8n.example', gatewayUrl: 'https://gw.example' });
  const row = (over: Partial<DeveloperN8nRow> = {}): DeveloperN8nRow => ({ userId: 'u', email: 'a@b.c', n8nUserId: 'n', passwordEnc: 'SEALED', credentialId: 'c', gatewayKeyId: 'k', state: 'ready', failedStep: null, passwordSetAt: '2026-12-02', createdAt: 'x', updatedAt: 'y', ...over });

  it('says off when n8n accounts are not switched on, whatever the row says', () => {
    expect(n8nAccessView(row(), env(false), 'x@y.z').state).toBe('off');
  });
  it('says none before the first setup, with the email they signed in with', () => {
    expect(n8nAccessView(null, env(true), ' Maya@Example.com ')).toMatchObject({ state: 'none', email: 'maya@example.com', url: 'https://n8n.example' });
  });
  it('never carries the password, sealed or not', () => {
    const v = n8nAccessView(row(), env(true), 'x@y.z');
    expect(JSON.stringify(v)).not.toContain('SEALED');
    expect(v).toMatchObject({ state: 'ready', hasCredential: true, passwordSetAt: '2026-12-02' });
  });
  it('shows the failed step only while failed', () => {
    expect(n8nAccessView(row({ state: 'failed', failedStep: 'credential', credentialId: null }), env(true), 'x', true)).toMatchObject({ state: 'failed', failedStep: 'credential', busy: true, hasCredential: false });
    expect(n8nAccessView(row({ failedStep: 'account' }), env(true), 'x').failedStep).toBeNull();
  });
});

describe('errorBody for the portal', () => {
  it('maps bad input, setup and password problems to plain codes', () => {
    expect(errorBody(new DevInputError('x'))).toEqual({ status: 400, body: { error: 'bad-input' } });
    expect(errorBody(new PasswordResetError('none'))).toEqual({ status: 404, body: { error: 'none' } });
    expect(errorBody(new PasswordResetError('out-of-sync'))).toEqual({ status: 409, body: { error: 'out-of-sync' } });
    expect(errorBody(new PasswordResetError('busy'))).toEqual({ status: 429, body: { error: 'busy' } });
    expect(errorBody(new PasswordResetError('unavailable'))).toEqual({ status: 502, body: { error: 'unavailable' } });
    expect(errorBody(new DeveloperSetupError('x', 'config'))).toEqual({ status: 503, body: { error: 'not-configured' } });
    expect(errorBody(new DeveloperSetupError('x', 'credential', true))).toEqual({ status: 429, body: { error: 'busy' } });
    expect(errorBody(new DeveloperSetupError('x', 'account'))).toEqual({ status: 502, body: { error: 'unavailable' } });
  });
  it('keeps the Gateway mapping: another developer\'s id is not-found', () => {
    expect(errorBody(new GatewayError('nope', 404, 'NOT_FOUND'))).toEqual({ status: 404, body: { error: 'not-found' } });
  });
  it('never puts a raw message in the body', () => {
    expect(JSON.stringify(errorBody(new DeveloperSetupError('credential step failed: secret-detail', 'credential')))).not.toContain('secret-detail');
  });
});

describe('HitLimiter', () => {
  it('allows `limit` hits per window, per key, and forgets old ones', () => {
    let t = 0;
    const l = new HitLimiter(2, 1000, () => t);
    expect([l.take('a'), l.take('a'), l.take('a')]).toEqual([true, true, false]);
    expect(l.take('b')).toBe(true);
    t = 1001;
    expect(l.take('a')).toBe(true);
  });
  it('does not count a refused hit', () => {
    let t = 0;
    const l = new HitLimiter(1, 1000, () => t);
    l.take('a');
    t = 500;
    expect(l.take('a')).toBe(false);
    t = 1001;
    expect(l.take('a')).toBe(true);
  });
});
