'use client';

// Chat mode of Home (restyle): a serif headline, the two-layer composer, three shortcut cards and the recent conversations.
import Link from 'next/link';
import { useMemo, useSyncExternalStore } from 'react';
import { ArrowRight, Check } from '@/components/icons';
import { PageTitle, markerBg, markerFor } from '@/components/ds';
import { HomeComposer } from '@/components/home-composer';
import { TodayStrip } from '@/components/home/today-strip';
import { usePassports } from '@/components/passport-provider';
import { copy } from '@/lib/copy';
import { friendlyWhen } from '@/lib/format';
import type { MentionSource } from '@/lib/mention';
import type { ChatTurn } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface HomeChatProps {
  name: string;
  assistants: MentionSource[];
  reviewCount: number;
  hasAssistants: boolean;
  reviewed: boolean;
  verified: boolean;
}

export function HomeChat({ name, assistants, reviewCount, hasAssistants, reviewed, verified }: HomeChatProps) {
  const { openOwner, ownerState } = usePassports();
  const s = copy.home.shortcuts;
  return (
    <div className="mx-auto flex w-full max-w-[var(--chat-column)] flex-col gap-8 pt-[clamp(1.5rem,7vh,4.5rem)] pb-10">
      <div className="reveal-soft flex flex-col items-center gap-2 text-center" style={{ '--i': 0 } as React.CSSProperties}>
        <p className="text-body text-muted-foreground">{copy.home.greeting(name)}</p>
        <PageTitle>{copy.home.hero}</PageTitle>
      </div>
      {hasAssistants ? (
        <div className="reveal-soft" style={{ '--i': 1 } as React.CSSProperties}>
          <TodayStrip />
        </div>
      ) : null}
      <div className="reveal-soft" style={{ '--i': 1 } as React.CSSProperties} data-tour="ask">
        <HomeComposer assistants={assistants} />
      </div>
      <ul className="grid gap-3 sm:grid-cols-3" aria-label={s.label}>
        <li className="reveal-soft" style={{ '--i': 2 } as React.CSSProperties}>
          <ShortcutCard href="/review" mark="gold" title={s.review.title} body={s.review.body} action={s.review.action(reviewCount)} done={reviewed && reviewCount === 0} />
        </li>
        <li className="reveal-soft" style={{ '--i': 3 } as React.CSSProperties}>
          <ShortcutCard href="/agents/new" mark="cyan" title={s.create.title} body={s.create.body} action={s.create.action} done={hasAssistants} />
        </li>
        <li className="reveal-soft" style={{ '--i': 4 } as React.CSSProperties}>
          <ShortcutCard onClick={openOwner} mark="violet" title={s.verify.title} body={s.verify.body} action={s.verify.action} done={verified || ownerState === 'verified'} />
        </li>
      </ul>
      <div className="reveal-soft" style={{ '--i': 5 } as React.CSSProperties}>
        <RecentConversations assistants={assistants} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ Shortcut cards

type MarkKind = 'gold' | 'cyan' | 'violet';

/** A small geometric mark: two squares, a half disc, or rings. */
function Mark({ kind }: { kind: MarkKind }) {
  const common = { viewBox: '0 0 32 32', 'aria-hidden': true, className: 'size-8 shrink-0' } as const;
  if (kind === 'gold')
    return (
      <svg {...common}>
        <rect x="3" y="9" width="16" height="16" rx="3" fill="var(--gold)" />
        <rect x="13" y="5" width="16" height="16" rx="3" fill="var(--gold)" opacity="0.4" />
      </svg>
    );
  if (kind === 'cyan')
    return (
      <svg {...common}>
        <path d="M4 22a12 12 0 0 1 24 0Z" fill="var(--cyan)" />
        <path d="M9 22a7 7 0 0 1 14 0Z" fill="var(--cyan-soft)" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="16" cy="16" r="12" fill="none" stroke="var(--violet)" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="6" fill="var(--violet)" />
    </svg>
  );
}

function ShortcutCard({ href, onClick, mark, title, body, action, done }: { href?: string; onClick?: () => void; mark: MarkKind; title: string; body: string; action: string; done: boolean }) {
  const inner = (
    <>
      <span className="flex flex-1 items-start gap-3 bg-surface p-4">
        <Mark kind={mark} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-body font-semibold">
            {title}
            {done ? (
              <span className="inline-flex size-4 items-center justify-center rounded-full bg-mint-soft text-mint-ink">
                <Check className="size-3" strokeWidth={2.5} aria-hidden />
                <span className="sr-only">{copy.home.shortcuts.done}</span>
              </span>
            ) : null}
          </span>
          <span className="mt-1 block text-small text-muted-foreground">{body}</span>
        </span>
      </span>
      <span className="flex items-center justify-between border-t border-border bg-track px-4 py-2.5 text-small font-medium">
        {action}
        <ArrowRight className="size-4 text-muted-foreground transition-transform duration-[140ms] group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </span>
    </>
  );
  const cls = 'group flex h-full w-full flex-col overflow-hidden rounded-card border border-border text-left outline-none transition-[border-color,box-shadow] duration-[140ms] hover:border-foreground/25 hover:shadow-card-hover focus-visible:ring-2 focus-visible:ring-ring';
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

// ------------------------------------------------------------------------------------------------ Recent conversations

interface Conversation {
  id: string;
  assistant: string;
  question: string;
  at: string | null;
}

const subscribe = () => () => {};

/** The last question asked in each assistant's thread, newest first. Threads are kept in this browser (`studio.chat.<id>`). */
function useConversations(assistants: MentionSource[]): Conversation[] | undefined {
  const keys = useMemo(() => assistants.map((a) => `studio.chat.${a.id}`), [assistants]);
  const snapshot = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return JSON.stringify(keys.map((k) => window.localStorage.getItem(k)));
      } catch {
        return '[]';
      }
    },
    () => undefined,
  );
  return useMemo(() => {
    if (snapshot === undefined) return undefined;
    const raws = JSON.parse(snapshot) as (string | null)[];
    const out: Conversation[] = [];
    assistants.forEach((a, i) => {
      const raw = raws[i];
      if (!raw) return;
      try {
        const turns = JSON.parse(raw) as ChatTurn[];
        const asked = [...turns].reverse().find((t) => t.role === 'user');
        if (!asked) return;
        const last = turns[turns.length - 1];
        out.push({ id: a.id, assistant: a.name, question: asked.text, at: last?.at ?? asked.at ?? null });
      } catch {
        /* an unreadable thread is just not listed */
      }
    });
    return out.sort((x, y) => (y.at ? Date.parse(y.at) : 0) - (x.at ? Date.parse(x.at) : 0)).slice(0, 5);
  }, [snapshot, assistants]);
}

