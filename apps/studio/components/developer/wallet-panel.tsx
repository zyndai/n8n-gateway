'use client';

// Wallet (docs/DEVELOPER_PORTAL_PLAN.md, P2.8): public addresses and balances only. The keys behind them stay in the Gateway.
import { DataTable, DevHeader, LoadError, MonoValue, shortId, Td } from '@/components/developer/dev-ui';
import { SectionCard } from '@/components/ds';
import { Bone, RowsSkeleton } from '@/components/ds/skeletons';
import { Wallet } from '@/components/icons';
import { dev } from '@/lib/copy-dev';
import { useWallet } from '@/lib/developer-client';
import { formatUsd } from '@/lib/format';

const w = dev.wallet;
const balance = (v: string | null) => (v === null ? <span className="text-muted-foreground">{w.unknown}</span> : formatUsd(v));

export function WalletPanel() {
  const { data: wallet, error, refetch, isPending } = useWallet();
  return (
    <>
      <DevHeader title={w.title} subtitle={w.subtitle} />
      {error && !wallet ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isPending || !wallet ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label={dev.loading}>
          <Bone className="h-32 rounded-card" />
          <RowsSkeleton rows={3} />
        </div>
      ) : (
        <div className="space-y-4">
          <SectionCard icon={Wallet} title={w.owner.title}>
            <p className="mb-3 text-small text-muted-foreground">{w.owner.body}</p>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="text-small text-muted-foreground">{w.owner.address}</dt>
                <dd>
                  <MonoValue value={wallet.payer} label={w.copy} />
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-small text-muted-foreground">{w.owner.balance}</dt>
                <dd className="text-heading tabular-nums">{balance(wallet.payerBalanceUsd)}</dd>
              </div>
            </dl>
          </SectionCard>
          <section aria-labelledby="wallet-agents" className="space-y-2">
            <div>
              <h2 id="wallet-agents" className="text-title">
                {w.agents.title}
              </h2>
              <p className="text-small text-muted-foreground">{w.agents.body}</p>
            </div>
            {wallet.listings.length === 0 ? (
              <p className="rounded-card border border-dashed border-border px-4 py-6 text-center text-small text-muted-foreground">{w.agents.empty}</p>
            ) : (
              <DataTable label={w.agents.title} columns={[{ label: w.agents.agent }, { label: w.agents.address }, { label: w.agents.balance, className: 'text-right' }]}>
                {wallet.listings.map((l) => (
                  <tr key={l.listingId}>
                    <Td className="font-medium">{l.name}</Td>
                    <Td>
                      <MonoValue value={l.address} short={shortId(l.address, 10, 6)} label={w.copy} />
                    </Td>
                    <Td className="text-right tabular-nums">{balance(l.balanceUsd)}</Td>
                  </tr>
                ))}
              </DataTable>
            )}
          </section>
          <p className="text-caption text-muted-foreground">
            {w.network} {w.starter}
          </p>
        </div>
      )}
    </>
  );
}
