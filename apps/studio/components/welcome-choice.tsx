'use client';

import { Code2, Loader2, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { AccountProfile, Experience, OnboardingResponse } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { routeFor } from '@/lib/onboarding-route';
import { cn } from '@/lib/utils';

/** "How would you like to get started?": two cards. Nothing is provisioned until the person chooses. */
export function WelcomeChoice({ preview }: { preview: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Experience | null>(null);
  const [error, setError] = useState<string | null>(null);
  const c = copy.welcome;

  async function choose(experience: Experience) {
    if (busy) return;
    setBusy(experience);
    setError(null);
    try {
      if (preview) {
        // Preview mode has no backend: show where each choice leads.
        router.push(experience === 'developer' ? '/developer' : '/home');
        return;
      }
      const res = await fetch('/api/onboarding/experience', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ experience }) });
      const body = (await res.json().catch(() => ({}))) as Partial<OnboardingResponse> & { error?: string; profile?: AccountProfile };
      if (res.ok && body.next) {
        if (body.profile?.returning && body.profile.handle && experience === 'guided') toast.success(c.welcomeBack(body.profile.handle), { description: c.welcomeBackBody });
        router.replace(body.next);
        router.refresh();
        return;
      }
      // Already chosen earlier (another tab, a reload): carry on where they stand.
      if (body.error === 'already_chosen' && body.profile) return void router.replace(routeFor(body.profile));
      setError(body.error === 'workspace' ? c.workspace : apiMessage(body.error));
      setBusy(null);
    } catch {
      setError(copy.errors.network);
      setBusy(null);
    }
  }

  const cards: { id: Experience; icon: typeof Sparkles; title: string; body: string }[] = [
    { id: 'guided', icon: Sparkles, title: c.guided.title, body: c.guided.body },
    { id: 'developer', icon: Code2, title: c.developer.title, body: c.developer.body },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-doc-title">{c.title}</h1>
        <p className="text-sm text-muted-foreground">{c.subtitle}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2" role="group" aria-label={c.title}>
        {cards.map(({ id, icon: Icon, title, body }) => (
          <div key={id} className={cn('flex flex-col gap-4 rounded-card border border-border bg-card p-6 shadow-hairline transition-shadow hover:shadow-card-hover', busy === id && 'border-primary')}>
            <span className="inline-flex size-11 items-center justify-center rounded-[14px] bg-lavender-soft text-primary" aria-hidden>
              <Icon className="size-5" />
            </span>
            <div className="flex-1 space-y-1">
              <h2 className="text-title">{title}</h2>
              <p className="text-sm text-muted-foreground">{body}</p>
            </div>
            <Button variant={id === 'guided' ? 'gradient' : 'outline'} disabled={busy !== null} onClick={() => void choose(id)} aria-label={`${c.choose}: ${title}`}>
              {busy === id ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
              {busy === id ? c.working : c.choose}
            </Button>
          </div>
        ))}
      </div>
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
