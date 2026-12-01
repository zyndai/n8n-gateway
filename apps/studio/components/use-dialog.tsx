'use client';

// Use it (C7): sets up the person's own assistant around the one they found, then asks its first question. The dialog says
// what that first question costs before anything is paid.
import { Loader2 } from '@/components/icons';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { newKey } from '@/lib/chat-client';
import type { ExploreCard } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { savePendingAsk } from '@/lib/pending-ask';
import { DEFAULT_DAILY_CAP_USD } from '@/lib/mandate';
import type { NotebookPage } from '@/lib/store/mandates';
import { MandateChoices } from '@/components/mandate-card';
import { refreshAssistants, useQueryClient, useQueryEnv } from '@/lib/queries';

export function UseDialog({ card, open, onOpenChange }: { card: ExploreCard; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = copy.use;
  const router = useRouter();
  const client = useQueryClient();
  const { mode } = useQueryEnv();
  const [question, setQuestion] = useState<string>(t.sampleQuestion);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Step two: once the assistant exists, what it may do for the person (C11). Signed before the first question, so the
  // allowance covers it too.
  const [made, setMade] = useState<{ id: string; name: string } | null>(null);
  const [cap, setCap] = useState<string>(DEFAULT_DAILY_CAP_USD);
  const [pages, setPages] = useState<NotebookPage[]>([]);
  // One key per opening of the dialog: a double click, or a second try after a slow answer, is the same request.
  const [key, setKey] = useState(newKey);

  async function go() {
    if (busy || !question.trim()) return;
    setBusy(true);
    setProblem(null);
    try {
      if (mode === 'preview') {
        onOpenChange(false);
        router.push('/home');
        return;
      }
      const res = await fetch(`/api/explore/${encodeURIComponent(card.entityId)}/use`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
      const body = (await res.json().catch(() => ({}))) as { assistantId?: string; error?: string };
      if (!res.ok || !body.assistantId) {
        setProblem(apiMessage(body.error));
        setKey(newKey());
        return;
      }
      setMade({ id: body.assistantId, name: card.name });
      void refreshAssistants(client);
    } catch {
      setProblem(t.failed);
    } finally {
      setBusy(false);
    }
  }

  /** Leaves for the chat: the first question is the test, and the chat page sends it once, from the assistant just made. */
  function finish(assistantId: string) {
    savePendingAsk({ assistantId, message: question.trim(), key: newKey() });
    onOpenChange(false);
    router.push(`/chat/${encodeURIComponent(assistantId)}`);
  }

  async function sign() {
    if (!made || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch(`/api/mandates/${encodeURIComponent(made.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targetEntity: card.entityId, dailyCapUsd: cap, pages }) });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setProblem(apiMessage(body.error));
        return;
      }
      finish(made.id);
    } catch {
      setProblem(copy.mandate.failed);
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    const m = copy.mandate;
    return (
      <Dialog open={open} onOpenChange={() => undefined}>
        <DialogContent className="max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{m.stepTitle(made.name)}</DialogTitle>
            <DialogDescription>{m.stepBody}</DialogDescription>
          </DialogHeader>
          <MandateChoices cap={cap} onCap={setCap} pages={pages} onPages={setPages} name={made.name} disabled={busy} />
          {problem ? (
            <p role="alert" className="text-small text-pink-ink">
              {problem}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" disabled={busy} onClick={() => finish(made.id)}>
              {m.skip}
            </Button>
            <Button disabled={busy} onClick={() => void sign()}>
              {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
              {m.sign}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.title(card.name)}</DialogTitle>
          <DialogDescription>{t.body(card.name)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <p className="rounded-lg bg-muted px-4 py-3 text-body font-medium">{t.cost(formatUsd(card.priceUsd), card.name)}</p>
          <div className="space-y-2">
            <Label htmlFor="use-question">{t.questionLabel}</Label>
            <Textarea id="use-question" value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} maxLength={1000} />
          </div>
          {problem ? (
            <p role="alert" className="text-small text-pink-ink">
              {problem}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
            {t.cancel}
          </Button>
          <Button disabled={busy || !question.trim()} onClick={() => void go()}>
            {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            {busy ? t.working : t.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
