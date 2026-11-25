'use client';

// The chat composer with the @ picker (DESIGN_SYSTEM §4.2, §4.3). Used on Home (opens the chat page) and on the
// chat page itself. Two ways to pick an assistant:
//   - typing "@" in the message: a listbox above the composer; focus stays in the text box, which points at the
//     highlighted option (aria-activedescendant) and a live region says how many match (↑/↓ move, Enter/Tab
//     pick, Esc closes). A <textarea> may not take role=combobox, so it stays a text box;
//   - the @ button: a searchable list (cmdk) that takes focus.
// One assistant per message. Sending without one asks for it. Enter sends, Shift+Enter adds a line.
import * as React from 'react';
import { ArrowUp, AtSign, Loader2, X } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { copy } from '@/lib/copy';
import type { MentionOption } from '@/lib/contracts';
import { chipLabel, filterOptions, mentionQuery, nextPickable, removeMention } from '@/lib/mention';
import { cn } from '@/lib/utils';
import { Star4 } from './icons/star4';
import { markerFor, type MarkerTone } from './shell';

const tone: Record<MarkerTone, string> = { purple: 'bg-lavender-soft text-primary', indigo: 'bg-indigo-soft text-indigo', teal: 'bg-teal-soft text-teal' };

function OptionRow({ o }: { o: MentionOption }) {
  return (
    <>
      <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-[10px]', tone[markerFor(o.id)])} aria-hidden>
        <Star4 className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {o.name}
          {o.shortId ? <span className="ml-1.5 font-normal text-muted-foreground">· {o.shortId}</span> : null}
        </span>
        {o.reason ? <span className="block truncate text-small text-muted-foreground">{o.reason}</span> : null}
      </span>
    </>
  );
}

export function MentionChip({ option, onRemove }: { option: Pick<MentionOption, 'name' | 'shortId'>; onRemove?: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-lavender-soft py-1 pr-1 pl-3 text-sm font-medium text-primary-strong">
      <span className="truncate">{chipLabel(option)}</span>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={copy.ds.composer.removeTarget}
          className="inline-flex size-5 items-center justify-center rounded-full outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3" />
        </button>
      ) : (
        <span className="w-2" />
      )}
    </span>
  );
}

export interface ChatComposerProps {
  options: MentionOption[];
  target: MentionOption | null;
  onTargetChange: (option: MentionOption | null) => void;
  value: string;
  onValueChange: (value: string) => void;
  onSend: (text: string, target: MentionOption) => void;
  sending?: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  /** `page`: the tall composer fixed at the bottom of the chat page; `card`: inline on Home. */
  variant?: 'page' | 'card';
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
  variant = 'page',
  className,
}: ChatComposerProps) {
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const listId = React.useId();
  const hintId = React.useId();
  const [mode, setMode] = React.useState<'closed' | 'typed' | 'button'>('closed');
  const [mention, setMention] = React.useState<{ start: number; query: string } | null>(null);
  const [active, setActive] = React.useState(0);
  const [hint, setHint] = React.useState(false);

  const typedList = React.useMemo(() => (mention ? filterOptions(options, mention.query) : []), [options, mention]);
  const canSend = value.trim().length > 0 && !sending && !disabled;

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

  return (
    <Popover open={mode !== 'closed'} onOpenChange={(o) => (o ? null : close())}>
      <PopoverAnchor asChild>
        <div
          className={cn(
            'flex w-full items-end gap-2 border border-border bg-surface transition-shadow focus-within:border-primary/40',
            variant === 'page' ? 'min-h-[70px] rounded-card px-3 py-3 shadow-composer' : 'min-h-14 rounded-lg px-2.5 py-2 shadow-hairline',
            className,
          )}
        >
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'button' ? 'closed' : 'button'));
              setMention(null);
            }}
            aria-label={copy.ds.composer.pick}
            title={copy.ds.composer.pick}
            aria-haspopup="listbox"
            aria-expanded={mode === 'button'}
            disabled={disabled}
            className="mb-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-lavender-softer hover:text-primary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <AtSign className="size-[19px]" />
          </button>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
            {target ? (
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
              onClick={(e) => updateMention(value, e.currentTarget.selectionStart ?? value.length)}
              className="field-sizing-content max-h-48 min-h-7 w-full resize-none bg-transparent text-base leading-7 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
            />
            <span className="sr-only" aria-live="polite">
              {mode === 'typed' ? (typedList.length ? copy.ds.composer.matches(String(typedList.length)) : copy.ds.composer.noMatch) : ''}
            </span>
            {hint ? (
              <p id={hintId} role="status" className="text-small text-orange-ink">
                {copy.ds.composer.needTarget}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            aria-label={copy.ds.send}
            title={copy.ds.send}
            className={cn(
              'mb-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              value.trim() ? 'bg-primary text-primary-foreground hover:bg-primary-strong' : 'bg-muted text-muted-foreground',
              'disabled:cursor-not-allowed',
            )}
          >
            {sending ? <Loader2 className="size-[18px] animate-spin motion-reduce:animate-none" /> : <ArrowUp className="size-[18px]" strokeWidth={2.25} />}
          </button>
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
                    'flex min-h-11 cursor-default items-center gap-3 rounded-md px-2.5 py-2 text-sm',
                    i === active && 'bg-lavender-soft',
                    o.readiness !== 'ready' && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <OptionRow o={o} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{copy.ds.composer.noMatch}</p>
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
