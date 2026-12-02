import { beforeEach, describe, expect, it } from 'vitest';
import { AgentService } from '@/lib/agents/service';
import type { BuildEvent } from '@/lib/builder/events';
import { resolveHelper, runRecipe, type RecipeDeps } from '@/lib/builder/recipe';
import { copy } from '@/lib/copy';
import { normalisePrompt, parseHelperPins, recipeById, recipeCostUsd, recipeFor, RECIPES } from '@/lib/recipes';
import type { HelperCard } from '@/lib/registry';
import { sampleRecipeScript } from '@/lib/sample';
import type { StudioSession } from '@/lib/session-cookie';
import { FakeGateway } from './helpers/fakeGateway';
import { FakeMcp } from './helpers/fakeMcp';
import { ZYND_CRED, ctx, goodWorkflow } from './helpers/readback';

const card = (name: string, id: string, priceUsd: string): HelperCard => ({ entityId: id, name, what: `${name} does its job.`, category: 'compliance', priceUsd });
const EMAIL = card('Email Sender Check', 'zns:email0000000000000001', '0.03');
const COUNTERPARTY = card('Counterparty Check', 'zns:counterparty00000000001', '0.12');
const WALLET = card('Wallet Risk Screener', 'zns:wallet000000000000000001', '0.04');
const LOOKALIKE = card('Email Sender Check', 'zns:lookalike0000000000001', '0.01');
const shield = recipeById('supplier-shield')!;

