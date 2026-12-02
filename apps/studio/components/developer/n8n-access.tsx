'use client';

// The developer's n8n account (docs/DEVELOPER_PORTAL_PLAN.md, P2.3): where it stands, the email and password to sign in
// with, and the button that opens n8n. The account is set up here the first time it is needed, and the page shows each
// state: setting up, failed (with a way to retry), ready, an account that was already theirs, or "not switched on".
// The password is fetched only when asked for, kept in this component's memory, and hidden again after 30 seconds.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CircleCheck, ExternalLink, Eye, EyeOff, Loader2, Lock, RefreshCw, Server } from '@/components/icons';
import { copyText, CopyButton, CodeBlock, LoadError } from '@/components/developer/dev-ui';
import { useSignIn } from '@/components/developer/n8n-signin';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Bone } from '@/components/ds/skeletons';
import { dev, failedMessage } from '@/lib/copy-dev';
import { devFetch, devKeys, DevApiError, plainError, useDevEnv, useN8nAccess } from '@/lib/developer-client';
import type { N8nAccessView, RevealedPassword } from '@/lib/developer-contracts';
import { SAMPLE_PASSWORD } from '@/lib/developer-sample';
import { useMutation, useQueryClient } from '@tanstack/react-query';

const REVEAL_SECONDS = 30;
const c = dev.n8n;

export function N8nAccess({ compact = false }: { compact?: boolean }) {
  const { preview } = useDevEnv();
  const client = useQueryClient();
  const { data: access, error, refetch, isPending } = useN8nAccess();
  const started = useRef(false);

  // Setting up is a write: a failed one comes back with where it stopped, and that is what the card shows.
  const setup = useMutation<N8nAccessView, DevApiError>({
    mutationFn: async () => {
      if (preview) throw new DevApiError('preview', 403);
      return devFetch<N8nAccessView>('POST', '/n8n', {});
    },
    onSuccess: (next) => client.setQueryData([...devKeys.n8n, preview], next),
    onError: (err) => {
      const body = err.body as { access?: N8nAccessView } | undefined;
      if (body?.access) client.setQueryData([...devKeys.n8n, preview], body.access);
      else toast.error(plainError(err));
    },
  });
  const setting = setup.isPending;
  const setUp = setup.mutate;

  // The first visit sets the account up by itself, once. A failed one waits for "Try again".
  useEffect(() => {
    if (!access || started.current || preview) return;
    if (access.state === 'none' || access.state === 'pending') {
      started.current = true;
      setUp();
    }
  }, [access, preview, setUp]);

  if (error && !access) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (isPending || !access) return <CardSkeleton />;

  return (
    <section aria-labelledby="n8n-card" className="rounded-card border border-border bg-card">
      <div className="flex items-center gap-2.5 px-5 pt-4 pb-3">
        <Server className="size-[18px] text-muted-foreground" aria-hidden />
        <h2 id="n8n-card" className="flex-1 text-title">
          {c.card}
        </h2>
        {access.state === 'ready' ? (
          <span className="inline-flex items-center gap-1.5 text-small text-mint-ink">
            <CircleCheck className="size-4" aria-hidden />
            {c.ready}
          </span>
        ) : null}
      </div>
      <div className="space-y-4 px-5 pb-5">
        {setting || access.state === 'none' || access.state === 'pending' ? (
          <Working />
        ) : access.state === 'off' ? (
          <Off url={access.url} />
        ) : access.state === 'failed' ? (
          <Failed access={access} onRetry={() => setUp()} />
        ) : access.state === 'linked_external' ? (
          <Linked access={access} />
        ) : (
          <Ready access={access} compact={compact} />
        )}
      </div>
    </section>
  );
}

function CardSkeleton() {
  return (
    <div className="space-y-3 rounded-card border border-border bg-card p-5" aria-busy="true" aria-label={dev.loading}>
      <Bone className="h-5 w-40" />
      <Bone className="h-11 w-full" />
      <Bone className="h-11 w-full" />
    </div>
  );
}

function Working() {
  return (
    <div role="status" className="flex items-start gap-3 py-2">
      <Loader2 className="mt-0.5 size-5 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden />
      <div>
        <p className="text-body font-medium">{c.settingUp}</p>
        <p className="text-small text-muted-foreground">{c.settingUpBody}</p>
      </div>
    </div>
  );
}

function Off({ url }: { url: string }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-body font-medium">{c.off.title}</p>
        <p className="text-small text-muted-foreground">{c.off.body}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <OpenButton url={url} />
        <Button asChild variant="outline" size="sm">
          <Link href="/developer/docs">{c.off.docs}</Link>
        </Button>
      </div>
    </div>
  );
}

function Failed({ access, onRetry }: { access: N8nAccessView; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-3">
      <p className="text-body font-medium">{failedMessage(access)}</p>
      <Button type="button" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden />
        {c.retry}
      </Button>
    </div>
  );
}

function Linked({ access }: { access: N8nAccessView }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-body font-medium">{c.linked.title}</p>
        <p className="text-small text-muted-foreground">{c.linked.body}</p>
      </div>
      <Field label={c.email} value={access.email} />
      <div className="flex flex-wrap gap-2">
        <OpenButton url={access.url} />
        <Button asChild variant="outline" size="sm">
          <Link href="/developer/docs">{c.linked.docs}</Link>
        </Button>
      </div>
    </div>
  );
}

