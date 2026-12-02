import type { Metadata } from 'next';
import { N8nPage } from '@/components/developer/n8n-page';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.n8n.title };

export default function Page() {
  return (
    <PageFrame narrow>
      <N8nPage />
    </PageFrame>
  );
}