describe('the ready-made assistants', () => {
  it('each has a summary the network accepts, a name, a prompt and at least one helper', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(4);
    for (const r of RECIPES) {
      expect(r.summary.length, r.id).toBeLessThanOrEqual(200);
      expect(r.name.length, r.id).toBeLessThanOrEqual(100);
      expect(r.instructions.length, r.id).toBeLessThanOrEqual(2000);
      expect(r.helpers.length, r.id).toBeGreaterThan(0);
      expect(r.helpers.length, r.id).toBeLessThanOrEqual(3);
      expect(Number(r.priceUsd), r.id).toBeLessThanOrEqual(0.25 + 0.05 + 1e-9);
      // The maker earns something on every use.
      expect(Number(r.priceUsd), r.id).toBeGreaterThan(Number(recipeCostUsd(r.helpers)));
    }
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it('Supplier Shield is the story’s build prompt, priced within what another assistant may pay for one hire', () => {
    expect(shield.featured).toBe(true);
    expect(shield.prompt).toMatch(/^Check a supplier's payment request before I pay it\./);
    expect(shield.helpers.map((h) => h.name)).toEqual(['Email Sender Check', 'Counterparty Check', 'Wallet Risk Screener']);
    expect(shield.priceUsd).toBe('0.25');
    expect(recipeCostUsd(shield.helpers)).toBe('0.19');
  });

  it('is used only for its exact prompt (spacing and curly quotes aside) and a known id', () => {
    expect(recipeFor('supplier-shield', shield.prompt)).toBe(shield);
    expect(recipeFor('supplier-shield', `  ${shield.prompt.replace(/ /g, '  ').replace(/'/g, '’')}\n`)).toBe(shield);
    expect(recipeFor('supplier-shield', `${shield.prompt} Also check Germany.`)).toBeUndefined();
    expect(recipeFor('supplier-shield', RECIPES[1]!.prompt)).toBeUndefined();
    expect(recipeFor('no-such-recipe', shield.prompt)).toBeUndefined();
    expect(recipeFor(undefined, shield.prompt)).toBeUndefined();
    expect(recipeFor('supplier-shield', 42)).toBeUndefined();
    expect(normalisePrompt(' a \n b ')).toBe('a b');
  });

  it('reads pinned helper ids and ignores anything that is not a network ID', () => {
    const pins = parseHelperPins('Email Sender Check=zns:email0000000000000001; Wallet Risk Screener = not-an-id;bad;=zns:x');
    expect([...pins]).toEqual([['email sender check', 'zns:email0000000000000001']]);
    expect(parseHelperPins(undefined).size).toBe(0);
  });

  it('preview mode plays the same steps as a real setup', () => {
    const steps = sampleRecipeScript(shield)
      .map(([, e]) => e)
      .filter((e): e is Extract<BuildEvent, { type: 'progress' }> => e.type === 'progress')
      .map((e) => e.step);
    expect(steps).toEqual(['finding', 'building', 'testing', 'ready']);
  });
});

describe('resolveHelper', () => {
  it('takes the exact name, never a look-alike name, and only the pinned one when pinned', async () => {
    const registry = { search: async () => [card('Email Sender Checker', 'zns:other00000000000000001', '0.01'), EMAIL] };
    expect(await resolveHelper(registry, 'email sender check')).toBe(EMAIL);
    expect(await resolveHelper({ search: async () => [LOOKALIKE, EMAIL] }, 'Email Sender Check', EMAIL.entityId)).toBe(EMAIL);
    expect(await resolveHelper({ search: async () => [LOOKALIKE] }, 'Email Sender Check', EMAIL.entityId)).toBeNull();
    expect(await resolveHelper({ search: async () => [] }, 'Email Sender Check')).toBeNull();
    expect(await resolveHelper({ search: async () => Promise.reject(new Error('down')) }, 'Email Sender Check')).toBeNull();
  });
});

describe('runRecipe', () => {
  let gw: FakeGateway;
  let mcp: FakeMcp;
  let session: StudioSession;
  let events: BuildEvent[];
  let agentId: string;
  let logged: string[];
  let n = 0;

  const deps = (cards: HelperCard[], over: Partial<RecipeDeps> = {}): RecipeDeps => ({
    agents: new AgentService(
      { gateway: gw, mcp, workflows: mcp.writer(), findCredentialId: async () => ZYND_CRED, treasury: null, starterCreditUsd: '1', starterCreditMaxAgents: 3, openAiCredentialId: ctx.openAiCredentialId, agentModel: ctx.agentModel, dataSources: ctx.dataSources, maxCallPriceUsd: ctx.maxCallPriceUsd },
      session,
    ),
    registry: { search: async (q: string) => cards.filter((c) => c.name.toLowerCase().includes(q.toLowerCase().split(' ')[0]!)) },
    paceMs: 0,
    log: { info: (s: string) => void logged.push(s), warn: () => {}, error: () => {} },
    ...over,
  });
  const run = (cards: HelperCard[], over: Partial<RecipeDeps> = {}) => runRecipe(deps(cards, over), { agentId, recipe: shield }, (e) => void events.push(e));
  const written = () => JSON.stringify(mcp.callsTo('rest:create')[0]?.args ?? null);

  beforeEach(() => {
    gw = new FakeGateway();
    mcp = new FakeMcp();
    session = { uid: `user-r${++n}`, did: 'zns:dev:ada', handle: 'ada-x7k2', name: 'Ada', email: 'a@example.com' };
    events = [];
    logged = [];
    agentId = gw.seed({ tags: ['zynd-studio'], name: 'New agent' }).id;
  });

  it('writes the frozen setup with the person’s own ids and fixed helpers, names it, and ends ready, without any AI', async () => {
    const purposes: unknown[] = [];
    await run([EMAIL, COUNTERPARTY, WALLET], { purpose: (_id, p) => void purposes.push(p) });
    expect(events.filter((e) => e.type === 'progress').map((e) => (e as { step: string }).step)).toEqual(['finding', 'building', 'testing', 'ready']);
    expect(events.at(-1)).toEqual({ type: 'done' });
    expect(events.some((e) => e.type === 'error')).toBe(false);

    const preview = events.find((e) => e.type === 'preview') as Extract<BuildEvent, { type: 'preview' }>;
    expect(preview.preview).toMatchObject({ name: 'Supplier Shield', suggestedPriceUsd: '0.25' });
    expect(Number(preview.preview.costUsd)).toBeCloseTo(0.19, 6);
    expect(gw.listings[0]).toMatchObject({ name: 'Supplier Shield', summary: shield.summary, priceUsd: '0.25', workflowId: 'wf-1' });
    expect(purposes).toEqual([{ reads: shield.reads, rule: shield.rule, asksBefore: shield.asksBefore }]);

    const body = written();
    expect(body).toContain(agentId);
    for (const c of [EMAIL, COUNTERPARTY, WALLET]) expect(body).toContain(c.entityId);
    expect(body).toContain('You are Supplier Shield');
    // All helpers were found, so no runtime search step is added.
    expect(body).not.toContain('searchAgents');
    expect(JSON.parse(logged.at(-1)!)).toMatchObject({ event: 'builder.outcome', agent: agentId, outcome: 'recipe', recipe: 'supplier-shield', version: 1 });
  });

  it('a helper not on the network yet is found by name when it runs, and the person is told so', async () => {
    await run([EMAIL, COUNTERPARTY]);
    const body = written();
    expect(body).toContain('searchAgents');
    expect(body).toContain('Find agents with that exact name');
    expect(body).not.toContain(WALLET.entityId);
    const lastText = events.filter((e) => e.type === 'text').at(-1) as { delta: string };
    expect(lastText.delta).toContain('Wallet Risk Screener');
    expect(JSON.parse(logged.at(-1)!)).toMatchObject({ outcome: 'recipe-partial' });
  });

  it('never replaces an assistant that is already set up', async () => {
    gw.listings[0]!.workflowId = 'wf-1';
    mcp.workflow = goodWorkflow();
    await run([EMAIL, COUNTERPARTY, WALLET]);
    expect(events).toEqual([{ type: 'text', delta: copy.recipe.alreadyBuilt }, { type: 'done' }]);
    expect(mcp.callsTo('rest:create')).toEqual([]);
    expect(mcp.callsTo('rest:replace')).toEqual([]);
  });

  it('says so in plain words when it cannot be saved', async () => {
    mcp.failTool['rest:create'] = 'n8n exploded at /opt/app';
    await run([EMAIL, COUNTERPARTY, WALLET]);
    const err = events.find((e) => e.type === 'error') as { message: string };
    expect(err.message).toBe(copy.recipe.failed);
    expect(events.some((e) => e.type === 'done')).toBe(false);
    expect(events.filter((e) => e.type === 'progress').map((e) => (e as { step: string }).step)).not.toContain('ready');
  });

  it('stops quietly when the person stops it', async () => {
    const controller = new AbortController();
    const p = runRecipe(deps([EMAIL, COUNTERPARTY, WALLET], { paceMs: 50 }), { agentId, recipe: shield }, (e) => void events.push(e), controller.signal);
    controller.abort();
    await p;
    expect(events.some((e) => e.type === 'error' || e.type === 'done')).toBe(false);
    expect(mcp.callsTo('rest:create')).toEqual([]);
  });
});
