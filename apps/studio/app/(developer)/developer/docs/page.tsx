import type { Metadata } from 'next';
import { DocsPanel } from '@/components/developer/docs-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.docs.title };

export default function Page() {
  return (
    <PageFrame>
      <DocsPanel />
    </PageFrame>
  );
}
