'use client';

import { ArrowRight, ArrowUp, Bot, ChevronDown, Loader2, Square, X } from '@/components/icons';
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AgentBlueprint, BuildActivity, partsFromDraft } from '@/components/agent-blueprint';
import { AssistantAvatar } from '@/components/ds/page';
import { CopyButton } from '@/components/ds/identity';
import { BuilderBodySkeleton } from '@/components/ds/skeletons';
import { RECIPE_ICON, RecipeSuggestions } from '@/components/recipe-suggestions';
import { applyEvent, currentActivity, decodeEvents, newView, type Activity, type BuildEvent, type BuildView, type Part, type Preview } from '@/lib/builder/events';
import { apiMessage, copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { refreshAssistants, useQueryClient } from '@/lib/queries';
import { normalisePrompt, RECIPES, recipeById, recipeCostUsd, type Recipe } from '@/lib/recipes';
import { SAMPLE_BUILD, SAMPLE_BUILD_ASK, SAMPLE_EDIT, sampleBuildScript, sampleEditScript, sampleRecipeScript } from '@/lib/sample';
import { useStoredText } from '@/lib/use-stored';
import type { BuilderMode, Helper } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Msg {
  role: 'user' | 'agent';
  text: string;
}

interface Draft {
  name?: string;
  does?: string;
  helpers: readonly Helper[];
  costUsd?: string;
  /** What Studio suggests charging (C16). */
  suggestedPriceUsd?: string;
}

interface Saved {
  messages: Msg[];
  draft: Draft;
  step: number;
  thread: string | null;
  /** A message still being worked on by the server when this was saved (S5.2). */
  jobId?: string;
  /** The last job already shown, so it is not shown twice. */
  doneJob?: string;
  /** The picture of the agent and the activity of the last message (S5.3). */
  parts?: Part[];
  activity?: Activity[];
  /** The ready-made setup this assistant was made from, when it was. */
  recipe?: string;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const draftOf = (p: Preview): Draft => ({ name: p.name, does: p.does, helpers: p.helpers, costUsd: p.costUsd, suggestedPriceUsd: p.suggestedPriceUsd });
const toMicroUsd = (v: string) => Math.round(Number(v) * 1_000_000) || 0;
const fromMicroUsd = (n: number) => (n / 1_000_000).toFixed(2);

/** The chat bubbles one builder message adds: the question, the reply, and how it ended. */
function bubblesOf(v: BuildView): Msg[] {
  const out: Msg[] = [{ role: 'user', text: v.message }];
  if (v.reply.trim()) out.push({ role: 'agent', text: v.reply.trim() });
  if (v.live) out.push({ role: 'agent', text: copy.edit.live[v.live] });
  if (v.error) out.push({ role: 'agent', text: v.error });
  return out;
}

/** Reads one stream of numbered events into `onView`. Resolves true when the job said it had ended. */
async function readJob(res: Response, start: BuildView, onView: (v: BuildView) => void): Promise<{ view: BuildView; ended: boolean }> {
  let view = start;
  if (!res.body) return { view, ended: false };
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const { events, rest } = decodeEvents(buf);
    buf = rest;
    for (const e of events) {
      if (e.type === 'ping' || (typeof e.seq === 'number' && e.seq <= view.seq)) continue;
      view = applyEvent(view, e);
      onView(view);
    }
  }
  return { view, ended: view.status !== 'running' };
}

/** An error whose text is already plain words, so it may be shown as it is. Anything else becomes a generic line. */
class PlainError extends Error {}
const plainOf = (err: unknown): string => (err instanceof PlainError ? err.message : err instanceof TypeError ? copy.errors.network : copy.errors.generic);
const storeKey = (agentId: string) => `studio.build.${agentId}`;

function parseSaved(raw: string | null | undefined): Saved | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<Saved>;
    if (!Array.isArray(s.messages) || typeof s.step !== 'number') return null;
    return {
      messages: s.messages.slice(-60),
      draft: s.draft ?? { helpers: [] },
      step: s.step >= 5 ? 5 : 0,
      thread: s.thread ?? null,
      ...(typeof s.jobId === 'string' ? { jobId: s.jobId } : {}),
      ...(typeof s.doneJob === 'string' ? { doneJob: s.doneJob } : {}),
      ...(Array.isArray(s.parts) ? { parts: s.parts.slice(0, 40) } : {}),
      ...(Array.isArray(s.activity) ? { activity: s.activity.slice(-40) } : {}),
      ...(typeof s.recipe === 'string' && recipeById(s.recipe) ? { recipe: s.recipe } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * The Create agent screen. In preview it plays a short scripted build with sample content, so the look and the flow
 * can be judged. In live mode the first message creates the agent, then the builder works on it and streams back.
 * With `editing` it is the Make changes tab of an agent that already exists: the same chat, with the progress list
 * only, since the agent's own page already shows its name and what it does.
 */
export function Builder(props: { mode: BuilderMode; agentId?: string; initialIdea?: string; initialRecipe?: string; editing?: { live: boolean } }) {
  // Come back to the same conversation after a reload (kept in this browser, per agent).
  const raw = useStoredText(props.mode === 'live' && props.agentId ? storeKey(props.agentId) : null);
  if (raw === undefined) return <BuilderBodySkeleton />;
  return <BuilderView {...props} saved={parseSaved(raw)} />;
}

function BuilderView({
  mode,
  agentId: initialAgentId,
  initialIdea,
  initialRecipe,
  editing,
  saved,
}: {
  mode: BuilderMode;
  agentId?: string;
  initialIdea?: string;
  initialRecipe?: string;
  editing?: { live: boolean };
  saved: Saved | null;
}) {
  const client = useQueryClient();
  const [messages, setMessages] = useState<Msg[]>(saved?.messages ?? []);
  // A suggestion picked from the list: its prompt goes into the composer, and sending it unchanged sets it up as it is.
  const [picked, setPicked] = useState<Recipe | null>(() => (editing || saved?.messages.length ? null : (recipeById(initialRecipe) ?? null)));
  const [usedRecipe, setUsedRecipe] = useState<string | undefined>(saved?.recipe);
  const [input, setInput] = useState(picked?.prompt ?? initialIdea ?? '');
  const [draft, setDraft] = useState<Draft>(saved?.draft ?? { helpers: [] });
  const [step, setStep] = useState(editing ? 0 : (saved?.step ?? 0)); // 0 not started; 1..4 = the step in progress; 5 = all done
  const [parts, setParts] = useState<Part[]>(saved?.parts ?? []);
  const [activity, setActivity] = useState<Activity[]>(saved?.activity ?? []);
  const [agentId, setAgentId] = useState<string | undefined>(initialAgentId);
  const [thread, setThread] = useState<string | null>(saved?.thread ?? null);
  // The message the server is working on now (S5.2). It runs on the server: a reload only reattaches to it.
  const [job, setJob] = useState<BuildView | null>(null);
  const [doneJob, setDoneJob] = useState<string | undefined>(saved?.doneJob);
  const [pendingJob, setPendingJob] = useState<string | undefined>(saved?.jobId);
  const [stopping, setStopping] = useState(false);
  const [lastFailed, setLastFailed] = useState(false);
  const alive = useRef(true);
  const endRef = useRef<HTMLDivElement>(null);
  const live = mode === 'live';
  const demo = mode === 'preview';

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const jobId = job?.id ?? pendingJob;
  useEffect(() => {
    if (!live || !agentId) return;
    try {
      const value: Saved = { messages: messages.slice(-60), draft, step, thread, parts, activity, ...(jobId ? { jobId } : {}), ...(doneJob ? { doneJob } : {}), ...(usedRecipe ? { recipe: usedRecipe } : {}) };
      window.localStorage.setItem(storeKey(agentId), JSON.stringify(value));
    } catch {
      /* storage is a convenience: without it the chat just does not come back after a reload */
    }
  }, [live, agentId, messages, draft, step, thread, parts, activity, jobId, doneJob, usedRecipe]);

  const thinking = job?.status === 'running';
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking, job?.reply]);

  /** A message that has ended becomes part of the chat for good. */
  const settle = useCallback(
    (v: BuildView) => {
      if (!alive.current) return;
      setMessages((prev) => [...prev, ...bubblesOf(v)]);
      if (v.thread) setThread(v.thread);
      if (v.preview) setDraft(draftOf(v.preview));
      if (v.parts.length) setParts(v.parts);
      if (v.activity.length) setActivity(v.activity);
      setStep(v.step);
      setDoneJob(v.id);
      setLastFailed(v.status === 'error');
      setPendingJob(undefined);
      setJob(null);
      setStopping(false);
      if (v.live === 'updated') toast.success(copy.edit.live.updated);
      // What the agent is called and what it does may have changed: the page above the chat and the sidebar show them,
      // so the browser's list of assistants is read again.
      void refreshAssistants(client);
    },
    [client],
  );

  /** Follows a job until it ends, picking the stream up again when it drops (a proxy, a sleeping laptop). */
  const follow = useCallback(
    async (id: string, first: Response | null, start: BuildView) => {
      let view = start;
      const show = (v: BuildView) => alive.current && setJob(v);
      show(view);
      let res = first;
      for (let attempt = 0; alive.current; attempt++) {
        try {
          res ??= await fetch(`/api/agents/${encodeURIComponent(id)}/build?after=${view.seq}`, { cache: 'no-store' });
          if (res.status === 404) break; // the server no longer has it (it restarted)
          if (!res.ok) throw new PlainError(apiMessage(((await res.json().catch(() => ({}))) as { error?: string }).error));
          const out = await readJob(res, view, show);
          view = out.view;
          if (out.ended) return settle(view);
          attempt = 0;
        } catch (err) {
          if (err instanceof PlainError) return settle({ ...view, status: 'error', error: err.message });
        }
        res = null;
        await wait(Math.min(1000 * 2 ** attempt, 15_000));
      }
      if (alive.current) settle({ ...view, status: 'error', error: copy.errors.cutOff });
    },
    [settle],
  );

  // Coming back to this screen: show a message the server is still working on, or how one ended while away.
  useEffect(() => {
    if (!live || !initialAgentId) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/agents/${encodeURIComponent(initialAgentId)}/build`, { cache: 'no-store' }).catch(() => null);
      const body = res?.ok ? ((await res.json().catch(() => null)) as { job?: BuildView | null } | null) : null;
      if (cancelled || !alive.current || !body) return;
      const found = body.job ?? null;
      if (found && found.id !== saved?.doneJob) {
        if (found.status === 'running') void follow(initialAgentId, null, found);
        else settle(found);
      } else if (saved?.jobId && saved.jobId !== found?.id) {
        // It was being worked on when this screen closed, and the server no longer knows it.
        setMessages((prev) => [...prev, { role: 'agent', text: copy.errors.cutOff }]);
        setPendingJob(undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Once, on arrival: later messages are followed by `sendLive`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const asked = messages.filter((m) => m.role === 'user').length;
  const composerId = useId();

  /** Preview mode: plays a scripted message through the same view a real build uses. */
  async function play(text: string, script: [number, BuildEvent][]) {
    let v = newView(`sample-${Date.now()}`, text, Date.now());
    setJob(v);
    for (const [ms, e] of script) {
      if (ms) await wait(ms);
      if (!alive.current) return;
      v = applyEvent(v, e);
      setJob(v);
    }
    settle(v);
  }

  /** Scripted build for preview mode: two questions first, then the build. */
  async function sendDemo(text: string) {
    if (asked === 0) {
      await play(text, SAMPLE_BUILD_ASK);
      if (alive.current) setDraft((d) => ({ ...d, name: SAMPLE_BUILD.agent.name }));
      return;
    }
    await play(text, sampleBuildScript());
  }

  /** The real thing: make the agent on the first message, then start the builder's work on the server and follow it. */
  async function sendLive(text: string, recipeId?: string) {
    const startView = (id: string) => newView(id, text, Date.now());
    // Shown at once; replaced by the server's job as soon as it answers.
    setJob(startView('starting'));
    setStep(0);
    let id = agentId;
    try {
      if (!id) {
        const res = await fetch('/api/agents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string; credit?: { status: string; amountUsd?: string; reason?: string } };
        if (!res.ok || !body.id) throw new PlainError(apiMessage(body.error));
        id = body.id;
        setAgentId(id);
        // The new assistant shows in the sidebar at once.
        void refreshAssistants(client);
        window.history.replaceState(null, '', `/agents/new?agent=${encodeURIComponent(id)}`);
        if (body.credit?.status === 'sent') toast.success(copy.create.creditSent(formatUsd(body.credit.amountUsd)));
        else if (body.credit?.status === 'failed' || body.credit?.reason === 'low-balance') toast(copy.create.creditNone);
      }

      const res = await fetch(`/api/agents/${encodeURIComponent(id)}/build`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, thread, ...(recipeId ? { recipe: recipeId } : {}) }),
      });
      if (res.status === 409) {
        // Already being worked on (another tab, or a double send): follow that one instead.
        setJob(null);
        const snap = (await fetch(`/api/agents/${encodeURIComponent(id)}/build`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null)) as { job?: BuildView | null } | null;
        if (snap?.job?.status === 'running') return void (await follow(id, null, snap.job));
        throw new PlainError(copy.errors.busy);
      }
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new PlainError(apiMessage(body.error));
      }
      const jobIdHeader = res.headers.get('X-Build-Job') ?? crypto.randomUUID();
      setPendingJob(jobIdHeader);
      await follow(id, res, startView(jobIdHeader));
    } catch (err) {
      settle({ ...startView(`failed-${Date.now()}`), status: 'error', error: plainOf(err) });
    }
  }

  /** Asks the server to stop the message it is working on. The stream then ends with a plain note. */
  async function stop() {
    if (!agentId || stopping) return;
    setStopping(true);
    await fetch(`/api/agents/${encodeURIComponent(agentId)}/build`, { method: 'DELETE' }).catch(() => null);
  }

  /** The suggestion the composer holds right now: only while its text is unchanged. */
  const recipe = !editing && picked && normalisePrompt(input) === normalisePrompt(picked.prompt) ? picked : null;

  function pick(r: Recipe) {
    setPicked(r);
    setInput(r.prompt);
    requestAnimationFrame(() => document.getElementById(composerId)?.focus({ preventScroll: true }));
  }

  /** Puts text in the composer and the cursor after it. */
  function fill(text: string) {
    setInput(text);
    requestAnimationFrame(() => {
      const el = document.getElementById(composerId) as HTMLTextAreaElement | null;
      el?.focus();
      el?.setSelectionRange(text.length, text.length);
    });
  }

  function clearPick() {
    setPicked(null);
    setInput('');
  }

  async function send() {
    const text = input.trim();
    if (!text || thinking || mode === 'off') return;
    if (demo && step > 0) return;
    const using = asked === 0 ? recipe : null;
    setInput('');
    setPicked(null);
    if (using) setUsedRecipe(using.id);
    if (demo) await (editing ? play(text, sampleEditScript()) : using ? play(text, sampleRecipeScript(using)) : sendDemo(text));
    else await sendLive(text, using?.id);
  }

  const shown = job ? [...messages, ...bubblesOf(job)] : messages;
  const view = job?.preview ? draftOf(job.preview) : draft;
  const atStep = job ? job.step : step;
  const done = atStep === 5;
  const empty = !view.name && !view.does && view.helpers.length === 0;
  const locked = mode === 'off' || (demo && step > 0);
  const madeFrom = recipeById(usedRecipe);
  const stepLabels = editing ? copy.edit.steps : madeFrom ? copy.create.recipeSteps : copy.create.steps;
  const chatTitle = editing ? copy.edit.chatTitle : copy.create.chatTitle;
  const placeholder = editing ? copy.edit.placeholder : done && live ? copy.create.continueHint : copy.create.placeholder;
  // The picture: what this message has shown so far, else the last one, else what the preview card knows.
  const picture = job?.parts.length ? job.parts : parts.length ? parts : !empty && !editing ? partsFromDraft(view.helpers, done) : [];
  const lines = job ? job.activity : activity;
  const working = (job && currentActivity(job)?.label) || copy.agent.working;
  const failed = !thinking && !done && lastFailed;
  const status: StatusKind = thinking ? 'working' : done ? 'ready' : failed ? 'failed' : 'idle';
  const started = Boolean(editing) || shown.length > 0 || thinking;
  const assistantHref = demo ? '/agents/sample-supplier-check' : `/agents/${agentId ?? ''}`;

  const composer = (
    <BuildComposer
      id={composerId}
      value={input}
      onChange={setInput}
      onSend={() => void send()}
      placeholder={placeholder}
      label={chatTitle}
      sendLabel={editing ? copy.create.send : copy.create.build}
      disabled={locked}
      busy={thinking}
      compact={started}
      recipe={recipe}
      edited={Boolean(picked && !recipe)}
      onClear={clearPick}
    />
  );

  const panel = (
    <AssistantPanel
      status={status}
      started={started}
      editing={Boolean(editing)}
      picked={recipe}
      view={view}
      stepLabels={stepLabels}
      atStep={atStep}
      picture={picture}
      lines={lines}
      done={done}
      href={assistantHref}
      sample={madeFrom?.sample}
      onNew={!editing && done ? '/agents/new' : undefined}
    />
  );

  if (mode === 'off') {
    return <p className="rounded-card border border-dashed border-border p-5 text-body text-muted-foreground">{copy.create.notReady}</p>;
  }

  if (!started) {
    return (
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          {composer}
          <RecipeSuggestions recipes={RECIPES} selected={recipe?.id ?? null} onPick={pick} disabled={locked} />
        </div>
        <aside className="lg:sticky lg:top-[calc(var(--toolbar-height)+1.5rem)] lg:max-h-[calc(100dvh-var(--toolbar-height)-3rem)] lg:overflow-y-auto lg:rounded-card">{panel}</aside>
      </div>
    );
  }

  // Changing an assistant: the right-hand card shows up once there is something to show.
  const showPanel = !editing || picture.length > 0 || thinking || lines.length > 0;
  return (
    <div className={cn('grid items-start gap-6', showPanel && 'lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]')}>
      <section
        aria-label={chatTitle}
        className={cn('flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card', editing ? 'h-[min(42rem,calc(100dvh-20rem))]' : 'h-[min(48rem,calc(100dvh-19rem))]')}
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-5">
          <h2 className="truncate text-body font-semibold">{chatTitle}</h2>
          <StatusPill status={status} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6" aria-live="polite">
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            {shown.length === 0 && !thinking ? <p className="text-body text-muted-foreground">{editing?.live ? copy.edit.introLive : copy.edit.intro}</p> : null}
            {shown.map((m, i) => (m.role === 'user' ? <YouSaid key={i} text={m.text} /> : <StudioSaid key={i} text={m.text} />))}
            {thinking ? (
              <div className="flex items-center gap-3">
                <AssistantAvatar size="sm" />
                <p className="flex min-w-0 flex-1 items-center gap-2 text-body text-muted-foreground">
                  <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
                  <span className="min-w-0 break-words">{working}</span>
                </p>
                {live && job && job.id !== 'starting' && !job.id.startsWith('sample-') ? (
                  <Button variant="outline" size="sm" onClick={() => void stop()} disabled={stopping}>
                    <Square className="size-3" aria-hidden />
                    {copy.create.stop}
                  </Button>
                ) : null}
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
        </div>
        <div className="shrink-0 border-t border-border bg-background/60 p-3">
          {demo && !editing && asked === 1 && step === 0 && !thinking && !madeFrom ? (
            <SuggestionChip text={SAMPLE_BUILD.followUp} onPick={fill} />
          ) : null}
          {demo && editing && asked === 0 && !thinking ? <SuggestionChip text={SAMPLE_EDIT.suggestion} onPick={fill} /> : null}
          {composer}
        </div>
      </section>
      {showPanel ? <aside className="lg:sticky lg:top-[calc(var(--toolbar-height)+1.5rem)] lg:max-h-[calc(100dvh-var(--toolbar-height)-3rem)] lg:overflow-y-auto lg:rounded-card">{panel}</aside> : null}
    </div>
  );
}

type StatusKind = 'idle' | 'working' | 'ready' | 'failed';

function StatusPill({ status }: { status: StatusKind }) {
  const label = copy.create.status[status];
  if (status === 'working')
    return (
      <Badge variant="in-progress">
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
        {label}
      </Badge>
    );
  return <Badge variant={status === 'ready' ? 'live' : status === 'failed' ? 'held' : 'draft'}>{label}</Badge>;
}

/** What the person wrote: a quiet bubble on the right. */
function YouSaid({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-md bg-track px-4 py-2.5 text-body break-words whitespace-pre-wrap">{text}</p>
    </div>
  );
}

/** What Studio answered: plain text beside its mark, like a short note. */
function StudioSaid({ text }: { text: string }) {
  return (
    <div className="flex gap-3">
      <AssistantAvatar size="sm" />
      <p className="min-w-0 flex-1 pt-0.5 text-body break-words whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function SuggestionChip({ text, onPick }: { text: string; onPick: (text: string) => void }) {
  return (
    <div className="mb-2 flex">
      <Button variant="outline" size="xs" onClick={() => onPick(text)}>
        {text}
      </Button>
    </div>
  );
}

/** The one place to write: a roomy box on the start screen, a slim one under the conversation. */
function BuildComposer({
  id,
  value,
  onChange,
  onSend,
  placeholder,
  label,
  sendLabel,
  disabled,
  busy,
  compact,
  recipe,
  edited,
  onClear,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  placeholder: string;
  label: string;
  sendLabel: string;
  disabled: boolean;
  busy: boolean;
  compact: boolean;
  recipe: Recipe | null;
  edited: boolean;
  onClear: () => void;
}) {
  const can = !disabled && !busy && value.trim().length > 0;
  const RecipeIcon = recipe ? RECIPE_ICON[recipe.icon] : null;
  const send = (
    <Button type="submit" size={compact ? 'icon' : 'sm'} disabled={!can} aria-label={sendLabel} title={sendLabel} data-tour="builder-send" className={compact ? 'shrink-0' : undefined}>
      {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ArrowUp aria-hidden />}
      {compact ? null : busy ? copy.create.building : sendLabel}
    </Button>
  );
  return (
    <form
      className={cn(
        'rounded-card border border-border bg-surface shadow-raised transition-[border-color,box-shadow] duration-150 focus-within:border-foreground/30 focus-within:ring-[3px] focus-within:ring-foreground/5',
        compact && 'flex items-end gap-2 p-1.5',
      )}
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      {!compact && (recipe || edited) ? (
        <div className="flex items-center gap-2 px-4 pt-3">
          {recipe && RecipeIcon ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md bg-track py-1 pr-1 pl-2 text-caption font-medium">
              <RecipeIcon className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{copy.create.readyMadeChip(recipe.name)}</span>
              <button type="button" onClick={onClear} aria-label={copy.create.clear} title={copy.create.clear} className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-border hover:text-foreground">
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ) : null}
          {edited ? <span className="text-caption text-muted-foreground">{copy.create.editedNote}</span> : null}
        </div>
      ) : null}
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSend();
          }
        }}
        placeholder={placeholder}
        rows={compact ? 1 : 4}
        maxLength={2000}
        disabled={disabled}
        className={cn('resize-none rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0 md:text-body', compact ? 'max-h-40 min-h-10 flex-1 px-2 py-2' : 'max-h-72 min-h-32 px-4 py-3')}
      />
      {compact ? (
        send
      ) : (
        <div className="flex items-center justify-between gap-3 px-3 pb-3">
          <p className="min-w-0 truncate pl-1 text-caption text-muted-foreground">{recipe ? copy.create.readyMadeNote : copy.create.enterHint}</p>
          {send}
        </div>
      )}
    </form>
  );
}

/** The right-hand card: what the assistant is, how far it got, and what it will cost. One card, evenly spaced sections. */
function AssistantPanel({
  status,
  started,
  editing,
  picked,
  view,
  stepLabels,
  atStep,
  picture,
  lines,
  done,
  href,
  sample,
  onNew,
}: {
  status: StatusKind;
  started: boolean;
  editing: boolean;
  picked: Recipe | null;
  view: Draft;
  stepLabels: readonly string[];
  atStep: number;
  picture: Part[];
  lines: Activity[];
  done: boolean;
  href: string;
  sample?: string;
  onNew?: string;
}) {
  const p = copy.create.plan;
  // Before anything is sent, a picked suggestion shows what it will be; otherwise what the build has shown so far.
  const preview = !started && picked ? { name: picked.name, does: picked.summary, helpers: picked.helpers, costUsd: recipeCostUsd(picked.helpers), suggestedPriceUsd: picked.priceUsd } : view;
  const rule = !started && picked ? picked.rule : undefined;
  const hasPreview = Boolean(preview.name || preview.does || preview.helpers.length);
  const cost = preview.costUsd && toMicroUsd(preview.costUsd) > 0 ? preview.costUsd : undefined;
  const price = cost && preview.suggestedPriceUsd ? preview.suggestedPriceUsd : undefined;

  return (
    <section aria-label={p.title} className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
      <header className="flex h-14 items-center justify-between gap-3 px-5">
        <h2 className="text-body font-semibold">{p.title}</h2>
        {started ? <StatusPill status={status} /> : picked ? <Badge variant="secondary">{copy.create.suggestions.readyMade}</Badge> : null}
      </header>

      {started && (atStep > 0 || status === 'working' || done) ? (
        <div className="px-5 py-4">
          <StepBar labels={stepLabels} at={atStep} />
        </div>
      ) : null}

      {!editing && hasPreview ? (
        <div className="space-y-1 px-5 py-4">
          <p className="text-title">{preview.name ?? <Pending />}</p>
          <p className="text-small text-muted-foreground">{preview.does ?? <Pending />}</p>
        </div>
      ) : null}

      {!started && !picked ? (
        <div className="space-y-4 px-5 py-4">
          <p className="text-small text-muted-foreground">{p.empty}</p>
          <div>
            <p className="mb-3 text-caption font-medium tracking-wide text-muted-foreground uppercase">{p.howTitle}</p>
            <ol className="space-y-3">
              {p.how.map((h, i) => (
                <li key={h.title} className="flex gap-3">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-caption font-medium tabular-nums">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-small font-medium">{h.title}</span>
                    <span className="block text-small text-muted-foreground">{h.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : null}

      {!started && picked ? (
        <div className="space-y-2 px-5 py-4">
          <p className="text-caption font-medium tracking-wide text-muted-foreground uppercase">{p.helpersTitle}</p>
          <ul className="space-y-1.5">
            {picked.helpers.map((h) => (
              <li key={h.name} className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2">
                <Bot className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-medium">{h.name}</span>
                  <span className="block truncate text-caption text-muted-foreground">{h.what}</span>
                </span>
                <span className="shrink-0 text-caption tabular-nums text-muted-foreground">{formatUsd(h.priceUsd)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {started && picture.length ? (
        <div className="px-5 py-4">
          <AgentBlueprint parts={picture} />
        </div>
      ) : started && !editing && !hasPreview ? (
        <p className="px-5 py-4 text-small text-muted-foreground">{copy.create.previewEmpty}</p>
      ) : null}

      {!editing && cost ? (
        <div className="grid grid-cols-2 gap-3 px-5 py-4">
          <Stat label={p.costTitle} value={formatUsd(cost)} />
          {price ? <Stat label={p.priceTitle} value={formatUsd(price)} /> : null}
          {price ? <p className="col-span-2 text-caption text-muted-foreground">{copy.create.earnAbout(formatUsd(fromMicroUsd(Math.max(0, toMicroUsd(price) - toMicroUsd(cost)))))}</p> : null}
        </div>
      ) : null}

      {rule ? (
        <div className="space-y-1 px-5 py-4">
          <p className="text-caption font-medium tracking-wide text-muted-foreground uppercase">{p.ruleTitle}</p>
          <p className="text-small">{rule}</p>
        </div>
      ) : null}

      {lines.length ? (
        <details className="group" open={status === 'working'}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3 text-small font-medium hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
            {copy.create.activityTitle}
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="max-h-64 overflow-y-auto px-5 pb-4">
            <BuildActivity items={lines} />
          </div>
        </details>
      ) : null}

      {done && !editing && sample ? (
        <div className="space-y-2 px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-caption font-medium tracking-wide text-muted-foreground uppercase">{p.tryTitle}</p>
            <CopyButton value={sample} label={p.trySample} />
          </div>
          <p className="line-clamp-4 rounded-lg bg-track px-3 py-2 text-small whitespace-pre-wrap text-muted-foreground">{sample}</p>
        </div>
      ) : null}

      {done && !editing ? (
        <div className="flex flex-col gap-2 px-5 py-4">
          <Button asChild>
            <Link href={href}>
              {copy.create.open}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          {onNew ? (
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
              <a href={onNew}>{copy.create.newOne}</a>
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-track px-3 py-2.5">
      <p className="text-caption text-muted-foreground">{label}</p>
      <p className="text-title tabular-nums">{value}</p>
    </div>
  );
}

/** The four steps as a thin bar: done, the one in progress, still to come. */
function StepBar({ labels, at }: { labels: readonly string[]; at: number }) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label={copy.create.stepsTitle}>
      {labels.map((label, i) => {
        const n = i + 1;
        const state = at > n || at === 5 ? 'done' : at === n ? 'active' : 'todo';
        return (
          <li key={label} aria-current={state === 'active' ? 'step' : undefined}>
            <div className={cn('h-1 rounded-full transition-colors duration-500', state === 'done' ? 'bg-success' : state === 'active' ? 'animate-pulse bg-primary motion-reduce:animate-none' : 'bg-muted')} />
            <span className={cn('mt-1.5 block truncate text-caption leading-tight', state === 'todo' ? 'text-muted-foreground' : 'font-medium')} title={label}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Pending() {
  return <span className="inline-block h-4 w-32 animate-pulse rounded bg-muted align-middle" aria-hidden />;
}
