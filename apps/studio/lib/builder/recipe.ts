// A ready-made assistant, set up without the builder AI (the Suggestions on the Create assistant screen). The person
// picked one of Studio's recipes (`lib/recipes.ts`) and sent its prompt unchanged, so Studio writes that frozen setup
// into their assistant: the same instructions and helpers for everyone, with their own ids filled in by the same
// guarded path every build uses (`relay.saveAgent`: policy check before and after, their own credentials, their own
// wallet paying). It emits the same events as a build, so the screen draws it the same way, paced so a person can
// follow it. Costs no OpenAI and nothing from the assistant's credit.
import { AgentError, type AgentService } from '../agents/service';
import type { AssistantPurpose } from '../contracts';
import { copy } from '../copy';
import { RelayRefusal } from '../n8n/relay';
import { fromMicro, toMicro } from '../n8n/runs';
import type { HelperCard } from '../registry';
import type { Recipe } from '../recipes';
import type { Helper } from '../types';
import type { BuildEvent, Part, PartState } from './events';
import type { AgentSpec } from './workflow-json';

export interface RecipeDeps {
  agents: Pick<AgentService, 'load' | 'relayFor' | 'saveSettings'>;
  registry: { search(query: string, limit?: number): Promise<HelperCard[]> };
  /** Helper name (lower case) to its pinned network ID. */
  pins?: Map<string, string>;
  purpose?: (listingId: string, purpose: Partial<AssistantPurpose>) => void;
  log?: Pick<Console, 'info' | 'warn' | 'error'>;
  /** The pause between steps, so a person can follow them. Tests pass 0. */
  paceMs?: number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
}

/** Added to the instructions when a helper is not on the network yet: the assistant then looks for it each time it runs. */
const FIND_BY_NAME = (names: string[]) =>
  `\nIf ${names.map((n) => `"${n}"`).join(' or ')} is not one of your tools, use Find agents with that exact name, then Hire an agent to ask it. Only hire an agent with that exact name.`;

const abortable = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Stopped', 'AbortError'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        reject(new DOMException('Stopped', 'AbortError'));
      },
      { once: true },
    );
  });

/** The helper on the network for one recipe helper: the pinned ID when one is set, else the one with exactly that name. */
export async function resolveHelper(registry: RecipeDeps['registry'], name: string, pinned?: string): Promise<HelperCard | null> {
  let hits: HelperCard[];
  try {
    hits = await registry.search(name, 6);
  } catch {
    return null;
  }
  if (pinned) return hits.find((h) => h.entityId === pinned) ?? null;
  const want = name.trim().toLowerCase();
  return hits.find((h) => h.name.trim().toLowerCase() === want) ?? null;
}

