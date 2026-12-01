'use client';

// The checks of a passport ticking in as the answer arrives (C2). The first line spins while the request is out.
import * as React from 'react';
import { Check, Loader2, ShieldAlert } from '@/components/icons';
import type { IdentityResult } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { passportChecks } from '@/lib/passport';
import { finalFrame, playSequence, type SequenceFrame } from '@/lib/verify-sequence';
import { cn } from '@/lib/utils';

const prefersReducedMotion = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Drives the sequence. `running` is true from the moment the request goes out until the last tick has landed: a passport
 * reads "Checking…" for all of it. A result that was already there when the component appeared shows its final state at once.
 */
export function useVerifySequence(result: IdentityResult | null | undefined, checking: boolean): { frame: SequenceFrame | null; running: boolean } {
  const [frame, setFrame] = React.useState<SequenceFrame | null>(() => (result ? finalFrame(result) : null));
  const wasChecking = React.useRef(checking);
  const stop = React.useRef<() => void>(() => undefined);

  React.useEffect(() => {
    const arrived = wasChecking.current && !checking;
    wasChecking.current = checking;
    if (checking) {
      stop.current();
      // Deferred a tick: state is set from a timer, never synchronously in the effect.
      const id = setTimeout(() => setFrame(null), 0);
      return () => clearTimeout(id);
    }
    if (!result) return;
    if (arrived) {
      stop.current();
      stop.current = playSequence(result, setFrame, { reduced: prefersReducedMotion() });
      return () => stop.current();
    }
    const id = setTimeout(() => setFrame((f) => f ?? finalFrame(result)), 0);
    return () => clearTimeout(id);
  }, [checking, result]);

  return { frame, running: checking || (frame !== null && !frame.done) };
}

/** The list of checks as far as the sequence has got. */
export function VerifySequence({ result, checking, frame, explanation, className }: { result: IdentityResult | null | undefined; checking: boolean; frame: SequenceFrame | null; explanation?: string | null; className?: string }) {
  const checks = passportChecks(result);
  const shown = frame ? checks.slice(0, frame.shown) : [];
  if (!checking && shown.length === 0 && !explanation) return null;
  return (
    <div className={cn('flex flex-col gap-1.5', className)} aria-live="polite">
      {checking ? (
        <p className="flex items-center gap-2 text-small font-medium">
          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          {copy.verify.asking}
        </p>
      ) : null}
      {!checking
        ? shown.map((c, i) => {
            const bad = frame?.failedAt === i;
            return (
              <p key={c.label} className={cn('flex items-center gap-2 text-small', bad && 'font-medium text-pink-ink')}>
                {bad ? <ShieldAlert className="size-3.5" aria-hidden /> : <Check className="size-3.5 text-mint-ink" aria-hidden />}
                {c.label}
              </p>
            );
          })
        : null}
      {!checking && frame?.done && explanation && (frame.failedAt !== null || !frame.stamped) ? <p className={cn('text-small', frame.failedAt !== null ? 'text-pink-ink' : 'text-muted-foreground')}>{explanation}</p> : null}
    </div>
  );
}
