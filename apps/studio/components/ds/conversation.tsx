'use client';

// The open, document-like conversation (DESIGN_SYSTEM §3.3): no bubbles. The person's words are large; the
// assistant's answer reads like a short document, with artifact cards (source receipt, draft update) under it.
import * as React from 'react';
import { Check, Copy, Pencil, RotateCcw, type IconComponent } from '@/components/icons';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ThinkingOrb } from '@/components/ui/thinking-orbs';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';
import { AssistantAvatar } from './page';
import { initialsOf } from './shell';

/** The centred column. Bottom padding keeps the last message clear of the fixed composer. */
export function ConversationColumn({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mx-auto flex w-full max-w-[var(--chat-column)] flex-col gap-12 pb-44', className)}>{children}</div>;
}

// ------------------------------------------------------------------------------------------------ reduced motion

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

export function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
}

// ------------------------------------------------------------------------------------------------ UserMessage

export function UserMessage({ text, name, onEdit }: { text: string; name: string; onEdit?: (next: string) => void }) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(text);
  const [copied, setCopied] = React.useState(false);
  return (
    <article className="flex gap-4" aria-label={copy.ds.message.you}>
      <Avatar size="lg" className="mt-0.5">
        <AvatarFallback>{initialsOf(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        {editing ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const next = draft.trim();
              if (!next) return;
              setEditing(false);
              onEdit?.(next);
            }}
          >
            <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="text-lead min-h-24" autoFocus aria-label={copy.ds.edit} />
            <div className="flex gap-2">
              <Button type="submit" size="sm">
                {copy.ds.sendEdited}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraft(text);
                  setEditing(false);
                }}
              >
                {copy.ds.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p className="text-lead whitespace-pre-wrap break-words">{text}</p>
            <div className="mt-2 flex gap-1 text-muted-foreground">
              {onEdit ? (
                <Button variant="ghost" size="icon-sm" aria-label={copy.ds.edit} title={copy.ds.edit} onClick={() => setEditing(true)}>
                  <Pencil />
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={copied ? copy.ds.copied : copy.ds.copy}
                title={copied ? copy.ds.copied : copy.ds.copy}
                onClick={() =>
                  void navigator.clipboard?.writeText(text).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  })
                }
              >
                {copied ? <Check className="text-mint-ink" /> : <Copy />}
              </Button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

// ------------------------------------------------------------------------------------------------ AssistantMessage

export type AssistantStatus = 'thinking' | 'streaming' | 'done' | 'error';

/**
 * The assistant's answer. `thinking`: the live step line and a caret. `streaming`: the real answer revealed in a
 * short burst (instant under reduced motion). `error`: a plain sentence and Try again. Artifact cards go in children.
 */
export function AssistantMessage({
  name,
  status,
  step,
  text,
  error,
  onRetry,
  onStreamDone,
  rich,
  children,
}: {
  name: string;
  status: AssistantStatus;
  step?: string;
  text?: string;
  error?: string;
  onRetry?: () => void;
  onStreamDone?: () => void;
  /** The answer already drawn (a verdict card, markdown). It is shown at once, with no typing effect. */
  rich?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const doneRef = React.useRef(onStreamDone);
  React.useEffect(() => {
    doneRef.current = onStreamDone;
  });
  const richStreaming = rich !== undefined && status === 'streaming';
  React.useEffect(() => {
    if (richStreaming) doneRef.current?.();
  }, [richStreaming]);
  if (status === 'thinking') {
    return (
      <article aria-label={name}>
        <div role="status" className="inline-flex max-w-full items-center gap-2 rounded-md bg-track py-1 pl-2 pr-4 text-small font-medium text-foreground sm:gap-3 sm:pr-6 sm:text-body">
          <ThinkingOrb state="composing" size={64} theme="light" color="#6048ed" className="!size-12 shrink-0 sm:!size-16" aria-hidden />
          <span>{step ?? copy.ds.message.thinking}</span>
        </div>
      </article>
    );
  }

  return (
    <article className="flex gap-4" aria-label={name} aria-busy={status === 'streaming'}>
      <AssistantAvatar className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {status === 'error' ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-body">{error ?? copy.ds.message.failed}</p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcw aria-hidden />
                {copy.ds.tryAgain}
              </Button>
            ) : null}
          </div>
        ) : rich !== undefined ? (
          rich
        ) : (
          <StreamingText key={text} text={text ?? ''} animate={status === 'streaming'} onDone={onStreamDone} className="text-body" />
        )}
        {status === 'done' && children ? <div className="flex flex-col gap-3">{children}</div> : null}
        {/* Screen readers hear the finished answer once, not every chunk. */}
        <p className="sr-only" aria-live="polite">
          {status === 'done' ? text : ''}
        </p>
      </div>
    </article>
  );
}

