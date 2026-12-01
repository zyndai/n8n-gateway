// C1: the same key draws the same picture everywhere, and different keys differ.
import { describe, expect, it } from 'vitest';
import { IDENTICON_SIZE, identiconCells, identiconSeed, identiconTone } from '../lib/identicon';

describe('identicon', () => {
  it('draws the same picture for the same seed, every time', () => {
    expect(identiconCells('q8Zt1a…Yh2kLm')).toEqual(identiconCells('q8Zt1a…Yh2kLm'));
    expect(identiconTone('abc')).toBe(identiconTone('abc'));
  });
  it('is a mirrored 5 by 5 grid', () => {
    const cells = identiconCells('zns:5a8e0c2f');
    expect(cells).toHaveLength(IDENTICON_SIZE);
    for (const row of cells) {
      expect(row).toHaveLength(IDENTICON_SIZE);
      expect(row[0]).toBe(row[4]);
      expect(row[1]).toBe(row[3]);
    }
  });
  it('gives different keys different pictures', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(identiconCells(`key-${i}`))));
    expect(seen.size).toBeGreaterThan(50);
  });
  it('seeds from the key first, then the Zynd ID, then the draft ID', () => {
    expect(identiconSeed({ fingerprint: 'fp', zyndId: 'z', draftId: 'd' })).toBe('fp');
    expect(identiconSeed({ zyndId: 'z', draftId: 'd' })).toBe('z');
    expect(identiconSeed({ draftId: 'd' })).toBe('d');
    expect(identiconSeed({})).toBe('unknown');
  });
});
