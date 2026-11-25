// R3: a passport says only what a real check found. Never "verified" from a claim, and a draft shows its Draft ID.
import { describe, expect, it } from 'vitest';
import { copy } from '../lib/copy';
import { passportChecks, passportEvidence, passportExplanation, passportState } from '../lib/passport';
import { agentDraft, agentVerified, ownerUnavailable, ownerVerified } from './fixtures/contracts/identity';

describe('passportState', () => {
  it('the owner is "claimed" until a check has been made, then follows the result', () => {
    expect(passportState('owner', null)).toBe('claimed');
    expect(passportState('owner', ownerVerified)).toBe('verified');
    expect(passportState('owner', ownerUnavailable)).toBe('unavailable');
    expect(passportState('owner', { ...ownerVerified, status: 'failed', reason: 'handle_mismatch' })).toBe('failed');
    expect(passportState('owner', ownerVerified, { checking: true })).toBe('checking');
  });
  it('a published assistant is "ready to verify" until checked; a draft is a draft, even with no result', () => {
    expect(passportState('agent', null, { published: true })).toBe('ready');
    expect(passportState('agent', null, { published: false })).toBe('draft');
    expect(passportState('agent', agentDraft)).toBe('draft');
    expect(passportState('agent', agentVerified)).toBe('verified');
  });
  it('is never verified without a verified result', () => {
    for (const r of [null, undefined, agentDraft, ownerUnavailable]) expect(passportState('agent', r, { published: true })).not.toBe('verified');
    expect(passportState('owner', null)).not.toBe('verified');
  });
  it('an outage reads "couldn\'t check", which is not a failure', () => {
    expect(passportState('owner', ownerUnavailable)).not.toBe('failed');
  });
});

describe('passportExplanation', () => {
  const now = Date.parse(ownerVerified.checkedAt) + 5_000;
  it('says what was checked in the words of the brief', () => {
    expect(passportExplanation('owner', ownerVerified, 'maya-rao-x7k2', now)).toBe('We checked that @maya-rao-x7k2 belongs to your Zynd ID on the network, and that Zynd holds the matching key, signed just now.');
    expect(passportExplanation('agent', agentVerified, 'maya-rao-x7k2', now)).toMatch(/registered on the network.*public card is signed by its own key.*you \(@maya-rao-x7k2\) signed for it/);
  });
  it('a draft says "not on the network yet", an outage says it is not a failure', () => {
    expect(passportExplanation('agent', agentDraft, 'h', now)).toBe(copy.passports.notPublished);
    expect(passportExplanation('owner', ownerUnavailable, 'h', now)).toBe(copy.passports.unavailable);
    expect(passportExplanation('owner', { ...ownerVerified, status: 'failed', reason: 'signature_invalid' }, 'h', now)).toBe(copy.passports.failed);
  });
  it('uses the time of the check once it is not fresh any more', () => {
    expect(passportExplanation('owner', ownerVerified, 'h', Date.parse(ownerVerified.checkedAt) + 3 * 3_600_000)).toMatch(/signed 3 hours ago/);
  });
});

describe('passportChecks / passportEvidence', () => {
  it('names each check in plain words and drops unknown ones', () => {
    expect(passportChecks(ownerVerified).map((c) => c.label)).toEqual(['The network\'s key matches your Zynd ID', 'Your username points to you', 'Zynd holds the matching key', 'A fresh signature checks out']);
    expect(passportChecks({ ...ownerVerified, checks: [{ name: 'internal_thing', ok: true }] })).toEqual([]);
    expect(passportChecks(null)).toEqual([]);
  });
  it('shows ids only as values: the Draft ID for a draft, the network ID once published', () => {
    expect(passportEvidence(agentDraft, { draftId: 'd-1' })).toEqual([{ label: 'Draft ID', value: 'd-1' }]);
    const e = passportEvidence(agentVerified, { draftId: 'd-1' });
    expect(e.map((x) => x.label)).toEqual(['Draft ID', 'Network ID', 'Key fingerprint']);
  });
  it('no label or sentence carries a raw id', () => {
    const text = [...Object.values(copy.passports.checkLabels), passportExplanation('agent', agentVerified, 'h')].join(' ');
    expect(text).not.toMatch(/zns:|0x[0-9a-f]{6}/);
  });
});