/** Opens the sign-in details (account ready), or n8n itself in a new tab. */
function OpenButton({ url, ready = false }: { url: string; ready?: boolean }) {
  const signIn = useSignIn();
  if (ready) {
    return (
      <Button type="button" size="sm" onClick={signIn.show}>
        {c.open}
        <ExternalLink aria-hidden />
      </Button>
    );
  }
  return (
    <Button asChild size="sm">
      <a href={`${url}/signin`} target="_blank" rel="noreferrer">
        {c.open}
        <ExternalLink aria-hidden />
      </a>
    </Button>
  );
}

/** A labelled read-only value in the mono face, with its copy button. */
function Field({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-small text-muted-foreground">{label}</p>
      <div className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface-2 px-3">
        {value !== undefined ? (
          <>
            <code className="min-w-0 flex-1 truncate font-mono text-small">{value}</code>
            <CopyButton value={value} label={`${c.copy}: ${label}`} toastLabel={c.copied} />
          </>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function Ready({ access, compact }: { access: N8nAccessView; compact: boolean }) {
  const { preview } = useDevEnv();
  // The password is held with the moment it must disappear. The timer only moves the clock on; hiding is decided at render.
  const [revealed, setRevealed] = useState<{ value: string; until: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<'reveal' | 'copy' | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const left = revealed ? Math.ceil((revealed.until - now) / 1000) : 0;
  const password = revealed && left > 0 ? revealed.value : null;

  useEffect(() => {
    if (!revealed) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      // Gone from memory too, not just from the screen.
      if (n >= revealed.until) setRevealed(null);
    }, 1000);
    return () => clearInterval(t);
  }, [revealed]);

  function show(value: string) {
    const t = Date.now();
    setNow(t);
    setRevealed({ value, until: t + REVEAL_SECONDS * 1000 });
  }

  async function fetchPassword(): Promise<string | null> {
    if (preview) return SAMPLE_PASSWORD;
    try {
      return (await devFetch<RevealedPassword>('POST', '/n8n/password', {})).password;
    } catch (err) {
      toast.error(plainError(err));
      return null;
    }
  }

  async function reveal() {
    if (password !== null) return setRevealed(null);
    setBusy('reveal');
    const p = await fetchPassword();
    setBusy(null);
    if (p) show(p);
  }

  async function copyPassword() {
    setBusy('copy');
    const p = password ?? (await fetchPassword());
    setBusy(null);
    if (p) await copyText(p, c.copied);
  }

  return (
    <div className="space-y-4">
      <Field label={c.email} value={access.email} />
      <div className="space-y-1">
        <p className="text-small text-muted-foreground" id="n8n-password-label">
          {c.password}
        </p>
        <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-border bg-surface-2 px-3 py-1.5">
          <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <code className="min-w-0 flex-1 font-mono text-small break-all select-all" aria-labelledby="n8n-password-label" data-testid="n8n-password">
            {password ?? c.masked}
          </code>
          <Button type="button" variant="ghost" size="xs" onClick={() => void reveal()} disabled={busy === 'reveal'} aria-pressed={password !== null}>
            {busy === 'reveal' ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : password !== null ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            {password !== null ? c.hide : c.reveal}
          </Button>
          <Button type="button" variant="ghost" size="xs" onClick={() => void copyPassword()} disabled={busy === 'copy'} aria-label={`${c.copy}: ${c.password}`}>
            {c.copy}
          </Button>
        </div>
        {password !== null ? (
          <p className="text-caption text-muted-foreground" role="status">
            {c.hidesIn(Math.max(0, left))}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <OpenButton url={access.url} ready />
        <Button type="button" variant="outline" size="sm" onClick={() => setResetOpen(true)}>
          <RefreshCw aria-hidden />
          {c.reset}
        </Button>
      </div>
      {compact ? null : (
        <ul className="space-y-1.5 border-t border-dashed border-border pt-3 text-small text-muted-foreground">
          <li>{c.sameEmail}</li>
          <li>{access.hasCredential ? c.credential.ready : c.credential.missing}</li>
          <li>{c.onlyHere}</li>
        </ul>
      )}
      <ResetDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        onReset={async () => {
          if (preview) return SAMPLE_PASSWORD;
          return (await devFetch<RevealedPassword>('POST', '/n8n/reset', {})).password;
        }}
        onDone={show}
      />
    </div>
  );
}

function ResetDialog({ open, onOpenChange, onReset, onDone }: { open: boolean; onOpenChange: (open: boolean) => void; onReset: () => Promise<string>; onDone: (password: string) => void }) {
  const r = c.resetDialog;
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);

  function change(next: boolean) {
    if (busy) return;
    if (!next) setFresh(null);
    onOpenChange(next);
  }

  async function confirm() {
    setBusy(true);
    try {
      const p = await onReset();
      setFresh(p);
      onDone(p);
    } catch (err) {
      toast.error(plainError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{fresh ? r.done : r.title}</DialogTitle>
          <DialogDescription>{fresh ? r.doneBody : r.body}</DialogDescription>
        </DialogHeader>
        {fresh ? <CodeBlock code={fresh} label={c.copy} /> : null}
        <DialogFooter>
          {fresh ? (
            <Button type="button" onClick={() => change(false)}>
              {r.close}
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => change(false)} disabled={busy}>
                {r.cancel}
              </Button>
              <Button type="button" onClick={() => void confirm()} disabled={busy}>
                {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                {busy ? r.resetting : r.confirm}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
