'use client';

import { DevHeader } from '@/components/developer/dev-ui';
import { N8nAccess } from '@/components/developer/n8n-access';
import { dev } from '@/lib/copy-dev';

/** The n8n page: the account card in full, under its heading. */
export function N8nPage() {
  return (
    <>
      <DevHeader title={dev.n8n.title} subtitle={dev.n8n.subtitle} />
      <N8nAccess />
    </>
  );
}
