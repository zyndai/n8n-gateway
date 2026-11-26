'use client';

import { Wallet } from '@/components/icons';
import { useState } from 'react';
import { toast } from 'sonner';
import { BalancePanel, SectionCard } from '@/components/ds';
import type { BalanceAmount } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { refreshBalances, useBalances, useQueryClient, useQueryEnv } from '@/lib/queries';

const COULD_NOT_READ: BalanceAmount = { usd: null, state: 'unavailable', readAt: '' };

/**
 * "Your balance": the owner's balance in dollars, with Refresh. Balances come from the chain, so the page does not wait
 * for them: a placeholder shows until the first read arrives. A failed read says so; it is never shown as $0.00.
 */
export function BalanceCard() {
  const client = useQueryClient();
  const { mode } = useQueryEnv();
  const balances = useBalances();
  const [busy, setBusy] = useState(false);
  const amount: BalanceAmount | undefined = balances.data?.you ?? (balances.isError ? { ...COULD_NOT_READ, readAt: new Date(balances.errorUpdatedAt).toISOString() } : undefined);

  async function refresh() {
    setBusy(true);
    try {
      if (mode === 'preview') {
        await new Promise((r) => setTimeout(r, 500));
        return;
      }
      await refreshBalances(client);
    } catch (err) {
      toast.error(err instanceof Error && 'code' in err && typeof err.code === 'string' ? apiMessage(err.code) : copy.errors.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard icon={Wallet} title={copy.home.balance.title}>
      <BalancePanel label={copy.home.balance.title} amount={amount} onRefresh={() => void refresh()} refreshing={busy || (balances.isFetching && amount !== undefined)} />
    </SectionCard>
  );
}
