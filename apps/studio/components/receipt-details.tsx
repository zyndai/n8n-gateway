'use client';

// A source receipt in the words of a person (PRD R4, DESIGN §8): who signed it, when, what it cost and whose balance
// paid. Only the allow-listed fields ever reach the browser, so there is nothing technical to show here.
import { BadgeCheck, CircleAlert, ClockAlert } from '@/components/icons';
import type { SourceReceipt } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { formatUsd, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const tone: Record<SourceReceipt['freshness'], { icon: typeof BadgeCheck; cls: string; label: string }> = {
  current: { icon: BadgeCheck, cls: 'text-mint-ink', label: copy.chat.receipt.fresh },
  stale: { icon: ClockAlert, cls: 'text-orange-ink', label: copy.chat.receipt.stale },
  unverified: { icon: CircleAlert, cls: 'text-pink-ink', label: copy.chat.receipt.unverified },
};

/** The sentence under a receipt's title: "Signed 14:02 · $0.05 from Flight Watch's balance". */
export function receiptSubtitle(r: SourceReceipt, assistantName: string, now: number = Date.now()): string {
  const c = copy.chat.receipt;
  const parts: string[] = [];
  if (r.signedAt) parts.push(c.signed(timeAgo(r.signedAt, now)));
  if (r.amountUsd === null) parts.push(c.free);
  else parts.push(r.paidBy === 'assistant' ? c.paidBy.assistant(assistantName, formatUsd(r.amountUsd)) : r.paidBy === 'you' ? c.paidBy.you(formatUsd(r.amountUsd)) : c.paidBy.unknown(formatUsd(r.amountUsd)));
  return parts.join(' · ');
}

export function ReceiptDetails({ receipt: r, assistantName, className }: { receipt: SourceReceipt; assistantName: string; className?: string }) {
  const c = copy.chat.receipt;
  const t = tone[r.freshness];
  const Icon = t.icon;
  const rows: [string, string][] = [
    [c.sourceLabel, `${r.source} · ${r.provider}`],
    ...(r.via ? ([[c.viaLabel, c.via(r.via)]] as [string, string][]) : []),
    ...(r.signedAt ? ([[c.signedAtLabel, timeAgo(r.signedAt)]] as [string, string][]) : []),
    ...(r.dataUpdatedAt ? ([[c.dataLabel, c.dataUpdated(timeAgo(r.dataUpdatedAt))]] as [string, string][]) : []),
    ...(r.checkedAt ? ([[c.checkedAtLabel, timeAgo(r.checkedAt)]] as [string, string][]) : []),
    [c.costLabel, r.amountUsd === null ? c.free : formatUsd(r.amountUsd)],
    [c.paidByLabel, r.amountUsd === null ? '—' : r.paidBy === 'assistant' ? c.paidFrom.assistant(assistantName) : r.paidBy === 'you' ? c.paidFrom.you : '—'],
  ];
  return (
    <div className={cn('space-y-3', className)}>
      <p className={cn('flex items-center gap-2 text-body font-medium', t.cls)}>
        <Icon className="size-4" aria-hidden />
        {t.label}
      </p>
      <p className="text-small text-muted-foreground">{r.freshness === 'unverified' ? c.unverifiedLine : r.freshness === 'stale' ? c.staleLine : c.verifiedLine}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-small tabular-nums">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A plain-text receipt for "Download": the same facts, nothing else. */
export function receiptText(r: SourceReceipt, assistantName: string): string {
  const c = copy.chat.receipt;
  const lines = [
    `${r.source} · ${r.provider}`,
    `${c.statusLabel}: ${tone[r.freshness].label}`,
    ...(r.signedAt ? [`${c.signedAtLabel}: ${r.signedAt}`] : []),
    ...(r.dataUpdatedAt ? [`${c.dataLabel}: ${r.dataUpdatedAt}`] : []),
    ...(r.checkedAt ? [`${c.checkedAtLabel}: ${r.checkedAt}`] : []),
    `${c.costLabel}: ${r.amountUsd === null ? c.free : formatUsd(r.amountUsd)}`,
    ...(r.amountUsd !== null ? [`${c.paidByLabel}: ${r.paidBy === 'assistant' ? c.paidFrom.assistant(assistantName) : r.paidBy === 'you' ? c.paidFrom.you : c.paidFrom.unknown}`] : []),
  ];
  return `${lines.join('\n')}\n`;
}
