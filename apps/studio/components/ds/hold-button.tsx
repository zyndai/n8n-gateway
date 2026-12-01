'use client';

// Hold to confirm (C5): press and hold for one second while a bar fills. Letting go early cancels. Holding Space or Enter
// works the same way, so it can be used without a pointer.
import * as React from 'react';
import { Check } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import { HOLD_MS, holdProgress } from '@/lib/hold';
import { cn } from '@/lib/utils';

export function HoldButton({ onConfirm, disabled, label = copy.review.hold.label, durationMs = HOLD_MS, className }: { onConfirm: () => void; disabled?: boolean; label?: string; durationMs?: number; className?: string }) {
  const [progress, setProgress] = React.useState(0);
  const timer = React.useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const started = React.useRef(0);
  const confirm = React.useRef(onConfirm);
  React.useEffect(() => {
    confirm.current = onConfirm;
  });

  const stop = React.useCallback(() => {
    clearInterval(timer.current);
    timer.current = undefined;
    setProgress(0);
  }, []);
  const begin = React.useCallback(() => {
    if (disabled || timer.current !== undefined) return;
    started.current = Date.now();
    timer.current = setInterval(() => {
      const p = holdProgress(Date.now() - started.current, durationMs);
      setProgress(p);
      if (p >= 1) {
        clearInterval(timer.current);
        timer.current = undefined;
        setProgress(0);
        confirm.current();
      }
    }, 16);
  }, [disabled, durationMs]);
  React.useEffect(() => () => clearInterval(timer.current), []);

  const holding = progress > 0;
  return (
    <Button
      type="button"
      variant="default"
      disabled={disabled}
      aria-describedby="hold-hint"
      className={cn('relative overflow-hidden select-none', className)}
      onPointerDown={(e) => {
        if (e.button === 0) begin();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          begin();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* The bar is the progress, drawn behind the label. */}
      <span aria-hidden className="absolute inset-y-0 left-0 bg-primary-foreground/25" style={{ width: `${progress * 100}%` }} />
      <span className="relative inline-flex items-center gap-2">
        <Check aria-hidden />
        {holding ? copy.review.hold.holding : label}
      </span>
      <span id="hold-hint" className="sr-only">
        {copy.review.hold.keyboard}. {copy.review.hold.hint}
      </span>
    </Button>
  );
}

/** "Approved by @priya · 2 min ago". When it was signed with their Zynd key (C21), it says so and which key. */
export function ApprovalStamp({ by, when, signed, className }: { by: string | null; when: string; signed?: { keyFingerprint: string } | null; className?: string }) {
  return (
    <div role="status" className={cn('flex flex-col gap-0.5', className)}>
      <p className="inline-flex items-center gap-2 text-small font-medium text-mint-ink">
        <Check className="size-4" aria-hidden />
        {copy.review.approvedBy(by, when)}
      </p>
      {signed ? <p className="pl-6 font-mono text-caption text-muted-foreground">{copy.review.signedWith(signed.keyFingerprint)}</p> : null}
    </div>
  );
}
