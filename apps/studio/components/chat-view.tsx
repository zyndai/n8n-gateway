'use client';

// The chat page (PRD R4): document-style messages, one thread per assistant, an @ picker that only offers the
// person's own assistants, and under an answer its source receipt and the draft waiting for review.
//
// A message is sent once. Its key is made in the browser and kept while it is in flight, so a retry, a double click or
// a reload resumes the same run instead of starting (and paying for) another (docs/studio/DESIGN.md §9).
import { Building2, ChevronLeft, ClipboardCheck, Download, FileText, Info, Mail, MessageSquare, Network, Trash2 } from '@/components/icons';
import Link from 'next/link';
import { notFound, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArtifactCard, AssistantMessage, ChatComposer, ConversationColumn, PassportChip, PageTitle, UserMessage, type ArtifactAction } from '@/components/ds';
import { AnswerCard, isRichAnswer } from '@/components/answer-card';
import { MoneyMap } from '@/components/money-map';
import { useNotebookActions } from '@/components/notebook';
import { RecallChips } from '@/components/recall-chips';
import { ReportProblem } from '@/components/report-problem';
import { showRememberToast } from '@/components/remember-toast';
import { runMoney } from '@/lib/money';
import { NetworkController, useNetwork } from '@/components/network-controller';
import { usePassports } from '@/components/passport-provider';
import { timeAgo } from '@/lib/format';
import { ReceiptDetails, receiptSubtitle, receiptText } from '@/components/receipt-details';
import { ReviewDrawer } from '@/components/review-drawer';
import { useResolveInbox } from '@/components/use-inbox';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useChatShell } from '@/components/chat-shell';
import { ChatLoading } from '@/components/chat-loading';
import { DEFAULT_CHAT, latestChatId, newChatId, saveChat, threadKey, useChatHistory, } from '@/lib/chat-history';
import { newKey, runMessage, type RunOutcome } from '@/lib/chat-client';
import type { InboxItem, MentionOption, SourceReceipt } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { mentionOptions, type MentionSource } from '@/lib/mention';
import { placeKeys, readPlace, writePlace } from '@/lib/place';
import { saveCalls, type NetCall } from '@/lib/network';
import { keys, useAssistant, useAssistants, useInbox, useQueryClient } from '@/lib/queries';
import { clearActiveRun, clearPendingAsk, readActiveRun, readPendingAsk, saveActiveRun, savePendingAsk } from '@/lib/pending-ask';
import { SAMPLE_RUN, sampleInbox } from '@/lib/sample';
import { readinessOf } from '@/lib/status';
import type { BuilderMode, ChatTurn } from '@/lib/types';
import { useStoredText } from '@/lib/use-stored';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function parseTurns(raw: string | null | undefined): ChatTurn[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? (v as ChatTurn[]).filter((t) => (t.role === 'user' || t.role === 'agent') && typeof t.text === 'string').slice(-30) : [];
  } catch {
    return [];
  }
}

export interface ChatCurrent extends MentionSource {
  creditUsd: string | null;
  hasWorkflow: boolean;
}

export interface ChatViewProps {
  assistants: MentionSource[];
  current: ChatCurrent | null;
  /** Which of the assistant's chats is open. */
  chatId: string;
  mode: BuilderMode;
  viewerName: string;
}

/**
 * The chat page, read from the browser's data cache: the assistants come from what the browser already has, so the page
 * shows at once. Nothing here waits for the chain or for n8n: the network panel reads its own start after the page shows.
 */
