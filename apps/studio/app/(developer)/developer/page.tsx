import type { Metadata } from 'next';
import { OverviewPanel } from '@/components/developer/overview-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.overview.title };

export default function Page() {
  return (
    <PageFrame>
      <OverviewPanel />
    </PageFrame>
  );
}
