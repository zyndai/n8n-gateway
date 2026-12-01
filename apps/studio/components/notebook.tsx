'use client';

// The notebook (C12): four pages of notes, each with a Forget button, and proposals that wait for a yes.
import { BookOpenCheck, Download } from '@/components/icons';
import { useState } from 'react';
import { toast } from 'sonner';
import { DemoBadge, EmptyState, SectionCard } from '@/components/ds';
import { RowsSkeleton } from '@/components/ds/skeletons';
import { PageFrame } from '@/components/page-frame';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { copy } from '@/lib/copy';
import { keys, useNotebook, useQueryClient, useQueryEnv } from '@/lib/queries';
import { NOTEBOOK_PAGES, type NotebookPage } from '@/lib/store/mandates';
import type { MemoryFact } from '@/lib/store/memory';

/** One call against the notebook API. True when it worked. */
async function call(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<boolean> {
  try {
    const res = await fetch(path, { method, headers: body !== undefined ? { 'Content-Type': 'application/json' } : {}, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    return res.ok;
  } catch {
    return false;
  }
}

export function useNotebookActions() {
  const client = useQueryClient();
  const { mode } = useQueryEnv();
  const refresh = () => client.invalidateQueries({ queryKey: keys.notebook });
  return {
    async add(page: NotebookPage, text: string): Promise<boolean> {
      if (mode === 'preview') return true;
      const ok = await call('POST', '/api/notebook', { page, text });
      if (ok) void refresh();
      return ok;
    },
    async save(id: string): Promise<boolean> {
      if (mode === 'preview') return true;
      const ok = await call('PATCH', `/api/notebook/${encodeURIComponent(id)}`, { action: 'save' });
      if (ok) void refresh();
      return ok;
    },
    async forget(id: string): Promise<boolean> {
      if (mode === 'preview') return true;
      // It leaves the page at once; if the server refuses, it comes back.
      const before = client.getQueryData<MemoryFact[]>(keys.notebook);
      client.setQueryData<MemoryFact[]>(keys.notebook, (list) => list?.filter((n) => n.id !== id));
      const ok = await call('DELETE', `/api/notebook/${encodeURIComponent(id)}`);
      if (!ok) client.setQueryData(keys.notebook, before);
      else void refresh();
      return ok;
    },
  };
}

function Note({ note, onSave, onForget }: { note: MemoryFact; onSave: () => void; onForget: () => void }) {
  const t = copy.notebook;
  return (
    <li className="flex items-start gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-body">{note.text}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-small text-muted-foreground">
          {note.state === 'proposed' ? t.proposed : note.source === 'you' ? t.fromYou : t.fromAssistant}
          {note.demo ? <DemoBadge /> : null}
        </p>
      </div>
      {note.state === 'proposed' ? (
        <Button size="sm" onClick={onSave}>
          {t.rememberYes}
        </Button>
      ) : null}
      <Button size="sm" variant="ghost" aria-label={t.forgetLabel(note.text)} onClick={onForget}>
        {note.state === 'proposed' ? t.rememberNo : t.forget}
      </Button>
    </li>
  );
}

export function NotebookContent() {
  const { data, isError } = useNotebook();
  const act = useNotebookActions();
  const { mode } = useQueryEnv();
  const [page, setPage] = useState<NotebookPage>('about');
  const [text, setText] = useState('');
  const t = copy.notebook;

  async function add() {
    if (!text.trim()) return;
    if (await act.add(page, text)) {
      setText('');
      toast.success(t.added);
    } else toast.error(t.failed);
  }
  async function forget(id: string) {
    if (await act.forget(id)) toast.success(t.forgotten);
    else toast.error(t.failed);
  }
  async function save(id: string) {
    if (await act.save(id)) toast.success(t.saved);
    else toast.error(t.failed);
  }

  return (
    <PageFrame narrow className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="text-heading">{t.title}</h1>
          <p className="mt-1 text-body text-muted-foreground">{t.subtitle}</p>
        </div>
        {mode === 'preview' ? null : (
          <Button asChild variant="outline" size="sm" title={t.export.note}>
            <a href="/api/notebook/export" download>
              <Download aria-hidden />
              {t.export.action}
            </a>
          </Button>
        )}
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="note-text" className="mb-1 block text-small font-medium">
            {t.addLabel}
          </label>
          <Input id="note-text" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder={t.addPlaceholder} />
        </div>
        <div>
          <label htmlFor="note-page" className="mb-1 block text-small font-medium">
            {t.pageLabel}
          </label>
          <select id="note-page" value={page} onChange={(e) => setPage(e.target.value as NotebookPage)} className="h-10 rounded-lg border border-input bg-surface px-3 text-body outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {NOTEBOOK_PAGES.map((p) => (
              <option key={p} value={p}>
                {t.pages[p]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={!text.trim()}>
          {t.add}
        </Button>
      </form>
      {isError && data === undefined ? (
        <EmptyState icon={BookOpenCheck} title={t.error} />
      ) : data === undefined ? (
        <RowsSkeleton rows={4} />
      ) : data.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title={t.emptyAll} />
      ) : (
        <div className="space-y-4">
          {NOTEBOOK_PAGES.map((p) => {
            const notes = data.filter((n) => n.page === p);
            return (
              <SectionCard key={p} icon={BookOpenCheck} title={t.pages[p]}>
                {notes.length ? (
                  <ul className="divide-y divide-border">
                    {notes.map((n) => (
                      <Note key={n.id} note={n} onSave={() => void save(n.id)} onForget={() => void forget(n.id)} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-small text-muted-foreground">{t.empty}</p>
                )}
              </SectionCard>
            );
          })}
        </div>
      )}
    </PageFrame>
  );
}
