// C3: every story line comes from a real event, in plain words, with no invented names or prices.
import { describe, expect, it } from 'vitest';
import { copy } from '../lib/copy';
import { plainName, savedStoryLines, storyLines, withPassports } from '../lib/story';
import { fullRun, hireCalling, hireDone, hireFailed, savedRun, searchCalling, searchDone, sourceFree, webDone } from './fixtures/net-calls';

describe('storyLines', () => {
  it('turns a run into one plain line per event, in order', () => {
    expect(storyLines(fullRun).map((l) => l.text)).toEqual([
      'Found 2 that could help: Counterparty Check, Wallet Risk Screener',
      'Counterparty Check answered',
      'Wallet Risk Screener answered',
      'Companies House came back',
      'Hire an agent didn’t answer',
      'Read the web',
    ]);
    expect(storyLines(fullRun)).toHaveLength(fullRun.length);
  });
  it('says what is going on while a step is still running', () => {
    expect(storyLines([searchCalling])[0]?.text).toBe('Looking for help: “company and wallet checks”');
    expect(storyLines([hireCalling])[0]?.text).toBe('Asking Counterparty Check');
    expect(storyLines([searchDone, hireCalling]).map((l) => l.state)).toEqual(['done', 'calling']);
  });
  it('shows an amount only when one was paid', () => {
    const lines = storyLines(fullRun);
    expect(lines[1]?.paid).toBe('$0.05');
    expect(lines[2]?.paid).toBe('$0.03');
    expect(lines[3]?.paid).toBeUndefined(); // a free source
    expect(storyLines([hireFailed])[0]?.paid).toBeUndefined();
    expect(storyLines([hireCalling])[0]?.paid).toBeUndefined();
  });
  it('names who was hired, and draws their thumbnail from their ID', () => {
    const line = storyLines([hireDone])[0];
    expect(line?.who).toEqual({ name: 'Counterparty Check', seed: 'zns:aaaa111122223333' });
    expect(storyLines([sourceFree])[0]?.who).toBeUndefined();
    expect(storyLines([webDone])[0]?.who).toBeUndefined();
  });
  it('a search that found nobody says so', () => {
    expect(storyLines([{ ...searchDone, found: [] }])[0]?.text).toBe(copy.story.foundNone);
  });
  it('invents nothing: a hire with no name reads from the step, never from thin air', () => {
    const line = storyLines([{ id: 'x', kind: 'hire', tool: 'Hire an agent', state: 'done' }])[0];
    expect(line?.text).toBe('Hire an agent answered');
  });
});

describe('savedStoryLines (after a reload)', () => {
  it('rebuilds the same kind of lines from what the chat kept', () => {
    const lines = savedStoryLines(savedRun);
    expect(lines.map((l) => l.text)).toEqual(['Counterparty Check answered', 'Wallet Risk Screener answered', 'Hire an agent didn’t answer']);
    expect(lines.map((l) => l.state)).toEqual(['done', 'done', 'failed']);
    expect(lines[0]?.paid).toBe('$0.05');
  });
});

describe('passport lines (C14)', () => {
  it('adds the passport result to the hire it is about, and leaves the rest alone', () => {
    const lines = withPassports(storyLines(fullRun), { 'zns:aaaa111122223333': true, 'zns:cccc111122223333': false });
    expect(lines[1]?.passport).toBe('checked');
    expect(lines[4]?.passport).toBe('unchecked');
    expect(lines[2]?.passport).toBeUndefined();
  });
});

describe('plainName', () => {
  it('reads machine names as words and leaves written names alone', () => {
    expect(plainName('wallet_risk_screener')).toBe('wallet risk screener');
    expect(plainName('Counterparty Check')).toBe('Counterparty Check');
    expect(plainName(undefined)).toBe('an assistant');
    expect(plainName('  ')).toBe('an assistant');
  });
});
