'use client';

// An answer that judges something (C4): the verdict as a banner, the findings with the source each came from, and the reason
// when sources disagreed. A source gets a seal only when a verified receipt from it exists. Answers without the shape are drawn
// as markdown.
import { BadgeCheck, CircleAlert, ShieldAlert, ShieldCheck } from '@/components/icons';
import { Markdown } from '@/components/markdown';
import type { SourceReceipt } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { parseAnswer, sealFor, type Verdict } from '@/lib/answer';
import { hasMarkdown } from '@/lib/markdown';
import { cn } from '@/lib/utils';

const tone: Record<Verdict, { cls: string; icon: typeof ShieldCheck }> = {
  clear: { cls: 'bg-mint-soft text-mint-ink', icon: ShieldCheck },
  hold: { cls: 'bg-orange-soft text-orange-ink', icon: CircleAlert },
  stop: { cls: 'bg-pink-soft text-pink-ink', icon: ShieldAlert },
};

/** True when the answer needs more than the plain text view: the verdict shape, or any markup. */
export const isRichAnswer = (text: string): boolean => parseAnswer(text) !== null || hasMarkdown(text);

function SourceChip({ source, receipt, onOpen }: { source: string; receipt: SourceReceipt | null; onOpen?: (r: SourceReceipt) => void }) {
  const inner = (
    <>
      {receipt ? <BadgeCheck className="size-3.5 text-mint-ink" aria-hidden /> : null}
      <span className="truncate">{source}</span>
      <span className="sr-only">{receipt ? copy.answer.sealed : copy.answer.unsealed}</span>
    </>
  );
  const cls = 'inline-flex max-w-full items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-caption font-medium';
  return receipt && onOpen ? (
    <button type="button" onClick={() => onOpen(receipt)} title={copy.answer.sealed} aria-label={copy.answer.openReceipt(source)} className={cn(cls, 'outline-none hover:bg-track focus-visible:ring-2 focus-visible:ring-ring')} data-sealed="">
      {inner}
    </button>
  ) : (
    <span className={cls} title={receipt ? copy.answer.sealed : undefined} data-sealed={receipt ? '' : undefined}>
      {inner}
    </span>
  );
}

export function AnswerCard({ text, receipts, onOpenReceipt, className }: { text: string; receipts?: readonly SourceReceipt[] | undefined; onOpenReceipt?: (r: SourceReceipt) => void; className?: string }) {
  const parsed = parseAnswer(text);
  if (!parsed) return <Markdown text={text} className={cn('text-body', className)} />;
  const t = tone[parsed.verdict];
  const Icon = t.icon;
  return (
    <div className={cn('overflow-hidden rounded-card border border-border bg-card shadow-hairline', className)} data-verdict={parsed.verdict}>
      <div className={cn('flex items-start gap-3 px-4 py-3', t.cls)}>
        <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="min-w-0 text-body">
          <span className="font-semibold">{copy.answer.verdictLabel(copy.answer.verdict[parsed.verdict])}</span>
          {parsed.sentence ? <span className="text-foreground"> · {parsed.sentence}</span> : null}
        </p>
      </div>
      {parsed.findings.length ? (
        <ul className="flex flex-col divide-y divide-border" aria-label={copy.answer.findings}>
          {parsed.findings.map((f, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-body">
              <span className="min-w-0 flex-1">{f.text}</span>
              {f.source ? <SourceChip source={f.source} receipt={sealFor(f.source, receipts)} {...(onOpenReceipt ? { onOpen: onOpenReceipt } : {})} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {parsed.why ? (
        <div className="m-3 rounded-lg bg-muted px-4 py-3">
          <p className="text-small font-semibold">{copy.answer.why}</p>
          <p className="text-body">{parsed.why}</p>
        </div>
      ) : null}
      {parsed.rest ? <Markdown text={parsed.rest} className="border-t border-border px-4 py-3 text-body" /> : null}
    </div>
  );
}
