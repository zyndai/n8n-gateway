'use client';

// A passport with its verify button and the ticking checks (C1 + C2). The provider's dialog and the assistant page both
// use it, so they behave the same.
import { Loader2, ShieldCheck } from '@/components/icons';
import { Passport, VerifySequence, useVerifySequence } from '@/components/ds';
import { Button } from '@/components/ui/button';
import type { IdentityResult, PassportState } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { passportView, type PassportView } from '@/lib/passport';

type Base = Omit<Parameters<typeof passportView>[0], 'state' | 'result' | 'explanation'>;

export function PassportPanel({
  base,
  state,
  result,
  explanation,
  onVerify,
  trust,
  canVerify = true,
  whose,
  className,
}: {
  base: Base;
  /** The state before the sequence: draft, ready, verified, failed, checking… */
  state: PassportState;
  result: IdentityResult | null | undefined;
  explanation: string;
  onVerify: () => void;
  trust?: React.ReactNode;
  /** Whether this passport can be checked from here (a staged example cannot). */
  canVerify?: boolean;
  whose?: 'mine' | 'other';
  className?: string;
}) {
  const checking = state === 'checking';
  const { frame, running } = useVerifySequence(result, checking);
  const shown: PassportState = running ? 'checking' : state;
  const view: PassportView = passportView({ ...base, state: shown, result, explanation, ...(whose ? { whose } : {}) });
  // The checks tick in under the card while a check runs; afterwards they live on the back and the summary line shows here.
  const showChecks = !view.draft && running;
  const retry = state === 'failed' || state === 'unavailable';
  return (
    <Passport
      className={className}
      view={view}
      trust={trust}
      stamped={!running && frame?.stamped === true}
      checks={showChecks ? <VerifySequence result={result} checking={checking} frame={frame} explanation={explanation} /> : undefined}
      actions={
        view.draft || !canVerify ? null : (
          <Button variant={state === 'verified' ? 'outline' : 'default'} size="sm" onClick={onVerify} disabled={running}>
            {running ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ShieldCheck aria-hidden />}
            {running ? copy.ds.passport.checking : retry ? copy.passports.ownerCard.retry : result?.checkedAt ? copy.ds.passport.verifyAgain : copy.ds.passport.verify}
          </Button>
        )
      }
    />
  );
}
