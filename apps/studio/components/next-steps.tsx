'use client';

import { ListChecks } from 'lucide-react';
import { Checklist, SectionCard } from '@/components/ds';
import { usePassports } from '@/components/passport-provider';
import { copy } from '@/lib/copy';

/** "Next steps": verify your passport, try your first assistant, review a draft. Ticked from real state. */
export function NextSteps({ verified, tried, reviewed }: { verified: boolean; tried: boolean; reviewed: boolean }) {
  const { openOwner, ownerState } = usePassports();
  const t = copy.home.next;
  return (
    <SectionCard icon={ListChecks} title={t.title}>
      <Checklist
        items={[
          { label: t.verify, done: verified || ownerState === 'verified', onClick: openOwner },
          { label: t.first, done: tried, href: '/chat' },
          { label: t.review, done: reviewed, href: '/review' },
        ]}
      />
    </SectionCard>
  );
}
