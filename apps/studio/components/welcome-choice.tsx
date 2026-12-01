'use client';

import { Bot, Code2, Loader2 } from '@/components/icons';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Identicon } from '@/components/ds/identicon';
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
        // A full load: the person's account has just changed, so the app starts fresh (and the layout fills its data cache).
        window.location.replace(body.next);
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

  const cards: { id: Experience; icon: typeof Bot; title: string; body: string }[] = [
    { id: 'guided', icon: Bot, title: c.guided.title, body: c.guided.body },
    { id: 'developer', icon: Code2, title: c.developer.title, body: c.developer.body },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-heading">{c.title}</h1>
        <p className="text-body text-muted-foreground">{c.subtitle}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2" role="group" aria-label={c.title}>
        {cards.map(({ id, icon: Icon, title, body }) => (
          <div key={id} className={cn('flex flex-col gap-4 rounded-card border border-border bg-card p-6 shadow-hairline transition-shadow hover:shadow-card-hover', busy === id && 'border-primary')}>
            <Door kind={id} label={id === 'guided' ? c.guided.picture : c.developer.picture} />
            <span className="sr-only">
              <Icon aria-hidden />
            </span>
            <div className="flex-1 space-y-1">
              <h2 className="text-title">{title}</h2>
              <p className="text-small text-muted-foreground">{body}</p>
            </div>
            <Button variant={id === 'guided' ? 'default' : 'outline'} disabled={busy !== null} onClick={() => void choose(id)} aria-label={`${c.choose}: ${title}`}>
              {busy === id ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
              {busy === id ? c.working : c.choose}
            </Button>
          </div>
        ))}
      </div>
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-small text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** An illustrated door: a tall arch with what is behind it. Drawn with the app's own colours, so it follows light and dark. */
function Door({ kind, label }: { kind: Experience; label: string }) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={label} className="mx-auto h-32 w-32 text-foreground">
      <rect x="28" y="14" width="64" height="98" rx="32" className="fill-muted stroke-border" strokeWidth="2" />
      <rect x="28" y="14" width="64" height="98" rx="32" fill="none" className="stroke-foreground" strokeWidth="1.5" strokeDasharray="2 5" />
      <circle cx="80" cy="66" r="3" className="fill-foreground" />
      {kind === 'guided' ? (
        <g>
          <rect x="42" y="38" width="36" height="44" rx="6" className="fill-card stroke-foreground" strokeWidth="1.5" />
          <foreignObject x="48" y="44" width="24" height="24">
            <Identicon seed="studio-door" size={24} />
          </foreignObject>
          <rect x="48" y="72" width="24" height="3" rx="1.5" className="fill-foreground" />
          <rect x="48" y="77" width="14" height="3" rx="1.5" className="fill-muted-foreground" />
        </g>
      ) : (
        <g className="stroke-foreground" strokeWidth="1.5" fill="none">
          <rect x="41" y="40" width="16" height="12" rx="3" className="fill-card" />
          <rect x="63" y="56" width="16" height="12" rx="3" className="fill-card" />
          <rect x="41" y="72" width="16" height="12" rx="3" className="fill-card" />
          <path d="M57 46 C 60 46, 60 62, 63 62 M57 78 C 60 78, 60 62, 63 62" />
        </g>
      )}
    </svg>
  );
}
