'use client';

import { Download, X } from '@/components/icons';
import { ApprovalStamp, HoldButton } from '@/components/ds';
import { ReceiptDetails } from '@/components/receipt-details';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { InboxItem } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { friendlyWhen, timeAgo } from '@/lib/format';

/** One inbox item: the draft, its source receipt and why it is here, with Approve and Dismiss (in the app only). */
export function ReviewDrawer({ item, onClose, onResolve, busy }: { item: InboxItem | null; onClose: () => void; onResolve: (item: InboxItem, to: 'approved' | 'dismissed') => void; busy: boolean }) {
  const c = copy.review;
  return (
    <Sheet open={item !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" aria-describedby="review-description">
        {item ? (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <Badge variant={item.state !== 'open' ? 'done' : item.kind === 'held' ? 'held' : 'needs-you'} shape="label">
                  {item.state === 'approved' ? copy.home.review.groups.done : item.state === 'dismissed' ? c.dismissed : item.kind === 'held' ? copy.home.review.groups.held : copy.home.review.groups.needsYou}
                </Badge>
                <span className="text-small text-muted-foreground">
                  {item.assistantName} · {friendlyWhen(item.createdAt)}
                </span>
              </div>
              <SheetTitle className="text-heading">{item.title}</SheetTitle>
              <SheetDescription id="review-description">{c.reasons[item.reason]}</SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-6 overflow-y-auto px-6 pb-6">
              <section aria-labelledby="draft-h">
                <h3 id="draft-h" className="mb-2 text-body font-semibold">
                  {c.draft}
                </h3>
                <p className="rounded-lg bg-muted px-4 py-3 text-body whitespace-pre-wrap">{item.draft}</p>
              </section>
              {item.receipts.length > 0 ? (
                <section aria-labelledby="source-h" className="space-y-3">
                  <h3 id="source-h" className="text-body font-semibold">
                    {c.source}
                  </h3>
                  {item.receipts.map((r, i) => (
                    <ReceiptDetails key={i} receipt={r} assistantName={item.assistantName} className="rounded-lg border border-border p-4" />
                  ))}
                </section>
              ) : null}
              {item.state === 'approved' ? (
                <div className="space-y-2">
                  <ApprovalStamp by={item.approvedBy} when={item.resolvedAt ? timeAgo(item.resolvedAt) : ''} signed={item.signed} />
                  <p className="text-small text-muted-foreground">{item.signed ? c.approvedSigned : c.approved}</p>
                  {item.signed ? (
                    <div className="space-y-1">
                      <Button asChild variant="outline" size="sm">
                        <a href={`/api/inbox/${encodeURIComponent(item.id)}/proof`} download>
                          <Download aria-hidden />
                          {c.proof.download}
                        </a>
                      </Button>
                      <p className="text-caption text-muted-foreground">{c.proof.note}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {item.kind === 'held' && item.state === 'open' ? <p className="text-small text-muted-foreground">{c.heldNote}</p> : null}
            </div>
            {item.state === 'open' ? (
              <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
                <Button variant="ghost" disabled={busy} onClick={() => onResolve(item, 'dismissed')}>
                  <X aria-hidden />
                  {c.dismiss}
                </Button>
                {/* A held answer is not offered for approval: it stays held until it has fresh data. */}
                {item.kind === 'review' ? (
                  <HoldButton disabled={busy} label={c.hold.label} onConfirm={() => onResolve(item, 'approved')} />
                ) : null}
              </div>
            ) : (
              <div className="flex justify-end border-t border-border px-6 py-4">
                <Button variant="outline" onClick={onClose}>
                  {c.close}
                </Button>
              </div>
            )}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
