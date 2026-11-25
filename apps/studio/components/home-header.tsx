'use client';

import { ClipboardCheck, Plus, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import { copy } from '@/lib/copy';

/** The date, the greeting, the gradient line and the four pills. Review scrolls to the card; Verify opens the passport. */
export function HomeHeader({ date, name }: { date: string; name: string }) {
  const { openOwner } = usePassports();
  const p = copy.home.pills;
  return (
    <PageHeader
      date={date}
      greeting={copy.home.greeting(name)}
      hero={copy.home.hero}
      actions={[
        { label: p.ask, href: '/chat', primary: true },
        {
          label: p.review,
          icon: ClipboardCheck,
          onClick: () => {
            const el = document.getElementById('review');
            el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
            el?.focus({ preventScroll: true });
          },
        },
        { label: p.create, icon: Plus, href: '/agents/new' },
        { label: p.verify, icon: ShieldCheck, onClick: openOwner },
      ]}
    />
  );
}
