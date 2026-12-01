import type { Metadata } from 'next';
import { NotebookContent } from '@/components/notebook';
import { copy } from '@/lib/copy';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.notebook.title };
export const dynamic = 'force-dynamic';

/** The notebook only checks that you are signed in; the notes are read from the browser's data cache. */
export default async function NotebookPage() {
  await requireGuidedSession('/notebook');
  return <NotebookContent />;
}
