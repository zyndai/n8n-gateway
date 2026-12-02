import type { Metadata } from 'next';
import { AgentsPanel } from '@/components/developer/agents-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.agents.title };

export default function Page() {
  return (
    <PageFrame>
      <AgentsPanel />
    </PageFrame>
  );
}