function RecentConversations({ assistants }: { assistants: MentionSource[] }) {
  const list = useConversations(assistants);
  const r = copy.home.recent;
  return (
    <section aria-labelledby="recent-title">
      <h2 id="recent-title" className="mb-3 text-small font-medium text-muted-foreground">
        {r.title}
      </h2>
      {list === undefined ? (
        <div className="h-16" aria-hidden />
      ) : list.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-5 text-center text-small text-muted-foreground">{r.empty}</p>
      ) : (
        <ol className="relative flex flex-col">
          <span aria-hidden className="absolute top-3 bottom-3 left-[5px] w-px bg-border" />
          {list.map((c) => (
            <li key={c.id}>
              <Link
                href={`/chat/${encodeURIComponent(c.id)}`}
                aria-label={r.open(c.assistant)}
                className="group relative flex items-center gap-4 rounded-lg py-2.5 pr-3 pl-6 outline-none transition-colors hover:bg-track focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden className={cn('absolute top-1/2 left-0 size-[11px] -translate-y-1/2 rounded-full ring-4 ring-background transition-shadow group-hover:ring-track', markerBg[markerFor(c.id)])} />
                <span className="min-w-0 flex-1 truncate text-body">{c.question}</span>
                <span className="shrink-0 text-small text-muted-foreground">{c.at ? `${c.assistant} · ${friendlyWhen(c.at)}` : c.assistant}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
