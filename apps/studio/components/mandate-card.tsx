'use client';

// What an assistant may do for the person (C11): the daily allowance, the real limits, the notebook pages it may read, and
// Pause and Revoke. It never promises an "ask first" partway through a run: Studio checks the allowance before a run starts.
import { BookOpenCheck, ShieldCheck } from '@/components/icons';
import { useState } from 'react';
import { toast } from 'sonner';
import { SectionCard } from '@/components/ds';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { DAILY_CAP_CHOICES_USD, DEFAULT_DAILY_CAP_USD, MAX_HIRES_PER_QUESTION, MAX_PER_HIRE_USD } from '@/lib/mandate';
import type { MandateView } from '@/lib/mandate-view';
import { keys, useMandate, useQueryClient } from '@/lib/queries';
import { NOTEBOOK_PAGES, type NotebookPage } from '@/lib/store/mandates';
import { cn } from '@/lib/utils';

/** The allowance and pages, as chosen on the card and in the Use it dialog. */
export function MandateChoices({ cap, onCap, pages, onPages, name, disabled }: { cap: string; onCap: (v: string) => void; pages: NotebookPage[]; onPages: (p: NotebookPage[]) => void; name: string; disabled?: boolean }) {
  const t = copy.mandate;
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-small font-medium">{t.allowanceLabel}</legend>
        <div className="flex flex-wrap gap-2">
          {DAILY_CAP_CHOICES_USD.map((c) => (
            <label key={c} className={cn('cursor-pointer rounded-lg border px-3 py-1.5 text-small font-medium tabular-nums has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', cap === c ? 'border-foreground bg-foreground text-background' : 'border-border bg-surface')}>
              <input type="radio" name="daily-cap" value={c} checked={cap === c} onChange={() => onCap(c)} className="sr-only" />
              {formatUsd(c)}
            </label>
          ))}
        </div>
        <p className="text-small text-muted-foreground">{t.allowanceHelp}</p>
      </fieldset>
      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-small font-medium">{t.notes}</legend>
        {NOTEBOOK_PAGES.map((p) => (
          <label key={p} className="flex cursor-pointer items-center gap-2 text-body">
            <input type="checkbox" className="size-4 accent-foreground" checked={pages.includes(p)} onChange={(e) => onPages(e.target.checked ? [...pages, p] : pages.filter((x) => x !== p))} />
            {copy.notebook.pages[p]}
          </label>
        ))}
        <p className="text-small text-muted-foreground">{t.notesLine(name)}</p>
        <p className="text-small text-muted-foreground">{t.notesShare}</p>
      </fieldset>
    </div>
  );
}

export function MandateCard({ assistantId, name }: { assistantId: string; name: string }) {
  const { data: m } = useMandate(assistantId);
  const client = useQueryClient();
  const t = copy.mandate;
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cap, setCap] = useState<string>(DEFAULT_DAILY_CAP_USD);
  const [pages, setPages] = useState<NotebookPage[]>([]);
  if (!m) return null;

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/mandates/${encodeURIComponent(assistantId)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error('refused');
      const out = (await res.json()) as { mandate: MandateView | null };
      client.setQueryData(keys.mandate(assistantId), out.mandate);
      toast.success(t.saved);
      return true;
    } catch {
      toast.error(t.failed);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const revoked = m.state === 'revoked';
  const capUsd = Number(m.dailyCapUsd).toFixed(2);
  return (
    <SectionCard icon={ShieldCheck} title={t.title} actions={<span className={cn('rounded-md px-2 py-0.5 text-caption font-semibold', m.state === 'active' ? 'bg-mint-soft text-mint-ink' : 'bg-grey-soft text-grey-ink')}>{t.state[m.state]}</span>}>
      <div className="space-y-4">
        <p className="text-body">{t.limits(formatUsd(capUsd), formatUsd(MAX_PER_HIRE_USD), MAX_HIRES_PER_QUESTION)}</p>
        <p className="text-small text-muted-foreground">{t.noAsk}</p>
        <p className="text-small font-medium tabular-nums">{t.spentToday(formatUsd(m.spentTodayUsd), formatUsd(capUsd))}</p>
        <div className={cn('rounded-lg bg-muted px-4 py-3', revoked && 'opacity-60')} aria-disabled={revoked}>
          <p className="flex items-center gap-2 text-small font-medium">
            <BookOpenCheck className="size-4" aria-hidden />
            {t.notes}
          </p>
          {revoked ? (
            <p className="mt-1 text-small text-muted-foreground">{t.notesGreyed}</p>
          ) : (
            <>
              <ul className="mt-1 flex flex-wrap gap-1.5" aria-label={t.notes}>
                {m.pages.length ? m.pages.map((p) => <li key={p} className="rounded-md bg-surface px-2 py-0.5 text-small">{copy.notebook.pages[p]}</li>) : <li className="text-small text-muted-foreground">{copy.notebook.usedNotesNone}</li>}
              </ul>
              {m.pages.length ? <p className="mt-1 text-small text-muted-foreground">{t.notesLine(name)}</p> : null}
            </>
          )}
        </div>
        {revoked ? <p className="text-small text-muted-foreground">{t.revokedNote}</p> : null}
        {editing && !revoked ? (
          <div className="space-y-3">
            <MandateChoices cap={cap} onCap={setCap} pages={pages} onPages={setPages} name={name} disabled={busy} />
            <div className="flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => void send({ dailyCapUsd: cap, pages }).then((ok) => ok && setEditing(false))}>
                {copy.agent.settings.save}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
                {copy.agent.settings.cancel}
              </Button>
            </div>
          </div>
        ) : null}
        {!revoked ? (
          <div className="flex flex-wrap gap-2">
            {m.state === 'active' ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void send({ state: 'paused' })}>
                {t.pause}
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void send({ state: 'active' })}>
                {t.resume}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setCap(Number(m.dailyCapUsd).toFixed(2));
                setPages(m.pages);
                setEditing((e) => !e);
              }}
            >
              {t.change}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
              onClick={() => {
                if (window.confirm(t.revokeConfirm)) void send({ state: 'revoked' });
              }}
            >
              {t.revoke}
            </Button>
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
