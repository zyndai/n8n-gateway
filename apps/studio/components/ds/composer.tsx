'use client';

// The chat composer with the @ picker (DESIGN_SYSTEM §4.2, §4.3). Used on Home (opens the chat page) and on the
// chat page itself. Two ways to pick an assistant:
//   - typing "@" in the message: a listbox above the composer; focus stays in the text box, which points at the
//     highlighted option (aria-activedescendant) and a live region says how many match (↑/↓ move, Enter/Tab
//     pick, Esc closes). A <textarea> may not take role=combobox, so it stays a text box;
//   - the @ button: a searchable list (cmdk) that takes focus.
// One assistant per message. Sending without one asks for it. Enter sends, Shift+Enter adds a line.
import * as React from 'react';
import { ArrowUp, AtSign, Bot, ChevronDown, Loader2, Mic, Minimize2, Square, X } from '@/components/icons';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { ThinkingOrb } from '@/components/ui/thinking-orbs';
import { copy } from '@/lib/copy';
import type { MentionOption } from '@/lib/contracts';
import { chipLabel, filterOptions, mentionQuery, nextPickable, removeMention } from '@/lib/mention';
import { cn } from '@/lib/utils';
import { markerFor, markerSoft } from './shell';
import { useDictation } from './use-dictation';

function OptionRow({ o }: { o: MentionOption }) {
  return (
    <>
      <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-md', markerSoft[markerFor(o.id)])} aria-hidden>
        <Bot className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {o.name}
          {o.shortId ? <span className="ml-1.5 font-mono text-caption font-normal text-muted-foreground">· {o.shortId}</span> : null}
        </span>
        {o.reason ? <span className="block truncate text-small text-muted-foreground">{o.reason}</span> : null}
      </span>
    </>
  );
}

export function MentionChip({ option, onRemove }: { option: Pick<MentionOption, 'name' | 'shortId'>; onRemove?: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-track py-1 pr-1 pl-2.5 text-small font-medium text-foreground">
      <span className="truncate">{chipLabel(option)}</span>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={copy.ds.composer.removeTarget}
          className="inline-flex size-5 items-center justify-center rounded-sm outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3" />
        </button>
      ) : (
        <span className="w-2" />
      )}
    </span>
  );
}

/** The violet of the orb: the one accent Studio keeps for the "AI" mark. */
const ORB_COLOR = '#6048ed';

export interface ChatComposerProps {
  options: MentionOption[];
  target: MentionOption | null;
  onTargetChange: (option: MentionOption | null) => void;
  value: string;
  onValueChange: React.Dispatch<React.SetStateAction<string>>;
  onSend: (text: string, target: MentionOption) => void;
  sending?: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  expandable?: boolean;
  toolbarAction?: React.ReactNode;
  /** `page`: the tall composer fixed at the bottom of the chat page; `home`: the two-layer composer on Home. */
  variant?: 'page' | 'home';
  className?: string;
}