export function TypingCaret({ className }: { className?: string }) {
  return <span aria-hidden className={cn('ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.15em] animate-caret bg-foreground', className)} />;
}

/**
 * Reveals real text in word chunks over at most ~1.2 s, then calls `onDone`. Not a fake typing effect: the full
 * text is already here. Remount (key) to restart. Instant when `animate` is false or motion is reduced.
 */
export function StreamingText({ text, animate, onDone, className }: { text: string; animate: boolean; onDone?: () => void; className?: string }) {
  const reduced = useReducedMotion();
  const tokens = React.useMemo(() => text.split(/(\s+)/), [text]);
  const instant = !animate || reduced;
  const [shown, setShown] = React.useState(instant ? tokens.length : 0);
  const doneRef = React.useRef(onDone);
  React.useEffect(() => {
    doneRef.current = onDone;
  });

  React.useEffect(() => {
    if (instant) {
      doneRef.current?.();
      return;
    }
    const step = Math.max(1, Math.ceil(tokens.length / 40));
    const id = window.setInterval(() => {
      setShown((n) => {
        const next = Math.min(tokens.length, n + step);
        if (next >= tokens.length) {
          window.clearInterval(id);
          queueMicrotask(() => doneRef.current?.());
        }
        return next;
      });
    }, 30);
    return () => window.clearInterval(id);
  }, [instant, tokens]);

  const visible = instant ? text : tokens.slice(0, shown).join('');
  return (
    <p className={cn('whitespace-pre-wrap break-words', className)}>
      {visible}
      {!instant && shown < tokens.length ? <TypingCaret /> : null}
    </p>
  );
}

// ------------------------------------------------------------------------------------------------ ArtifactCard

export interface ArtifactAction {
  icon: IconComponent;
  label: string;
  onClick: () => void;
  /** `approve`: the filled mint check circle. */
  tone?: 'default' | 'approve' | 'danger';
  pressed?: boolean;
  disabled?: boolean;
}

/** A card under an answer: a receipt or a draft. The title opens it; icon actions sit on the right. */
export function ArtifactCard({
  icon: Icon,
  title,
  subtitle,
  actions = [],
  onOpen,
  muted,
  className,
}: {
  icon: IconComponent;
  title: string;
  subtitle?: string;
  actions?: ArtifactAction[];
  onOpen?: () => void;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex w-full max-w-[575px] items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-hairline', muted && 'opacity-70', className)}>
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-track text-muted-foreground" aria-hidden>
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        {onOpen ? (
          <button type="button" onClick={onOpen} className="block max-w-full truncate text-left text-body font-semibold outline-none hover:text-foreground focus-visible:underline">
            {title}
          </button>
        ) : (
          <p className="truncate text-body font-semibold">{title}</p>
        )}
        {subtitle ? <p className="truncate text-small text-muted-foreground">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {actions.map((a) => {
          const AIcon = a.icon;
          if (a.tone === 'approve')
            return (
              <button
                key={a.label}
                type="button"
                aria-label={a.label}
                title={a.label}
                aria-pressed={a.pressed}
                disabled={a.disabled}
                onClick={a.onClick}
                className={cn(
                  'ml-1 inline-flex size-8 items-center justify-center rounded-full border-[1.5px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                  a.pressed ? 'border-mint bg-mint text-white' : 'border-mint text-mint-ink hover:bg-mint hover:text-white',
                )}
              >
                <Check className="size-4" strokeWidth={2.5} />
              </button>
            );
          return (
            <Button
              key={a.label}
              variant="ghost"
              size="icon-sm"
              aria-label={a.label}
              title={a.label}
              aria-pressed={a.pressed}
              disabled={a.disabled}
              onClick={a.onClick}
              className={cn('text-muted-foreground hover:text-foreground', a.tone === 'danger' && 'hover:text-destructive')}
            >
              <AIcon />
            </Button>
          );
        })}
      </div>
    </div>
  );
}
