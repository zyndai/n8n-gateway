import type { Metadata } from 'next';
import { CallsPanel } from '@/components/developer/calls-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.calls.title };

export default function Page() {
  return (
    <PageFrame>
      <CallsPanel />
    </PageFrame>
  );
}
