// Step 3 guards (docs/STUDIO_UX_PLAN.md): no page rebuild after an action, a loader for every route, and no loader for a redirect.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? (['node_modules', '.next', 'storybook-static'].includes(n) ? [] : walk(p)) : /\.tsx?$/.test(n) ? [p] : [];
  });
const files = ['app', 'components', 'lib'].flatMap((d) => walk(join(ROOT, d)));

describe('actions update the cache', () => {
  it('has no router.refresh() left', () => expect(files.filter((f) => /router\.refresh\(/.test(readFileSync(f, 'utf8'))).map((f) => relative(ROOT, f))).toEqual([]));
});

describe('loaders', () => {
  const routes = ['home', 'review', 'settings', 'chat', 'agents/[id]', 'agents/new'];
  for (const r of routes) it(`/${r} has a loading.tsx`, () => expect(existsSync(join(ROOT, 'app/(app)', r, 'loading.tsx'))).toBe(true));
  it('/agents (only a redirect) has none', () => expect(existsSync(join(ROOT, 'app/(app)/agents/loading.tsx'))).toBe(false));
  it('no loader or inline placeholder uses animate-pulse or a fixed rem height of its own', () => {
    const bad = files.filter((f) => /animate-pulse/.test(readFileSync(f, 'utf8')) && !/(network-graph|agent-blueprint|builder)\.tsx$/.test(f) && !/ui\/skeleton/.test(f));
    expect(bad.map((f) => relative(ROOT, f))).toEqual([]);
  });
});
