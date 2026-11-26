// Type scale guard (docs/STUDIO_UX_PLAN.md, step 1). Studio uses one family (Inter), JetBrains Mono for machine strings,
// one named size scale and the weights 400 / 500 / 600. These checks read the UI's source and fail if a serif face, a
// one-off size, a Tailwind default size or a heavy weight creeps back in.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');

function sources(dir: string, extensions: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' || name === '.next' || name === 'storybook-static' ? [] : sources(path, extensions);
    return extensions.test(name) ? [path] : [];
  });
}

const code = ['app', 'components', 'lib', '.storybook'].flatMap((d) => sources(join(ROOT, d), /\.(tsx?|mdx)$/));
const css = readFileSync(join(ROOT, 'app/globals.css'), 'utf8');
const hits = (pattern: RegExp) => code.filter((f) => pattern.test(readFileSync(f, 'utf8'))).map((f) => relative(ROOT, f));

describe('one family, one size scale', () => {
  it('has files to read', () => expect(code.length).toBeGreaterThan(100));
  it('has no serif face', () => {
    expect(hits(/\bfont-serif\b/)).toEqual([]);
    expect(hits(/Instrument Serif|instrument-serif/i)).toEqual([]);
    expect(css).not.toMatch(/--font-serif|Instrument Serif/);
  });
  it('has no one-off text sizes', () => {
    expect(hits(/\btext-\[\s*[\d.]+\s*(?:px|rem|em)\s*\]/)).toEqual([]);
    expect(hits(/\btext-\[length:/)).toEqual([]);
  });
  it('has no Tailwind default text sizes (use text-small, text-body, text-title ...)', () => {
    expect(hits(/(?<![-\w])(?:[a-z]+:)*text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)(?![-\w])/)).toEqual([]);
  });
  it('has none of the retired size names', () => expect(hits(/(?<![-\w])text-(?:hero|chat-user|doc-title|chat-assistant|micro)(?![-\w])/)).toEqual([]));
  it('keeps weights to 400, 500 and 600', () => {
    expect(hits(/\bfont-(?:thin|extralight|light|bold|extrabold|black)\b/)).toEqual([]);
    expect(css).not.toMatch(/font-weight:\s*(?:[1-3]00|[7-9]00)\b|--text-[\w-]+--font-weight:\s*(?:[1-3]00|[7-9]00)\b/);
  });
  it('has no italic display face', () => expect(hits(/(?<![-\w])italic(?![-\w])/)).toEqual([]));
});

describe('the scale in globals.css', () => {
  const size = (name: string) => css.match(new RegExp(`--text-${name}:\\s*([\\d.]+)rem;\\s*--text-${name}--line-height:\\s*([\\d.]+)rem`));
  const px = (rem: string) => Math.round(parseFloat(rem) * 16);
  const expected: Record<string, [number, number]> = {
    display: [36, 44],
    heading: [24, 32],
    title: [18, 26],
    lead: [20, 28],
    body: [16, 24],
    small: [14, 20],
    caption: [12, 16],
  };
  for (const [name, [fontPx, linePx]] of Object.entries(expected)) {
    it(`text-${name} is ${fontPx}/${linePx}`, () => {
      const m = size(name);
      expect(m, `--text-${name} is missing`).not.toBeNull();
      expect([px(m![1] as string), px(m![2] as string)]).toEqual([fontPx, linePx]);
    });
  }
  it('switches the Tailwind default sizes off', () => expect(css).toMatch(/--text-\*:\s*initial/));
  it('makes text-body the default on body', () => expect(css).toMatch(/body\s*\{[^}]*\btext-body\b/));
  it('points the mono font at JetBrains Mono', () => expect(css).toMatch(/--font-mono:\s*'JetBrains Mono Variable'/));
  it('never shows a size under 12px', () => {
    for (const m of css.matchAll(/--text-[\w-]+:\s*([\d.]+)rem;/g)) expect(parseFloat(m[1] as string) * 16).toBeGreaterThanOrEqual(12);
  });
});
