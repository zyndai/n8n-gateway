import type { Metadata } from 'next';
import { KeysPanel } from '@/components/developer/keys-panel';
import { PageFrame } from '@/components/page-frame';
import { dev } from '@/lib/copy-dev';

export const metadata: Metadata = { title: dev.keys.title };

export default function Page() {
  return (
    <PageFrame>
      <KeysPanel />
    </PageFrame>
  );
}
