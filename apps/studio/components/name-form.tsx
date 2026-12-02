'use client';

import { Check, Loader2 } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { Passport, useReveal } from '@/components/ds';
import { Button } from '@/components/ui/button';
import { passportView } from '@/lib/passport';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AccountProfile, Experience, OnboardingResponse } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { cn } from '@/lib/utils';

type Phase = 'form' | 'working' | 'done';

/**
 * "What should we call you?": the name, then the claim of a username, with its three steps shown. Every stage is
 * saved by the server, so a reload or a second click picks up where it stopped. A claim that was interrupted
 * (`claiming`) or whose workspace is missing (`claimed`) resumes by itself.
 */
export function NameForm({ initialName, handle: claimedHandle, stage, picture = null, preview, experience = 'guided' }: { initialName: string; handle: string | null; stage: AccountProfile['stage']; picture?: string | null; preview: boolean; experience?: Experience }) {
  const c = copy.name;
  const [name, setName] = useState(initialName);
  const [phase, setPhase] = useState<Phase>('form');
  const [step, setStep] = useState(0);
  const [handle, setHandle] = useState<string | null>(claimedHandle);
  // The Zynd ID the passport is drawn from, once the server says it.
  const [zyndId, setZyndId] = useState<string | null>(null);
  const [issuedAt, setIssuedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(stage === 'claimed');
  const started = useRef(false);

  async function submit(typed: string) {
    setError(null);
    setPhase('working');
    setStep(0);
    const t1 = setTimeout(() => setStep(1), 700);
    const t2 = setTimeout(() => setStep(2), 2200);
    try {
      if (preview) {
        await new Promise((r) => setTimeout(r, 2800));
        setHandle('maya-rao-x7k2');
        setZyndId('zns:dev:preview');
        setIssuedAt(new Date().toISOString());
        setPhase('done');
        return;
      }
      const res = await fetch('/api/onboarding/name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: typed }) });
      const body = (await res.json().catch(() => ({}))) as Partial<OnboardingResponse> & { error?: string; profile?: AccountProfile };
      if (res.ok && body.profile?.handle) {
        setHandle(body.profile.handle);
        setZyndId((body as { zyndId?: string | null }).zyndId ?? null);
        setIssuedAt(new Date().toISOString());
        setFinishing(false);
        setPhase('done');
        return;
      }
      setPhase('form');
      if (body.profile?.handle) {
        // Claimed, but the workspace is not ready: show the real handle and offer to finish.
        setHandle(body.profile.handle);
        setFinishing(true);
        setError(null);
      } else {
        if (body.profile?.displayName) setName(body.profile.displayName);
        setError(body.error === 'name_invalid' ? c.invalid : body.error === 'registry' ? c.registryKept : apiMessage(body.error));
      }
    } catch {
      setPhase('form');
      setError(copy.errors.network);
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
    }
  }

  // An interrupted claim, or a claim without its workspace: carry on by itself, once.
  useEffect(() => {
    if (started.current || (stage !== 'claiming' && stage !== 'claimed') || preview) return;
    started.current = true;
    void submit(initialName || claimedHandle || 'Studio user');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'done' && handle) {
    return <Issued name={name.trim() || handle} handle={handle} zyndId={zyndId ?? handle} issuedAt={issuedAt ?? new Date().toISOString()} picture={picture} experience={experience} />;
  }

  if (phase === 'working') {
    return (
      <div className="space-y-6 rounded-card border border-border bg-card p-8 shadow-hairline" role="status" aria-live="polite">
        <h1 className="text-heading">{finishing && handle ? c.finishing(handle) : c.title}</h1>
        <ol className="space-y-3">
          {c.steps.map((label, i) => (
            <li key={label} className={cn('flex items-center gap-3 text-body', i > step && 'text-muted-foreground')}>
              <span className={cn('inline-flex size-6 items-center justify-center rounded-full border', i < step ? 'border-mint bg-mint text-white' : i === step ? 'border-primary text-primary' : 'border-border')} aria-hidden>
                {i < step ? <Check className="size-3.5" strokeWidth={3} /> : i === step ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> : null}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <form
      className="space-y-6 rounded-card border border-border bg-card p-8 shadow-hairline"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(name);
      }}
    >
      <div className="space-y-2">
        <h1 className="text-heading">{c.title}</h1>
        <p className="text-body text-muted-foreground">{c.body}</p>
      </div>
      {finishing && handle ? (
        <p role="status" className="rounded-lg bg-muted px-3 py-2 text-small text-foreground">
          {c.finishing(handle)}
        </p>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="name">{c.label}</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" autoFocus required aria-describedby="name-hint" aria-invalid={error ? true : undefined} />
          <p id="name-hint" className="text-small text-muted-foreground">
            {c.hint}
          </p>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-small text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="default" size="lg" className="w-full" disabled={!finishing && !name.trim()}>
        {finishing || error ? c.tryAgain : c.continue}
      </Button>
    </form>
  );
}

/** The passport assembles field by field and gets its stamp. It says "Issued", not "Verified": nothing has been checked yet. */
function Issued({ name, handle, zyndId, issuedAt, picture, experience }: { name: string; handle: string; zyndId: string; issuedAt: string; picture: string | null; experience: Experience }) {
  const c = copy.name;
  // Four rows (name, kind, username, issued), the network ID, then the stamp.
  const revealed = useReveal(6);
  const view = passportView({ kind: 'person', name, handle, issuedAt, state: 'claimed', id: zyndId, picture });
  return (
    <div className="space-y-6 text-center" role="status">
      <div className="space-y-1">
        <h1 className="text-heading">{c.claimedTitle}</h1>
        <p className="text-title font-medium">{c.claimedAs(name, handle)}</p>
      </div>
      <div className="text-left">
        <Passport view={view} revealed={revealed} stamped stampKind="issued" stampLabel={copy.passportCard.issued} />
      </div>
      <Button
        variant="default"
        size="lg"
        onClick={() => {
          // A full load: the app starts fresh, with the new account's data.
          window.location.replace(experience === 'developer' ? '/developer' : '/home');
        }}
      >
        {experience === 'developer' ? c.openDeveloper : c.open}
      </Button>
    </div>
  );
}
