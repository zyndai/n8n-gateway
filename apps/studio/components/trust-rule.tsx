'use client';

// The trust floor applies in Explore, on setup and before a Studio-managed Gateway hire.
import { useState } from 'react';
import { toast } from 'sonner';
import { copy } from '@/lib/copy';
import { useQueryEnv } from '@/lib/queries';

export const TRUST_RULE_MIN = 70;

export function TrustRule({ initial }: { initial: number | null }) {
  const { mode } = useQueryEnv();
  const [on, setOn] = useState((initial ?? 0) >= TRUST_RULE_MIN);
  const [busy, setBusy] = useState(false);
  const t = copy.trust.rule;

  async function change(next: boolean) {
    setOn(next);
    if (mode === 'preview') return;
    setBusy(true);
    try {
      const res = await fetch('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ minTrust: next ? TRUST_RULE_MIN : null }) });
      if (!res.ok) throw new Error('refused');
      toast.success(t.saved);
    } catch {
      setOn(!next);
      toast.error(t.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-4 accent-foreground" checked={on} disabled={busy} onChange={(e) => void change(e.target.checked)} />
      <span>
        <span className="block text-body font-medium">{t.label}</span>
        <span className="block text-small text-muted-foreground">{t.help}</span>
      </span>
    </label>
  );
}