export function ChatRoute({ id, mode, viewerName }: { id: string | undefined; mode: BuilderMode; viewerName: string }) {
  const list = useAssistants();
  const one = useAssistant(id ?? '');
  const asked = useSearchParams().get('c');
  const { chats } = useChatHistory((list.data ?? []).map((a) => a.id));
  if (list.isError && list.data === undefined) throw list.error;
  if (list.data === undefined) return <ChatLoading />;
  const assistants = list.data.map((a) => ({ id: a.id, name: a.name, ...readinessOf(a) }));
  // The address names a chat (?c=); without one the assistant's newest chat opens.
  const chatId = asked ?? (id === undefined ? DEFAULT_CHAT : latestChatId(id, chats));
  if (id === undefined) return <ChatView assistants={assistants} current={null} chatId={chatId} mode={mode} viewerName={viewerName} />;
  if (one.status === 'loading') return <ChatLoading />;
  if (one.status === 'error') throw new Error('The assistants could not be read');
  // Another person's id, or one that does not exist, is the same "nothing here".
  if (one.status === 'missing' || !one.assistant) notFound();
  const a = one.assistant;
  return <ChatView assistants={assistants} current={{ id: a.id, name: a.name, ...readinessOf(a), creditUsd: a.creditUsd, hasWorkflow: a.hasWorkflow }} chatId={chatId} mode={mode} viewerName={viewerName} />;
}

export function ChatView(props: ChatViewProps) {
  const { current, mode, chatId } = props;
  const raw = useStoredText(current && mode !== 'off' ? threadKey(current.id, chatId) : null);
  if (!current) return <Frame current={null} body={<ChooseAssistant assistants={props.assistants} />} />;
  if (raw === undefined) return <ChatLoading />;
  return (
    <NetworkController agentId={current.id} agentName={current.name} mode={mode} built={current.hasWorkflow} creditUsd={current.creditUsd}>
      <Thread key={`${current.id}/${chatId}`} {...props} current={current} saved={parseTurns(raw)} />
    </NetworkController>
  );
}

// ---------------------------------------------------------------------------------------------------- frame

