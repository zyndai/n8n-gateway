'use client';

import { Wallet } from '@/components/icons';
import { useState } from 'react';
import { toast } from 'sonner';
import { BalancePanel, SectionCard } from '@/components/ds';
import type { BalanceAmount, BalanceView } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';

/** "Your balance": the owner's balance in dollars, with Refresh. A failed read says so; it is never shown as $0.00. */
export function BalanceCard({ initial, preview }: { initial: BalanceAmount; preview: boolean }) {
  const [amount, setAmount] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    try {
      if (preview) {
        await new Promise((r) => setTimeout(r, 500));
        setAmount((a) => ({ ...a, readAt: new Date().toISOString() }));
        return;
      }
      const res = await fetch('/api/balances?fresh=1', { cache: 'no-store' });
      const body = (await res.json().catch(() => ({}))) as BalanceView & { error?: string };
      if (!res.ok) return void toast.error(apiMessage(body.error));
      setAmount(body.you);
    } catch {
      toast.error(copy.errors.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard icon={Wallet} title={copy.home.balance.title}>
      <BalancePanel label={copy.home.balance.title} amount={amount} onRefresh={() => void refresh()} refreshing={busy} />
    </SectionCard>
  );
}