export function ChatComposer({
  options,
  target,
  onTargetChange,
  value,
  onValueChange,
  onSend,
  sending,
  disabled,
  placeholder = copy.ds.composer.placeholder,
  autoFocus,
  inputRef,
  expandable = false,
  toolbarAction,
  variant = 'page',
  className,
}: ChatComposerProps) {
  const home = variant === 'home';
  const internalRef = React.useRef<HTMLTextAreaElement>(null);
  const textRef = inputRef ?? internalRef;
  const expandRef = React.useRef<HTMLButtonElement>(null);
  const micRef = React.useRef<HTMLButtonElement>(null);
  const listId = React.useId();
  const hintId = React.useId();
  const [mode, setMode] = React.useState<'closed' | 'typed' | 'button'>('closed');
  const [mention, setMention] = React.useState<{ start: number; query: string } | null>(null);
  const [active, setActive] = React.useState(0);
  const [hint, setHint] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const dictation = useDictation((text) => {
    onValueChange((draft) => draft && !/\s$/.test(draft) ? `${draft} ${text}` : draft + text);
  });
  const voiceActive = dictation.phase !== 'idle';
  const listening = dictation.phase === 'listening';
  const voiceLabel = voiceActive ? copy.ds.composer.voice.stop : copy.ds.composer.voice.start;
  const compact = expandable && !expanded && !value && !voiceActive;

  const typedList = React.useMemo(() => (mention ? filterOptions(options, mention.query) : []), [options, mention]);
  const canSend = value.trim().length > 0 && !sending && !disabled && !voiceActive;

  const close = () => {
    setMode('closed');
    setMention(null);
  };

  const pick = (o: MentionOption | undefined) => {
    if (!o || o.readiness !== 'ready') return;
    onTargetChange(o);
    setHint(false);
    const el = textRef.current;
    if (mode === 'typed' && mention && el) {
      const r = removeMention(value, mention.start, el.selectionStart ?? value.length);
      onValueChange(r.text);
      requestAnimationFrame(() => el.setSelectionRange(r.caret, r.caret));
    }
    close();
    requestAnimationFrame(() => textRef.current?.focus());
  };

  const updateMention = (text: string, caret: number) => {
    const m = mentionQuery(text, caret);
    if (m) {
      setMention(m);
      setMode('typed');
      const list = filterOptions(options, m.query);
      setActive(Math.max(0, list.findIndex((o) => o.readiness === 'ready')));
    } else if (mode === 'typed') {
      close();
    }
  };

  const send = () => {
    if (!canSend) return;
    if (!target) {
      setHint(true);
      setMode('button');
      return;
    }
    onSend(value.trim(), target);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (mode === 'typed') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const i = nextPickable(typedList, active, e.key === 'ArrowDown' ? 1 : -1);
        if (i >= 0) setActive(i);
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && typedList[active]?.readiness === 'ready') {
        e.preventDefault();
        pick(typedList[active]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const activeOption = mode === 'typed' ? typedList[active] : undefined;
  const pickLabel = expandable ? copy.ds.composer.agents : copy.ds.composer.pick;
  const picker = (
    <button
      type="button"
      onClick={() => {
        setMode((m) => (m === 'button' ? 'closed' : 'button'));
        setMention(null);
      }}
      aria-label={pickLabel}
      title={pickLabel}
      aria-haspopup="dialog"
      aria-expanded={mode === 'button'}
      disabled={disabled}
      className={cn(
        'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md text-muted-foreground transition-colors duration-[140ms] outline-none hover:bg-track hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
        expandable || home ? 'h-8 border border-border bg-surface px-2.5 text-small font-medium text-foreground hover:border-foreground/30 hover:bg-surface' : 'mb-0.5 size-9',
      )}
    >
      <AtSign className={expandable || home ? 'size-3.5' : 'size-[19px]'} aria-hidden />
      {expandable || home ? <>{pickLabel}<ChevronDown className="size-3" aria-hidden /></> : null}
    </button>
  );
  const microphone = (
    <button
      ref={micRef}
      type="button"
      onClick={() => {
        setExpanded(true);
        close();
        setHint(false);
        dictation.toggle();
        if (compact) requestAnimationFrame(() => micRef.current?.focus());
      }}
      disabled={dictation.phase === 'finishing' || (!voiceActive && (disabled || sending))}
      aria-label={voiceLabel}
      title={voiceLabel}
      className={cn(
        'mb-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md outline-none transition-colors duration-[140ms] focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
        voiceActive || compact ? 'bg-track text-foreground' : 'text-muted-foreground hover:bg-track hover:text-foreground',
      )}
    >
      <span key={voiceActive ? 'stop' : 'mic'} className="motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:fade-in motion-safe:duration-200">
        {voiceActive ? <Square className="size-3.5 fill-current" aria-hidden /> : <Mic className="size-[19px]" aria-hidden />}
      </span>
    </button>
  );
  const sendButton = (
    <button
      type="button"
      onClick={send}
      disabled={!canSend}
      aria-label={copy.ds.send}
      title={copy.ds.send}
      className={cn(
        'mb-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md transition-[color,background-color,transform] duration-[140ms] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98] motion-reduce:active:scale-100 disabled:cursor-not-allowed',
        canSend ? 'bg-primary text-primary-foreground hover:bg-[#2e2e2e]' : 'bg-track text-muted-foreground',
      )}
    >
      {sending ? <Loader2 className="size-[18px] animate-spin motion-reduce:animate-none" /> : <ArrowUp className="size-[18px]" strokeWidth={2} />}
    </button>
  );

  return (
    <Popover open={mode !== 'closed'} onOpenChange={(o) => (o ? null : close())}>
      <PopoverAnchor asChild>
        <div
          className={cn(
            'flex w-full gap-2 border border-border bg-surface transition-[border-color,box-shadow] duration-[140ms] focus-within:border-foreground/30',
            home ? 'flex-col gap-0 overflow-hidden rounded-card shadow-composer' : 'min-h-[70px] rounded-card px-3 py-3 shadow-composer',
            expandable
              ? cn(
                'mx-auto motion-safe:[interpolate-size:allow-keywords] motion-safe:transition-[height,max-width,border-radius] motion-safe:duration-[400ms] motion-safe:ease-[cubic-bezier(0.175,0.885,0.32,1.275)]',
                compact ? 'h-14 min-h-14 max-w-md items-center py-2' : 'h-auto max-w-2xl flex-col',
              )
              : home ? 'items-stretch' : 'items-end transition-shadow',
            className,
          )}
        >
          {compact ? (
            <>
              <button
                ref={expandRef}
                type="button"
                aria-label={copy.ds.composer.open}
                aria-expanded={false}
                onClick={() => {
                  setExpanded(true);
                  requestAnimationFrame(() => textRef.current?.focus());
                }}
                className="min-w-0 flex-1 rounded-md px-3 py-2 text-left text-small text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {placeholder}
              </button>
              {microphone}
            </>
          ) : (
            <>
              {home ? (
                <div className="flex flex-wrap items-center gap-2 border-b border-border bg-track px-3 py-2">
                  {target ? <MentionChip option={target} onRemove={() => onTargetChange(null)} /> : null}
                  {picker}
                  <span className="ml-auto hidden text-small text-muted-foreground sm:inline">{copy.home.composerHint}</span>
                </div>
              ) : null}
              <div className={home ? 'relative flex items-end gap-2 px-3 py-3' : 'contents'}>
              {home ? (
                <>
                  <ThinkingOrb state={sending ? 'working' : 'breathing'} size={32} color={ORB_COLOR} theme="light" className="mb-0.5 shrink-0" aria-hidden />
                  <span aria-hidden className="pointer-events-none absolute inset-y-2 right-28 hidden w-44 bg-dots opacity-60 [mask-image:linear-gradient(to_right,transparent,black)] sm:block" />
                </>
              ) : null}
              {!expandable && !home ? picker : null}
              <div className={cn('relative flex min-w-0 flex-1 flex-col gap-1.5 py-1', expandable && 'px-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1')}>
                {target && !home ? (
                  <div>
                    <MentionChip option={target} onRemove={() => onTargetChange(null)} />
                  </div>
                ) : null}
                <textarea
                  ref={textRef}
                  value={value}
                  rows={1}
                  autoFocus={autoFocus}
                  disabled={disabled}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  aria-controls={mode === 'typed' ? listId : undefined}
                  aria-autocomplete="list"
                  aria-activedescendant={activeOption ? `${listId}-${activeOption.id}` : undefined}
                  aria-describedby={hint ? hintId : undefined}
                  onChange={(e) => {
                    onValueChange(e.target.value);
                    setHint(false);
                    updateMention(e.target.value, e.target.selectionStart ?? e.target.value.length);
                  }}
                  onKeyDown={onKeyDown}
                  onFocus={expandable ? () => setExpanded(true) : undefined}
                  onClick={(e) => updateMention(value, e.currentTarget.selectionStart ?? value.length)}
                  className="field-sizing-content max-h-48 min-h-7 w-full resize-none bg-transparent text-body leading-7 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
                />
                <span className="sr-only" aria-live="polite">
                  {mode === 'typed' ? (typedList.length ? copy.ds.composer.matches(String(typedList.length)) : copy.ds.composer.noMatch) : ''}
                </span>
                {hint ? (
                  <p id={hintId} role="status" className="text-small text-orange-ink">
                    {copy.ds.composer.needTarget}
                  </p>
                ) : null}
                <span
                  role="status"
                  className={cn(
                    'text-small',
                    dictation.status ? (voiceActive ? 'text-foreground' : 'text-orange-ink') : 'sr-only',
                    listening && 'inline-flex min-h-8 items-center gap-1.5 self-start rounded-md bg-track py-1 pl-2 pr-3 font-medium',
                  )}
                >
                  {listening ? <ThinkingOrb state="listening" size={20} theme="light" className="shrink-0" aria-hidden /> : null}
                  {dictation.status}
                </span>
                {dictation.interim ? <p aria-hidden className="wrap-anywhere text-small text-muted-foreground">{dictation.interim}</p> : null}
              </div>

              {expandable ? (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1">
                  {picker}
                  {toolbarAction}
                  <div className="ml-auto flex items-center gap-1">
                    {!value && !voiceActive ? (
                      <button
                        type="button"
                        aria-label={copy.ds.composer.collapse}
                        title={copy.ds.composer.collapse}
                        onClick={() => {
                          close();
                          setExpanded(false);
                          requestAnimationFrame(() => expandRef.current?.focus());
                        }}
                        className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-track focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Minimize2 className="size-3.5" aria-hidden />
                      </button>
                    ) : null}
                    {microphone}
                    {sendButton}
                  </div>
                </div>
              ) : <>{microphone}{sendButton}</>}
              </div>
            </>
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent
        side="top"
        align="start"
        className="w-[min(22rem,calc(100vw-2rem))] p-1.5"
        onOpenAutoFocus={(e) => {
          if (mode === 'typed') e.preventDefault(); // focus stays in the message
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          textRef.current?.focus();
        }}
      >
        {mode === 'typed' ? (
          typedList.length ? (
            <ul id={listId} role="listbox" aria-label={copy.ds.composer.yours} className="flex max-h-72 flex-col overflow-y-auto">
              {typedList.map((o, i) => (
                <li
                  key={o.id}
                  id={`${listId}-${o.id}`}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={o.readiness !== 'ready'}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => o.readiness === 'ready' && setActive(i)}
                  onClick={() => pick(o)}
                  className={cn(
                    'flex min-h-11 cursor-default items-center gap-3 rounded-md px-2.5 py-2 text-body',
                    i === active && 'bg-track',
                    o.readiness !== 'ready' && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <OptionRow o={o} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-small text-muted-foreground">{copy.ds.composer.noMatch}</p>
          )
        ) : (
          <Command>
            <CommandInput placeholder={copy.ds.composer.pick} aria-label={copy.ds.composer.pick} />
            <CommandList>
              <CommandEmpty>{copy.ds.composer.noMatch}</CommandEmpty>
              <CommandGroup heading={copy.ds.composer.yours}>
                {options.map((o) => (
                  <CommandItem key={o.id} value={o.id} keywords={[o.name, o.shortId]} disabled={o.readiness !== 'ready'} onSelect={() => pick(o)}>
                    <OptionRow o={o} />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
