'use client';

import { ClipboardCheck } from '@/components/icons';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { GroupedTable, RowMark, SectionCard, type TableColumn, type TableGroup } from '@/components/ds';
import { RowsSkeleton } from '@/components/ds/skeletons';
import { usePassports } from '@/components/passport-provider';
import { ReviewDrawer } from '@/components/review-drawer';
import { useResolveInbox } from '@/components/use-inbox';
import type { InboxItem } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { friendlyWhen, timeAgo } from '@/lib/format';
import { useInbox } from '@/lib/queries';

/** Needs you / Held / Done, newest first inside each. A held answer is never "Needs you": it is held. */
export function groupInbox(items: InboxItem[]): { needsYou: InboxItem[]; held: InboxItem[]; done: InboxItem[] } {
  return {
    needsYou: items.filter((i) => i.state === 'open' && i.kind === 'review'),
    held: items.filter((i) => i.state === 'open' && i.kind === 'held'),
    done: items.filter((i) => i.state !== 'open'),
  };
}

/**
 * "Needs your review": the inbox as three collapsible groups, with the drawer for one item. Approving and
 * dismissing are saved on the server; nothing is sent to anyone.
 */
export function ReviewCard({ limit, seeAll, id }: { limit?: number; seeAll?: boolean; id?: string }) {
  const inbox = useInbox();
  const items = inbox.data;
  const [open, setOpen] = useState<InboxItem | null>(null);
  const t = copy.home.review;

  const groups = groupInbox(items ?? []);
  const cut = (rows: InboxItem[]) => (limit ? rows.slice(0, limit) : rows);
  const table: TableGroup<InboxItem>[] = [
    { id: 'needs', label: t.groups.needsYou, tone: 'needs-you', rows: cut(groups.needsYou), defaultOpen: true },
    { id: 'held', label: t.groups.held, tone: 'held', rows: cut(groups.held), defaultOpen: groups.needsYou.length === 0 },
    { id: 'done', label: t.groups.done, tone: 'done', rows: cut(groups.done), defaultOpen: false },
  ];
  const columns: TableColumn<InboxItem>[] = [
    {
      key: 'item',
      header: t.columns.item,
      className: 'w-[46%]',
      render: (r) => (
        <>
          <RowMark tone={r.state !== 'open' ? 'grey' : r.kind === 'held' ? 'orange' : 'pink'} />
          <span className="truncate">{r.title}</span>
          {r.state === 'approved' ? <span className="shrink-0 text-small text-muted-foreground">{copy.review.approvedBy(r.approvedBy, r.resolvedAt ? timeAgo(r.resolvedAt) : '')}</span> : null}
        </>
      ),
    },
    { key: 'assistant', header: t.columns.assistant, className: 'w-[28%]', render: (r) => <span className="block truncate">{r.assistantName}</span> },
    { key: 'when', header: t.columns.when, className: 'w-[26%]', render: (r) => <span className="text-muted-foreground">{friendlyWhen(r.createdAt)}</span> },
  ];

  // Approving moves the item to Done in the browser's cache at once: the table, the sidebar count and the bell follow.
  const { ownerHandle } = usePassports();
  const { resolve: save, busy } = useResolveInbox(ownerHandle);
  async function resolve(item: InboxItem, to: 'approved' | 'dismissed') {
    const next = await save(item, to);
    if (!next) return;
    setOpen(next);
    if (to === 'approved') toast.success(copy.review.approved);
  }

  if (inbox.isError && items === undefined) throw inbox.error;
  const empty = items?.length === 0;
  return (
    <SectionCard icon={ClipboardCheck} title={t.title} id={id}>
      {items === undefined ? (
        <RowsSkeleton rows={limit ? Math.min(limit, 4) : 5} />
      ) : empty ? (
        <p className="py-2 text-small text-muted-foreground">{t.empty}</p>
      ) : (
        <GroupedTable
          groups={table}
          columns={columns}
          rowKey={(r) => r.id}
          rowLabel={(r) => t.rowLabel(r.title)}
          onRowClick={setOpen}
          countLabel={t.count}
          footer={
            seeAll ? (
              <Link href="/review" className="inline-block rounded-md px-1 py-1 text-small font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                {t.seeAll}
              </Link>
            ) : undefined
          }
        />
      )}
      <ReviewDrawer item={open} onClose={() => setOpen(null)} onResolve={(i, to) => void resolve(i, to)} busy={busy} />
    </SectionCard>
  );
}
