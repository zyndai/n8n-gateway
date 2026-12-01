'use client';

// Which notes went with a question (C12). The list is exactly what was sent, so it is true by construction.
import { BookOpenCheck } from '@/components/icons';
import { DemoBadge } from '@/components/ds';
import { copy } from '@/lib/copy';
import type { RecalledNote } from '@/lib/memory';

export function RecallChips({ notes }: { notes: readonly Pick<RecalledNote, 'id' | 'page' | 'text' | 'demo'>[] }) {
  return (
    <div className="flex w-full max-w-[575px] flex-wrap items-center gap-1.5 text-small text-muted-foreground" aria-label={copy.notebook.usedNotes}>
      <BookOpenCheck className="size-4 shrink-0" aria-hidden />
      <span className="font-medium">{copy.notebook.usedNotes}</span>
      {notes.map((n) => (
        <span key={n.id} title={copy.notebook.chipLabel(copy.notebook.pages[n.page], n.text)} className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-caption text-foreground">
          <span className="truncate">{n.text}</span>
          {n.demo ? <DemoBadge /> : null}
        </span>
      ))}
    </div>
  );
}
