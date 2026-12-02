'use client';

// "Your n8n sign-in details": what Open n8n shows first when the account is ready. The email and the password are in plain
// view with a Copy button each, and Continue opens n8n in a new tab. The password is fetched when the dialog opens and
// forgotten when it closes (nothing is kept in the cache).
import { useQuery } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ExternalLink, Loader2 } from '@/components/icons';
import { CopyButton, LoadError } from '@/components/developer/dev-ui';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { dev } from '@/lib/copy-dev';
import { devFetch, DevApiError, useDevEnv, useN8nAccess } from '@/lib/developer-client';
import type { RevealedPassword } from '@/lib/developer-contracts';
import { SAMPLE_PASSWORD } from '@/lib/developer-sample';

const s = dev.n8n.signin;
const Ctx = createContext<{ show: () => void } | null>(null);

/** Opens the sign-in details (account ready), or n8n itself in a new tab (nothing to show). Safe outside the provider. */
export function useSignIn(): { show: () => void } {
  return useContext(Ctx) ?? { show: () => undefined };
}

export function SignInProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { n8nUrl, preview } = useDevEnv();
  const { data: access } = useN8nAccess();
  const ready = access?.state === 'ready';
  const url = `${access?.url || n8nUrl}/signin`;

  const show = useCallback(() => {
    if (ready) setOpen(true);
    else window.open(url, '_blank', 'noopener,noreferrer');
  }, [ready, url]);
  const value = useMemo(() => ({ show }), [show]);

  const pw = useQuery<string, DevApiError>({
    queryKey: ['dev', 'n8n', 'signin-password', preview],
    queryFn: async () => (preview ? SAMPLE_PASSWORD : (await devFetch<RevealedPassword>('POST', '/n8n/password', {})).password),
    enabled: open && ready,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });

  return (
    <Ctx.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{s.title}</DialogTitle>
            <DialogDescription>{s.body}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Detail label={dev.n8n.email} value={access?.email ?? ''} />
            {pw.isError ? (
              <LoadError error={pw.error} onRetry={() => void pw.refetch()} />
            ) : pw.data ? (
              <Detail label={dev.n8n.password} value={pw.data} />
            ) : (
              <div role="status" className="flex items-center gap-2 text-small text-muted-foreground">
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                {dev.loading}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {s.close}
            </Button>
            <Button asChild>
              <a href={url} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
                {s.continue}
                <ExternalLink aria-hidden />
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-small text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2.5">
        <code className="min-w-0 flex-1 font-mono text-body break-all select-all">{value}</code>
        <CopyButton value={value} label={`${dev.n8n.copy}: ${label}`} toastLabel={dev.n8n.copied} variant="outline" size="xs" />
      </div>
    </div>
  );
}
