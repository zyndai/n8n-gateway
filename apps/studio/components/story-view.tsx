'use client';

// The story of a run in plain lines (C3), with a passport thumbnail for each assistant it asked and what was paid.
import { Check, Loader2, ShieldAlert } from '@/components/icons';
import { Passport } from '@/components/ds';
import { copy } from '@/lib/copy';
import { passportView } from '@/lib/passport';
import type { StoryLine } from '@/lib/story';
import { cn } from '@/lib/utils';

function Who({ who }: { who: NonNullable<StoryLine['who']> }) {
  const view = passportView({ kind: 'assistant', name: who.name, handle: '', state: 'ready', id: who.seed, networkId: who.seed });
  return <Passport size="thumbnail" view={view} />;
}

export function StoryView({ lines, label, className }: { lines: StoryLine[]; label?: string; className?: string }) {
  return (
    <div role="group" className={cn('flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm', className)} aria-label={copy.story.heading}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5 text-small">
        <span className="font-medium">{copy.story.heading}</span>
        {label ? <span className="text-caption text-muted-foreground">{label}</span> : null}
      </div>
      {lines.length === 0 ? (
        <p className="p-4 text-small text-muted-foreground">{copy.story.empty}</p>
      ) : (
        <ol className="flex flex-col gap-1 overflow-y-auto p-2" aria-live="polite">
          {lines.map((l) => (
            <li key={l.id} className="flex items-center gap-3 rounded-lg px-2 py-2" data-state={l.state}>
              {l.who ? (
                <Who who={l.who} />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted" aria-hidden>
                  {l.state === 'calling' ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : l.state === 'failed' ? <ShieldAlert className="size-4 text-pink-ink" /> : <Check className="size-4 text-mint-ink" />}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className={cn('text-small', l.state === 'failed' && (l.refused ? 'text-orange-ink' : 'text-pink-ink'), l.state === 'calling' && 'font-medium')}>{l.text}</p>
                {l.passport ? (
                  <p className={cn('flex items-center gap-1 text-caption', l.passport === 'checked' ? 'text-mint-ink' : 'text-orange-ink')}>
                    {l.passport === 'checked' ? <Check className="size-3" aria-hidden /> : <ShieldAlert className="size-3" aria-hidden />}
                    {l.passport === 'checked' ? copy.story.passportChecked : copy.story.passportUnchecked}
                  </p>
                ) : null}
              </div>
              {l.paid ? <span className="shrink-0 text-small font-medium tabular-nums">{copy.story.paid(l.paid)}</span> : l.refused ? <span className="shrink-0 text-small text-muted-foreground">{copy.story.notPaid}</span> : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
