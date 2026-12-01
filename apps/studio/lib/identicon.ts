// A small picture drawn from a key (C1). The same seed always gives the same picture, on every screen: a 5 by 5 grid,
// mirrored left to right, in one of a few colours. Pure, so it can be tested without a browser.

/** FNV-1a, then a mixing round, so seeds that differ by one character still differ in the bits the picture uses. */
export function hash32(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

export const IDENTICON_SIZE = 5;
export const IDENTICON_TONES = ['foreground', 'violet', 'cyan', 'gold', 'mint'] as const;
export type IdenticonTone = (typeof IDENTICON_TONES)[number];

/** `cells[row][col]`: true where the square is filled. The right half mirrors the left. */
export function identiconCells(seed: string): boolean[][] {
  const h = hash32(seed);
  const half = Math.ceil(IDENTICON_SIZE / 2);
  return Array.from({ length: IDENTICON_SIZE }, (_, row) =>
    Array.from({ length: IDENTICON_SIZE }, (_, col) => {
      const c = col < half ? col : IDENTICON_SIZE - 1 - col;
      return ((h >>> (row * half + c)) & 1) === 1;
    }),
  );
}

export function identiconTone(seed: string): IdenticonTone {
  return IDENTICON_TONES[(hash32(`tone:${seed}`) >>> 3) % IDENTICON_TONES.length] ?? 'foreground';
}

/** What to draw from: the key fingerprint, else the Zynd ID, else the draft ID. */
export function identiconSeed(ids: { fingerprint?: string | null; zyndId?: string | null; draftId?: string | null }): string {
  return ids.fingerprint || ids.zyndId || ids.draftId || 'unknown';
}
