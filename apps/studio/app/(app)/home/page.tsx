import type { Metadata } from 'next';
import { HomeContent } from '@/components/home/home-content';
import { copy } from '@/lib/copy';
import { firstName } from '@/lib/format';
import { requireGuidedSession } from '@/lib/session';

export const metadata: Metadata = { title: copy.home.title };
export const dynamic = 'force-dynamic';

/** Home only checks that you are signed in; what it shows is read from the browser's data cache (HomeContent). */
export default async function HomePage() {
  const session = await requireGuidedSession('/home');
  return <HomeContent name={firstName(session.name || session.handle)} />;
}
