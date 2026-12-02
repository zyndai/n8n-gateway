import type { Metadata } from 'next';
import { WalletPanel } from '@/components/developer/wallet-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.wallet.title };

export default function Page() {
  return (
    <PageFrame>
      <WalletPanel />
    </PageFrame>
  );
}