/** Runs one recipe on one assistant. Never throws: it ends with a `done` or an `error` event. */
export async function runRecipe(deps: RecipeDeps, input: { agentId: string; recipe: Recipe }, emit: (e: BuildEvent) => void, signal?: AbortSignal): Promise<void> {
  const { recipe } = input;
  const pace = deps.paceMs ?? 550;
  const sleep = deps.sleep ?? abortable;
  const wait = (factor = 1) => (pace > 0 ? sleep(Math.round(pace * factor), signal) : Promise.resolve());
  const started = (deps.now ?? Date.now)();
  const b = copy.build;
  const r = copy.recipe;
  let lines = 0;
  const say = (label: string, state: 'running' | 'done' | 'failed' = 'running', id = `r${++lines}`) => {
    emit({ type: 'activity', activity: { id, label, state } });
    return id;
  };
  let outcome = 'error';

  try {
    const listing = await deps.agents.load(input.agentId);
    const relay = await deps.agents.relayFor(listing);
    if (relay.workflowId) {
      // A ready-made setup is for a new assistant only: it never replaces one that is already put together.
      emit({ type: 'text', delta: r.alreadyBuilt });
      emit({ type: 'done' });
      outcome = 'already-built';
      return;
    }

    emit({ type: 'text', delta: r.intro(recipe.name) });
    await wait(0.6);

    // 1. Find the specialists it hires.
    emit({ type: 'progress', step: 'finding' });
    const found: { want: Recipe['helpers'][number]; card: HelperCard | null }[] = [];
    for (const want of recipe.helpers) {
      const line = say(b.searching(want.name));
      const card = await resolveHelper(deps.registry, want.name, deps.pins?.get(want.name.toLowerCase()));
      found.push({ want, card });
      await wait(0.7);
      say(card ? r.found(card.name) : r.notYet(want.name), 'done', line);
    }

    const helpers: Helper[] = found.map(({ want, card }) => ({ name: card?.name ?? want.name, what: (card?.what ?? want.what).slice(0, 120), priceUsd: card?.priceUsd ?? want.priceUsd }));
    const cost = helpers.reduce((sum, h) => sum + toMicro(h.priceUsd), 0n);
    emit({
      type: 'preview',
      preview: { name: recipe.name, does: recipe.summary, helpers, costUsd: fromMicro(cost), suggestedPriceUsd: recipe.priceUsd, reads: recipe.reads, rule: recipe.rule, asksBefore: recipe.asksBefore },
    });
    await deps.agents.saveSettings(listing.id, { name: recipe.name, summary: recipe.summary, priceUsd: recipe.priceUsd });
    listing.name = recipe.name;
    deps.purpose?.(listing.id, { reads: recipe.reads, rule: recipe.rule, asksBefore: recipe.asksBefore });

    const tools = (state: PartState): Part[] =>
      helpers.map((h, i) => ({ id: `tool:${h.name}`, kind: 'helper', label: h.name, detail: h.what.slice(0, 100), priceUsd: h.priceUsd, ...(found[i]?.card ? { ref: found[i]!.card!.entityId } : {}), state }));
    const picture = (state: PartState): Part[] => [
      { id: 'network', kind: 'network', state },
      { id: 'chat', kind: 'chat', state },
      { id: 'request', kind: 'request', state },
      { id: 'brain', kind: 'brain', detail: recipe.summary, state },
      ...tools(state),
      { id: 'answer', kind: 'answer', state },
    ];
    emit({ type: 'blueprint', parts: picture('planned') });
    say(b.planned(recipe.name), 'done');
    await wait();

    // 2. Write the frozen setup into their assistant.
    emit({ type: 'progress', step: 'building' });
    const saving = say(r.saving);
    emit({ type: 'blueprint', parts: picture('building') });
    const missing = found.filter((f) => !f.card).map((f) => f.want.name);
    const spec: AgentSpec = {
      instructions: recipe.instructions + (missing.length ? FIND_BY_NAME(missing) : ''),
      helpers: found.flatMap((f) => (f.card ? [{ card: f.card, input: 'text' as const }] : [])),
      sources: [],
      web: false,
      // Fixed helpers when all are on the network; a helper that is not there yet is found by name at run time.
      network: missing.length > 0,
    };
    let saved: Awaited<ReturnType<typeof relay.saveAgent>>;
    try {
      saved = await relay.saveAgent(spec);
    } catch (err) {
      say(b.savingFailed, 'failed', saving);
      emit({ type: 'blueprint', parts: picture('planned') });
      throw err;
    }
    await wait(1.2);
    emit({ type: 'blueprint', parts: picture('ready') });
    say(b.saved, 'done', saving);

    // 3. Check it: the same rules every assistant must pass before it may run.
    emit({ type: 'progress', step: 'testing' });
    const checking = say(r.checking);
    await wait();
    if (saved.problems.length > 0) {
      deps.log?.warn(`recipe ${recipe.id}: saved with ${saved.problems.length} problem(s): ${saved.problems.join(' | ').slice(0, 400)}`);
      say(r.checkFailed, 'failed', checking);
      emit({ type: 'error', message: r.failed });
      outcome = 'problems';
      return;
    }
    say(r.checked, 'done', checking);
    await wait(0.6);

    emit({ type: 'progress', step: 'ready' });
    say(b.ready, 'done');
    emit({ type: 'text', delta: `\n\n${missing.length ? r.readyFindLater(missing.join(', ')) : r.ready(recipe.name)}` });
    emit({ type: 'done' });
    outcome = missing.length ? 'recipe-partial' : 'recipe';
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      outcome = 'stopped';
      return;
    }
    if (err instanceof AgentError && err.code === 'not-found') emit({ type: 'error', message: 'We could not find that agent.' });
    else {
      deps.log?.error(`recipe ${recipe.id}: ${err instanceof RelayRefusal ? `${err.message} ${err.problems.join(' | ')}` : ((err as Error)?.message ?? String(err))}`.slice(0, 600));
      emit({ type: 'error', message: r.failed });
    }
  } finally {
    // Counted apart from builds by the AI, so the logs show how often each path ends ready.
    deps.log?.info?.(
      JSON.stringify({ event: 'builder.outcome', agent: input.agentId, outcome, recipe: recipe.id, version: recipe.version, seconds: Math.round(((deps.now ?? Date.now)() - started) / 1000) }),
    );
  }
}
