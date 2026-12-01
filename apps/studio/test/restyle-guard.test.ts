// Restyle R9: Studio looks neutral and professional, and stays that way. These checks read the UI's source and fail if the
// old look (lavender canvas, purple everywhere, gradients, lucide icons) creeps back in, and check the words the new
// screens use. Spec: docs/studio/RESTYLE.md.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { copy } from '@/lib/copy';

const ROOT = join(import.meta.dirname, '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' || name === '.next' || name === 'storybook-static' ? [] : sources(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

const files = ['app', 'components', 'lib'].flatMap((d) => sources(join(ROOT, d)));
const BANNED: [string, RegExp][] = [
  ['lucide-react', /lucide-react/],
  ['brand-gradient', /brand-gradient/],
  ['hero-gradient-text', /hero-gradient-text/],
  ['lavender', /lavender/i],
  ['gradient button variant', /variant=("gradient"|\{?'gradient')/],
  ['raw violet-NNN palette class', /\b(?:bg|text|border|ring|from|to|via|fill|stroke)-violet-\d{2,3}\b/],
  ['raw purple palette class', /\b(?:bg|text|border|ring)-purple-\d{2,3}\b/],
  ['Star4 sparkle', /Star4/],
];

describe('the neutral look', () => {
  it('has files to read', () => expect(files.length).toBeGreaterThan(100));
  for (const [name, pattern] of BANNED) {
    it(`has no ${name}`, () => {
      const hits = files.filter((f) => pattern.test(readFileSync(f, 'utf8'))).map((f) => relative(ROOT, f));
      expect(hits).toEqual([]);
    });
  }
  it('keeps the primary action black', () => {
    const css = readFileSync(join(ROOT, 'app/globals.css'), 'utf8');
    expect(css).toMatch(/--primary:\s*#171717/);
    expect(css).not.toMatch(/--gradient-/);
  });
});

describe('the words on the new screens', () => {
  it('Home has a Chat and an Overview mode, and the sidebar no longer has Ask or Analytics', () => {
    expect(copy.home.switch.chat).toBe('Chat');
    expect(copy.home.switch.overview).toBe('Overview');
    expect(Object.keys(copy.shell.nav).sort()).toEqual(['explore', 'home', 'notebook', 'review']);
  });
  it('says "assistant", not "agent", on the toolbar and shortcuts', () => {
    const words = [copy.shell.newAssistant, copy.home.shortcuts.create.title, copy.home.shortcuts.review.body, copy.home.shortcuts.create.body];
    for (const w of words) expect(w).not.toMatch(/\bagents?\b/i);
  });
  it('labels sample surfaces as sample data', () => expect(copy.home.overview.sample).toBe('Sample data'));
  it('reads the live badge both ways', () => {
    expect(copy.shell.live.none).toBe('None live yet');
    expect(copy.shell.reviewBell(0)).toBe('Needs review');
    expect(copy.shell.reviewBell(3)).toMatch(/3/);
  });
});