/** The top bar and the conversation area, with the composer fixed at the bottom and the chat history on the right. */
function Frame({ current, body, composer, panel, showNet, onToggleNet }: Pick<ChatViewProps, 'current'> & { body: React.ReactNode; composer?: React.ReactNode; panel?: React.ReactNode; showNet?: boolean; onToggleNet?: () => void }) {
  const { stateOf, openAssistant } = usePassports();
  const { openSheet } = useChatShell();
  const h = copy.chat.history;
  return (
    <div className="relative flex min-h-[calc(100dvh-var(--toolbar-height))] flex-col">
      <header className="sticky top-[var(--toolbar-height)] z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur sm:gap-3 sm:px-6">
        <Button asChild variant="ghost" size="icon-sm" aria-label={copy.chat.back}>
          <Link href="/home">
            <ChevronLeft />
          </Link>
        </Button>
        <h1 className="shrink-0 text-title">{copy.chat.title}</h1>
        {current ? (
          <button type="button" onClick={() => openAssistant(current.id)} className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-surface px-2 py-1 text-small font-medium outline-none hover:bg-track focus-visible:ring-2 focus-visible:ring-ring sm:pr-1 sm:pl-3">
            <span className="truncate">@{current.name}</span>
            <PassportChip state={stateOf(current.id)} className="hidden shrink-0 sm:inline-flex" />
          </button>
        ) : null}
        <span className="flex-1" />
        {panel ? (
          <Button variant="outline" size="sm" className="shrink-0" aria-pressed={showNet} aria-label={showNet ? copy.chat.hideNetwork : copy.chat.showNetwork} onClick={onToggleNet}>
            <Network aria-hidden />
            <span className="hidden sm:inline">{showNet ? copy.chat.hideNetwork : copy.chat.showNetwork}</span>
          </Button>
        ) : null}
        <Button variant="outline" size="sm" className="shrink-0 xl:hidden" aria-label={h.title} onClick={openSheet}>
          <MessageSquare aria-hidden />
          <span className="hidden sm:inline">{h.title}</span>
        </Button>
      </header>
      <div className={showNet && panel ? 'grid flex-1 gap-6 px-4 pt-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_26rem]' : 'flex-1 px-4 pt-10 sm:px-6'}>
        <div className="min-w-0">{body}</div>
        {showNet && panel ? <aside className="min-w-0 xl:sticky xl:top-[8rem] xl:self-start">{panel}</aside> : null}
      </div>
      {composer ? <ComposerDock className="xl:right-[var(--history-width)]">{composer}</ComposerDock> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- /chat

/** `/chat` without an assistant: pick one with @, or from the quick list. The question then goes to its own thread. */
function ChooseAssistant({ assistants }: { assistants: MentionSource[] }) {
  const router = useRouter();
  const options = useMemo(() => mentionOptions(assistants), [assistants]);
  const [value, setValue] = useState('');
  const [target, setTarget] = useState<MentionOption | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const c = copy.chat;
  const ready = options.filter((o) => o.readiness === 'ready');
  const suggestions = [
    { ...c.suggestions.summarize, icon: FileText },
    { ...c.suggestions.check, icon: Building2 },
    { ...c.suggestions.draft, icon: Mail },
  ];
  return (
    <ConversationColumn className="gap-6 pb-10 pt-[clamp(1.5rem,12vh,8rem)]">
      <div className="flex flex-col items-center gap-3 text-center">
        <PageTitle as="h2">{c.chooseTitle}</PageTitle>
        <p className="max-w-md text-small text-muted-foreground">
          {ready.length ? c.chooseBody : assistants.length ? c.noReadyAssistants : c.noAssistants}
        </p>
        {!assistants.length ? (
          <Button asChild variant="default">
            <Link href="/agents/new">{c.createFirst}</Link>
          </Button>
        ) : null}
      </div>
      {assistants.length ? (
        <ChatComposer
          expandable
          inputRef={inputRef}
          options={options}
          target={target}
          onTargetChange={(o) => {
            setTarget(o);
            if (o) router.prefetch(`/chat/${encodeURIComponent(o.id)}`); // ready before Send is pressed
          }}
          value={value}
          onValueChange={setValue}
          placeholder={c.placeholder}
          toolbarAction={
            <Button asChild variant="ghost" size="sm" className="text-small text-muted-foreground">
              <Link href="/review"><ClipboardCheck aria-hidden />{copy.home.shortcuts.review.title}</Link>
            </Button>
          }
          onSend={(text, to) => {
            savePendingAsk({ assistantId: to.id, message: text, key: newKey() });
            router.push(`/chat/${encodeURIComponent(to.id)}?c=${newChatId()}`);
          }}
        />
      ) : null}
      {ready.length ? (
        <ul className="flex flex-wrap justify-center gap-2" aria-label={c.suggestions.label}>
          {suggestions.map(({ label, prompt, icon: Icon }) => (
            <li key={label}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-surface"
                onClick={() => {
                  setValue((draft) => draft.trim() ? `${draft.trimEnd()}\n${prompt}` : prompt);
                  requestAnimationFrame(() => {
                    const input = inputRef.current;
                    if (!input) return;
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                  });
                }}
              >
                <Icon className="text-muted-foreground" aria-hidden />{label}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </ConversationColumn>
  );
}

function ComposerDock({ children, className }: { children: React.ReactNode; className?: string | undefined }) {
  return (
    <div className={cn('pointer-events-none fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 px-4 pt-4 pb-5 backdrop-blur lg:left-[var(--sidebar-width)]', className)}>
      <div className="pointer-events-auto mx-auto w-full max-w-[var(--chat-column)]">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- one thread

/** The step the person reads while a run goes on: checking the source once a data source is being used. */
function stepOf(calls: NetCall[]): string | undefined {
  return calls.some((c) => c.kind === 'source' && c.state === 'calling') ? copy.chat.steps.checkingSource : undefined;
}

const lastUserText = (turns: ChatTurn[]): string | undefined => [...turns].reverse().find((t) => t.role === 'user')?.text;

function Thread({ assistants, current, chatId, saved, mode, viewerName }: ChatViewProps & { current: ChatCurrent; saved: ChatTurn[] }) {
  const router = useRouter();
  const net = useNetwork();
  const preview = mode === 'preview';
  const live = mode === 'live' && current.hasWorkflow;
  const enabled = preview || live;
  const options = useMemo(() => mentionOptions(assistants), [assistants]);
  const targetOption = options.find((o) => o.id === current.id) ?? null;

  const [turns, setTurns] = useState<ChatTurn[]>(saved);
  const [value, setValue] = useState(() => readPlace(placeKeys.draft(current.id, chatId)) ?? '');
  const [target, setTarget] = useState<MentionOption | null>(targetOption);
  const [inflight, setInflight] = useState<{ text: string } | null>(null);
  const [step, setStep] = useState<string>();
  const [streaming, setStreaming] = useState<number | null>(null);
  const [showNet, setShowNet] = useState(() => readPlace(placeKeys.network) === '1');
  // The inbox items behind the answers come from the browser's data cache (it also holds what was approved or dismissed);
  // `extra` only holds the sample drafts a preview run makes.
  const client = useQueryClient();
  const cachedInbox = useInbox();
  const [extra, setExtra] = useState<Record<string, InboxItem>>({});
  const inbox = useMemo(() => ({ ...Object.fromEntries((cachedInbox.data ?? []).map((i) => [i.id, i])), ...extra }), [cachedInbox.data, extra]);
  const [drawer, setDrawer] = useState<InboxItem | null>(null);
  const [receipt, setReceipt] = useState<SourceReceipt | null>(null);
  const alive = useRef(true);
  const began = useRef(false);
  const skipScroll = useRef(false);
  const turnsRef = useRef(turns);
  useEffect(() => {
    turnsRef.current = turns;
  });
  const notebook = useNotebookActions();
  const { ownerHandle } = usePassports();
  const { resolve, busy } = useResolveInbox(ownerHandle);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // The thread is kept in this browser (and listed in the chat history), one per chat.
  useEffect(() => {
    if (!enabled || preview) return;
    saveChat(current.id, chatId, turns);
  }, [enabled, preview, current.id, chatId, turns]);
  // Your place: the draft you were typing and how far you had scrolled come back when you return to this chat.
  useEffect(() => writePlace(placeKeys.draft(current.id, chatId), value), [current.id, chatId, value]);
  useEffect(() => writePlace(placeKeys.network, showNet ? '1' : null), [showNet]);
  useEffect(() => {
    const id = current.id;
    const saved = Number(readPlace(placeKeys.scroll(id, chatId)));
    if (saved > 0) window.scrollTo({ top: saved });
    skipScroll.current = saved > 0;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => writePlace(placeKeys.scroll(id, chatId), String(Math.round(window.scrollY))), 150);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', onScroll);
    };
  }, [current.id, chatId]);
  useEffect(() => {
    net.setTurns(turns);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns]);
  useEffect(() => {
    // Coming back to a chat keeps your scroll position; anything new after that scrolls to the end.
    if (skipScroll.current) {
      skipScroll.current = false;
      return;
    }
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  }, [turns, inflight]);

  /** A run made a new inbox item: read the inbox again (the cache refreshes and every screen that shows it follows). */
  const loadInbox = () => {
    if (!preview) void client.invalidateQueries({ queryKey: keys.inbox });
  };

  const add = (t: ChatTurn) => {
    if (!alive.current) return;
    setTurns((prev) => [...prev, { ...t, at: new Date().toISOString() }]);
  };

  async function previewRun(): Promise<RunOutcome> {
    net.onRun({ type: 'start' });
    const t0 = Date.now();
    for (const frame of SAMPLE_RUN) {
      await wait(Math.max(0, Math.min(frame.at, 2400) - (Date.now() - t0)));
      if (!alive.current) return { kind: 'stopped' };
      net.onRun({ type: 'calls', calls: frame.calls });
    }
    const item = sampleInbox()[0] as ReturnType<typeof sampleInbox>[number];
    const draft: InboxItem = { ...item, id: `preview-${Date.now()}`, assistantId: current.id, assistantName: current.name, state: 'open', createdAt: new Date().toISOString(), resolvedAt: null, approvedBy: null, signed: null };
    setExtra((m) => ({ ...m, [draft.id]: draft }));
    return { kind: 'answer', runId: 'preview', reply: { status: 'success', answer: item.draft, receipts: item.receipts, inboxItemId: draft.id, helpers: [], costUsd: '0.050000', calls: [] } };
  }

  /** Sends one message and follows it to its end. `key`/`resume` come from a reload or from Home. */
  async function ask(text: string, o: { key?: string; resume?: string; addUser?: boolean; onStarted?: () => void } = {}) {
    if (!enabled || inflight) return;
    const key = o.key ?? newKey();
    if (o.addUser !== false) add({ role: 'user', text });
    setInflight({ text });
    setStep(undefined);
    if (!preview) {
      net.onRun({ type: 'start' });
      saveActiveRun(current.id, { key, chatId, text, startedAt: new Date().toISOString(), ...(o.resume ? { runId: o.resume } : {}) });
    }
    const history = turnsRef.current.slice(-6).map((t) => ({ role: t.role, text: t.text }));
    let seen: NetCall[] = [];
    let recalled: ChatTurn['recalled'];
    const outcome = preview
      ? await previewRun()
      : await runMessage(text, {
          agentId: current.id,
          key,
          history,
          ...(o.resume ? { resume: o.resume } : {}),
          isActive: () => alive.current,
          onStarted: (run) => {
            recalled = run.recalled;
            saveActiveRun(current.id, { key, chatId, text, runId: run.runId, startedAt: new Date().toISOString() });
            o.onStarted?.();
          },
          onCalls: (calls) => {
            seen = calls;
            net.onRun({ type: 'calls', calls });
            setStep(stepOf(calls));
          },
        });
    // The page went away mid-run: the run stays saved, and the next visit picks it up without asking again.
    if (outcome.kind === 'stopped' || !alive.current) return;
    clearActiveRun(current.id);
    setInflight(null);
    if (outcome.kind === 'error') {
      add({ role: 'agent', text: outcome.message, failed: true });
      net.onRun({ type: 'end', saved: [] });
      return;
    }
    const r = outcome.reply;
    const savedCalls = saveCalls(r.calls ?? seen);
    setTurns((prev) => {
      const next: ChatTurn[] = [
        ...prev,
        {
          role: 'agent',
          text: r.answer,
          at: new Date().toISOString(),
          used: { helpers: (r.helpers ?? []).length, costUsd: r.costUsd ?? '0' },
          net: savedCalls,
          ...(r.receipts?.length ? { receipts: r.receipts } : {}),
          ...(recalled?.length ? { recalled } : {}),
          ...(r.passports && Object.keys(r.passports).length ? { passports: r.passports } : {}),
          ...(r.inboxItemId ? { inboxItemId: r.inboxItemId } : {}),
          ...(outcome.runId && outcome.runId !== 'preview' ? { runId: outcome.runId } : {}),
        },
      ];
      setStreaming(next.length - 1);
      return next;
    });
    net.onRun({ type: 'end', saved: savedCalls, ...(r.passports ? { passports: r.passports } : {}) });
    if (r.inboxItemId) loadInbox();
    if (r.proposal) showRememberToast(r.proposal, notebook);
  }

  // Send the draft handed over by Home or Ask, or resume a live run after navigation.
  useEffect(() => {
    if (began.current || !enabled) return;
    began.current = true;
    const pending = readPendingAsk(current.id);
    if (preview) {
      if (pending) {
        queueMicrotask(() => {
          if (!alive.current) return;
          clearPendingAsk();
          void ask(pending.message, { key: pending.key });
        });
      }
      return;
    }
    // A run belongs to the chat it was sent from: another chat of the same assistant does not pick it up.
    const found = readActiveRun(current.id);
    const active = found && (found.chatId ?? DEFAULT_CHAT) === chatId ? found : null;
    if (pending) {
      const same = active?.key === pending.key;
      const shown = same && lastUserText(turnsRef.current) === pending.message;
      void ask(pending.message, { key: pending.key, addUser: !shown, ...(same && active?.runId ? { resume: active.runId } : {}), onStarted: clearPendingAsk });
      return;
    }
    if (active) void ask(active.text, { key: active.key, addUser: lastUserText(turnsRef.current) !== active.text, ...(active.runId ? { resume: active.runId } : {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function retry(index: number) {
    const before = turns.slice(0, index);
    const text = lastUserText(before);
    if (!text) return;
    setTurns(before);
    void ask(text, { addUser: false });
  }

  async function act(item: InboxItem, to: 'approved' | 'dismissed') {
    const next = await resolve(item, to);
    if (!next) return;
    // Live: the cache already holds the new state. Preview has no server, so the sample draft is kept here.
    if (preview) setExtra((m) => ({ ...m, [next.id]: next }));
    setDrawer((d) => (d?.id === next.id ? next : d));
    if (to === 'approved') toast.success(copy.review.approved);
  }

  function download(r: SourceReceipt) {
    const url = URL.createObjectURL(new Blob([receiptText(r, current.name)], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${r.source.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-receipt.txt` });
    a.click();
    URL.revokeObjectURL(url);
  }

  function openReceipt(r: SourceReceipt) {
    setReceipt(r);
    if (!preview) void fetch('/api/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'receipt_opened', assistantId: current.id }) }).catch(() => undefined);
  }

  function artifacts(t: ChatTurn) {
    const out: React.ReactNode[] = [];
    if (t.recalled?.length) out.push(<RecallChips key="recalled" notes={t.recalled} />);
    (t.receipts ?? []).forEach((r, i) =>
      out.push(
        <ArtifactCard
          key={`r${i}`}
          icon={FileText}
          title={copy.chat.receipt.title(r.source, r.provider)}
          subtitle={receiptSubtitle(r, current.name)}
          onOpen={() => openReceipt(r)}
          actions={[
            { icon: Info, label: copy.chat.receipt.details, onClick: () => openReceipt(r) },
            { icon: Download, label: copy.chat.receipt.download, onClick: () => download(r) },
          ]}
        />,
      ),
    );
    // Where the money went, for an answer that paid anyone: the same calls the Story shows, kept with the turn.
    const money = runMoney({ from: copy.money.you, calls: t.net ?? [], receipts: t.receipts ?? [] });
    if (money.totalMicros > 0) out.push(<MoneyMap key="money" map={money} />);
    if (t.runId && !t.failed && !preview) out.push(<ReportProblem key="report" assistantId={current.id} runId={t.runId} onReported={() => void client.invalidateQueries({ queryKey: keys.feed })} />);
    const item = t.inboxItemId ? inbox[t.inboxItemId] : undefined;
    if (item) {
      const d = copy.chat.draftCard;
      const open = item.state === 'open';
      const actions: ArtifactAction[] = [{ icon: FileText, label: d.open, onClick: () => setDrawer(item) }];
      if (open) {
        actions.push({ icon: Trash2, label: d.dismiss, tone: 'danger', onClick: () => void act(item, 'dismissed') });
        if (item.kind === 'review') actions.push({ icon: FileText, label: d.approve, tone: 'approve', onClick: () => void act(item, 'approved') });
      } else if (item.state === 'approved') actions.push({ icon: FileText, label: d.approved, tone: 'approve', pressed: true, disabled: true, onClick: () => undefined });
      out.push(
        <ArtifactCard
          key="draft"
          icon={Mail}
          title={item.kind === 'held' ? d.held : d.title}
          subtitle={item.state === 'approved' ? copy.review.approvedBy(item.approvedBy, item.resolvedAt ? timeAgo(item.resolvedAt) : '') : item.state === 'dismissed' ? d.dismissed : item.kind === 'held' ? copy.review.reasons[item.reason] : d.waiting}
          muted={item.state === 'dismissed'}
          onOpen={() => setDrawer(item)}
          actions={actions}
        />,
      );
    }
    return out;
  }

  const composer = (
    <ChatComposer
      options={options}
      target={target}
      onTargetChange={(o) => {
        setTarget(o);
        // Another assistant is another thread: the page changes with the chip.
        if (o && o.id !== current.id) router.push(`/chat/${encodeURIComponent(o.id)}`);
      }}
      value={value}
      onValueChange={setValue}
      sending={inflight !== null}
      disabled={!enabled}
      placeholder={copy.chat.placeholderFor(current.name)}
      onSend={(text, to) => {
        if (to.id !== current.id) {
          // Sent to another assistant: it goes to that assistant's own thread, never into this one.
          savePendingAsk({ assistantId: to.id, message: text, key: newKey() });
          router.push(`/chat/${encodeURIComponent(to.id)}`);
          return;
        }
        setValue('');
        void ask(text);
      }}
    />
  );

  const body = (
    <ConversationColumn>
      {mode === 'off' ? <p className="rounded-lg border border-dashed p-4 text-small text-muted-foreground">{copy.agent.notAvailable}</p> : null}
      {mode === 'live' && !current.hasWorkflow ? (
        <div className="space-y-3 rounded-lg border border-dashed p-4 text-small text-muted-foreground">
          <p>{copy.agent.notBuilt}</p>
          <Button asChild size="sm" variant="outline">
            <Link href={`/agents/new?agent=${encodeURIComponent(current.id)}`}>{copy.agent.finishBuilding}</Link>
          </Button>
        </div>
      ) : null}
      {enabled && turns.length === 0 && !inflight ? <p className="text-center text-small text-muted-foreground">{copy.agent.chatEmpty}</p> : null}
      {turns.map((t, i) =>
        t.role === 'user' ? (
          <UserMessage key={i} text={t.text} name={viewerName} {...(enabled ? { onEdit: (next: string) => void ask(next) } : {})} />
        ) : (
          <AssistantMessage
            key={i}
            name={current.name}
            status={t.failed ? 'error' : streaming === i ? 'streaming' : 'done'}
            text={t.text}
            {...(t.failed ? { error: t.text, onRetry: () => retry(i) } : {})}
            onStreamDone={() => setStreaming((s) => (s === i ? null : s))}
            {...(!t.failed && isRichAnswer(t.text) ? { rich: <AnswerCard text={t.text} receipts={t.receipts} onOpenReceipt={openReceipt} /> } : {})}
          >
            {artifacts(t)}
          </AssistantMessage>
        ),
      )}
      {inflight ? <AssistantMessage name={current.name} status="thinking" step={step} /> : null}
    </ConversationColumn>
  );

  return (
    <>
      <Frame current={current} body={body} composer={composer} panel={net.panel} showNet={showNet} onToggleNet={() => setShowNet((s) => !s)} />
      <ReviewDrawer item={drawer} onClose={() => setDrawer(null)} onResolve={(i, to) => void act(i, to)} busy={busy} />
      <Dialog open={receipt !== null} onOpenChange={(o) => !o && setReceipt(null)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>{receipt ? copy.chat.receipt.title(receipt.source, receipt.provider) : ''}</DialogTitle>
          <DialogDescription className="sr-only">{copy.chat.receipt.details}</DialogDescription>
          {receipt ? <ReceiptDetails receipt={receipt} assistantName={current.name} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
