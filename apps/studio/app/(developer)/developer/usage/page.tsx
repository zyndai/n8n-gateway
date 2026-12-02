import type { Metadata } from 'next';
import { UsagePanel } from '@/components/developer/usage-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.usage.title };

export default function Page() {
  return (
    <PageFrame>
      <UsagePanel />
    </PageFrame>
  );
}
