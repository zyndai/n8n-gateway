'use client';

// Small shared pieces of the developer portal: copy buttons, code blocks, stat tiles, tables, errors.
import { useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, Check, Copy, RefreshCw } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { dev } from '@/lib/copy-dev';
import { DevApiError } from '@/lib/developer-client';
import { cn } from '@/lib/utils';

/** Writes `value` to the clipboard. Says so, or says it could not (some browsers refuse outside a secure page). */
export async function copyText(value: string, label: string = dev.n8n.copied): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(label);
    return true;
  } catch {
    toast.error(dev.copyFailed);
    return false;
  }
}

export function CopyButton({ value, label, toastLabel, variant = 'ghost', size = 'icon-xs', className }: { value: string; label: string; toastLabel?: string; variant?: 'ghost' | 'outline'; size?: 'icon-xs' | 'icon-sm' | 'xs' | 'sm'; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      aria-label={label}
      title={label}
      onClick={async () => {
        if (await copyText(value, toastLabel)) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? <Check aria-hidden /> : <Copy aria-hidden />}
    </Button>
  );
}

/** A value in the mono face with a copy button: ids, addresses, key prefixes. */
export function MonoValue({ value, label, short, className }: { value: string; label: string; short?: string; className?: string }) {
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1', className)}>
      <code className="min-w-0 truncate rounded bg-track px-1.5 py-0.5 font-mono text-caption" title={value}>
        {short ?? value}
      </code>
      <CopyButton value={value} label={label} />
    </span>
  );
}

/** A block of code or a command, with a copy button. */
export function CodeBlock({ code, label = dev.docs.copy, className }: { code: string; label?: string; className?: string }) {
  return (
    <div className={cn('relative rounded-lg border border-border bg-surface-2', className)}>
      <pre tabIndex={0} className="overflow-x-auto p-3 pr-12 font-mono text-caption leading-relaxed whitespace-pre outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <code>{code}</code>
      </pre>
      <CopyButton value={code} label={label} className="absolute top-1.5 right-1.5" />
    </div>
  );
}

export function DevHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 pb-5">
      <div className="min-w-0 space-y-1">
        <h1 className="text-heading">{title}</h1>
        {subtitle ? <p className="max-w-2xl text-body text-muted-foreground">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-card border border-border bg-card p-4">
      <dt className="text-small text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-heading tabular-nums">{value}</dd>
      {hint ? <dd className="mt-0.5 text-caption text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

/**
 * A responsive table in the card look: scrolls sideways on a narrow screen instead of squeezing. The scroll area can be
 * reached with the keyboard and is named, and a column with no visible label (the row actions) still has one for a reader.
 */
export function DataTable({ label, columns, children, className }: { label: string; columns: { label: string; className?: string; hidden?: boolean }[]; children: React.ReactNode; className?: string }) {
  return (
    <div role="region" aria-label={`${label} (table)`} tabIndex={0} className={cn('overflow-x-auto rounded-card border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}>
      <table className="w-full min-w-[640px] text-left text-small">
        <thead>
          <tr className="border-b border-border text-caption text-muted-foreground">
            {columns.map((c) => (
              <th key={c.label} scope="col" className={cn('px-4 py-2.5 font-medium whitespace-nowrap', c.className)}>
                {c.hidden ? <span className="sr-only">{c.label}</span> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export const Td = ({ className, ...props }: React.ComponentProps<'td'>) => <td className={cn('px-4 py-3 align-middle', className)} {...props} />;

/** How much of a cap is spent: a thin bar and the words. */
export function SpendBar({ spent, cap, words }: { spent: string | undefined; cap: string | null; words: string }) {
  const s = Number(spent ?? 0);
  const c = cap === null ? null : Number(cap);
  const share = c && c > 0 ? Math.min(100, (s / c) * 100) : 0;
  return (
    <div className="min-w-28 space-y-1">
      <span className="block text-small tabular-nums">{words}</span>
      {c !== null ? (
        <span className="block h-1 rounded-full bg-track" aria-hidden>
          <span className={cn('block h-full rounded-full', share >= 90 ? 'bg-gold' : 'bg-violet')} style={{ width: `${share}%` }} />
        </span>
      ) : null}
    </div>
  );
}

/** A read that failed: what happened in plain words, and a way to try again. */
export function LoadError({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const message = error instanceof DevApiError ? error.plain : dev.errors.load;
  return (
    <div role="alert" className={cn('flex flex-wrap items-center gap-3 rounded-card border border-destructive/30 bg-destructive/5 px-4 py-3 text-small text-destructive', className)}>
      <AlertCircle className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry ? (
        <Button type="button" size="xs" variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden />
          {dev.errors.retry}
        </Button>
      ) : null}
    </div>
  );
}

/** Dashes for a value that is not there (never "null" or "undefined"). */
export const orDash = (v: string | null | undefined): string => (v === null || v === undefined || v === '' ? '—' : v);

/** The first and last characters of a long id: `zns:agent:7c1f…3d4e`. */
export function shortId(id: string, head = 12, tail = 4): string {
  return id.length <= head + tail + 1 ? id : `${id.slice(0, head)}…${id.slice(-tail)}`;
}
