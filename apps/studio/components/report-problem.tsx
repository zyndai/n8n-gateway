'use client';

// "Report a problem" under an answer (C19). One click, no form: it counts toward the trust score of whoever answered, and
// that is all it does. Said once, so pressing again after a reload changes nothing.
import { useState } from 'react';
import { toast } from 'sonner';
import { Flag } from '@/components/icons';
import { copy } from '@/lib/copy';

export function ReportProblem({ assistantId, runId, onReported }: { assistantId: string; runId: string; onReported?: () => void }) {
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const send = async () => {
    setState('sending');
    try {
      const res = await fetch(`/api/agents/${encodeURIComponent(assistantId)}/runs/${encodeURIComponent(runId)}/report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!res.ok) throw new Error('report');
      setState('done');
      toast.success(copy.chat.report.thanks);
      onReported?.();
    } catch {
      setState('idle');
      toast.error(copy.chat.report.failed);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void send()}
      disabled={state !== 'idle'}
      className="inline-flex w-fit items-center gap-1.5 rounded-md px-1 py-0.5 text-caption text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:text-muted-foreground"
    >
      <Flag className="size-3.5" aria-hidden />
      {state === 'done' ? copy.chat.report.done : copy.chat.report.action}
    </button>
  );
}
