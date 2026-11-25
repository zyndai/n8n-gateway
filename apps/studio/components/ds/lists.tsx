'use client';

// Lists and tiles for Home (DESIGN_SYSTEM §4.2): the grouped review table, activity rows, assistant tiles, next steps.
import Link from 'next/link';
import * as React from 'react';
import { Check, ChevronRight, IdCard, Plus } from 'lucide-react';
import { Badge, badgeVariants } from '@/components/ui/badge';
import type { VariantProps } from 'class-variance-authority';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';
import { Star4 } from './icons/star4';
import type { MarkerTone } from './shell';

// ------------------------------------------------------------------------------------------------ GroupedTable

type Tone = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

export interface TableColumn<Row> {
  key: string;
  header: string;
  render: (row: Row) => React.ReactNode;
  className?: string;
}

export interface TableGroup<Row> {
  id: string;
  label: string;
  tone: Tone;
  rows: Row[];
  defaultOpen?: boolean;
}

/**
 * Collapsible status groups with a small table each (the "Needs your review" card). Each group header is a button
 * with aria-expanded; the first cell of a row holds the row's link or button, stretched over the whole row.
 */
export function GroupedTable<Row>({
  groups,
  columns,
  rowKey,
  rowLabel,
  onRowClick,
  rowHref,
  countLabel = (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
  footer,
}: {
  groups: TableGroup<Row>[];
  columns: TableColumn<Row>[];
  rowKey: (row: Row) => string;
  /** Accessible name of the row's action, e.g. "Review BA 117 on 7 Jul". */
  rowLabel: (row: Row) => string;
  onRowClick?: (row: Row) => void;
  rowHref?: (row: Row) => string;
  countLabel?: (n: number) => string;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {groups.map((g) => (
        <Group key={g.id} group={g} columns={columns} rowKey={rowKey} rowLabel={rowLabel} onRowClick={onRowClick} rowHref={rowHref} countLabel={countLabel} />
      ))}
      {footer ? <div className="pt-1">{footer}</div> : null}
    </div>
  );
}

function Group<Row>({
  group,
  columns,
  rowKey,
  rowLabel,
  onRowClick,
  rowHref,
  countLabel,
}: {
  group: TableGroup<Row>;
  columns: TableColumn<Row>[];
  rowKey: (row: Row) => string;
  rowLabel: (row: Row) => string;
  onRowClick?: (row: Row) => void;
  rowHref?: (row: Row) => string;
  countLabel: (n: number) => string;
}) {
  const [open, setOpen] = React.useState(group.defaultOpen ?? group.rows.length > 0);
  const panelId = React.useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-full items-center gap-2 rounded-md px-1 text-left outline-none hover:bg-lavender-softer focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronRight className={cn('size-4 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none', open && 'rotate-90')} aria-hidden />
        <Badge variant={group.tone} shape="label">
          {group.label}
        </Badge>
        <span className="text-small text-muted-foreground">• {countLabel(group.rows.length)}</span>
      </button>
      {open && group.rows.length > 0 ? (
        <div id={panelId} className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse text-small">
            <thead>
              <tr className="text-left text-muted-foreground">
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={cn('px-2 py-2 font-medium', c.className)}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.rows.map((row) => (
                <tr key={rowKey(row)} className="relative border-t border-border transition-colors hover:bg-lavender-softer">
                  {columns.map((c, i) => (
                    <td key={c.key} className={cn('px-2 py-3 align-middle', c.className)}>
                      {i === 0 ? <RowAction row={row} label={rowLabel(row)} onRowClick={onRowClick} rowHref={rowHref}>{c.render(row)}</RowAction> : c.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {open && group.rows.length === 0 ? <p id={panelId} className="px-7 py-2 text-small text-muted-foreground">{copy.ds.emptyGroup}</p> : null}
    </div>
  );
}

function RowAction<Row>({ row, label, onRowClick, rowHref, children }: { row: Row; label: string; onRowClick?: (row: Row) => void; rowHref?: (row: Row) => string; children: React.ReactNode }) {
  const cls = 'flex items-center gap-2 font-medium text-foreground outline-none after:absolute after:inset-0 focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring';
  if (rowHref)
    return (
      <Link href={rowHref(row)} aria-label={label} className={cls}>
        {children}
      </Link>
    );
  if (onRowClick)
    return (
      <button type="button" aria-label={label} onClick={() => onRowClick(row)} className={cn(cls, 'text-left')}>
        {children}
      </button>
    );
  return <span className="flex items-center gap-2 font-medium">{children}</span>;
}

/** The small mint square in front of a row's name. */
export function RowMark({ tone = 'mint' }: { tone?: 'mint' | 'orange' | 'grey' | 'pink' }) {
  const bg = { mint: 'bg-mint', orange: 'bg-orange-ink/70', grey: 'bg-grey-ink/40', pink: 'bg-pink-ink/70' }[tone];
  return <span aria-hidden className={cn('size-2.5 shrink-0 rounded-[3px]', bg)} />;
}

// ------------------------------------------------------------------------------------------------ ListRow

const metaTone = { ok: 'text-mint-ink', held: 'text-orange-ink', failed: 'text-pink-ink', neutral: 'text-foreground' } as const;

/** A row with a title, a muted subtitle and a bold meta on the right (Recent activity). */
export function ListRow({
  title,
  subtitle,
  meta,
  tone = 'neutral',
  href,
  onClick,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
  tone?: keyof typeof metaTone;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-medium">{title}</span>
        {subtitle ? <span className="mt-0.5 block truncate text-small text-muted-foreground">{subtitle}</span> : null}
      </span>
      {meta ? <span className={cn('shrink-0 text-sm font-semibold tabular-nums', metaTone[tone])}>{meta}</span> : null}
    </>
  );
  const cls = 'flex items-center gap-4 py-3.5';
  if (href)
    return (
      <Link href={href} className={cn(cls, '-mx-2 rounded-md px-2 outline-none hover:bg-lavender-softer focus-visible:ring-2 focus-visible:ring-ring')}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cn(cls, '-mx-2 w-[calc(100%+1rem)] rounded-md px-2 text-left outline-none hover:bg-lavender-softer focus-visible:ring-2 focus-visible:ring-ring')}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}

/** A list of ListRows with hairlines between them. */
export function RowList({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-border [&>li]:list-none">{React.Children.map(children, (c) => (c ? <li>{c}</li> : null))}</ul>;
}

// ------------------------------------------------------------------------------------------------ Tiles

const tileTone: Record<MarkerTone, string> = {
  purple: 'bg-lavender-soft text-primary',
  indigo: 'bg-indigo-soft text-indigo',
  teal: 'bg-teal-soft text-teal',
};

/** An assistant on Home: pastel star tile, name, status line; the tile opens it, a small button opens its passport. */
export function AssistantTile({
  name,
  subtitle,
  tone,
  href,
  onPassport,
  passportLabel,
  muted,
}: {
  name: string;
  subtitle: string;
  tone: MarkerTone;
  href: string;
  onPassport?: () => void;
  passportLabel?: string;
  muted?: boolean;
}) {
  return (
    <div className="group relative flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-lavender-softer">
      <span className={cn('inline-flex size-12 shrink-0 items-center justify-center rounded-[14px]', tileTone[tone], muted && 'opacity-50')} aria-hidden>
        <Star4 className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <Link href={href} className="block truncate text-[0.9375rem] font-semibold outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring">
          {name}
        </Link>
        <span className="mt-0.5 line-clamp-2 text-small text-muted-foreground">{subtitle}</span>
      </span>
      {onPassport ? (
        <button
          type="button"
          onClick={onPassport}
          aria-label={passportLabel ?? copy.ds.passport.evidence}
          title={passportLabel}
          className="relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <IdCard className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

/** The dashed "Create an assistant" tile. */
export function CreateTile({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-lg p-2 outline-none transition-colors hover:bg-lavender-softer focus-visible:ring-2 focus-visible:ring-ring">
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-[#cfcfe0] text-muted-foreground transition-colors group-hover:border-primary group-hover:text-primary" aria-hidden>
        <Plus className="size-5" />
      </span>
      <span className="text-[0.9375rem] font-semibold">{label}</span>
    </Link>
  );
}

// ------------------------------------------------------------------------------------------------ ChecklistCard

export interface ChecklistItem {
  label: string;
  done: boolean;
  href?: string;
  onClick?: () => void;
}

/** Next steps, ticked from real state. When everything is done it says so in one line. */
export function Checklist({ items }: { items: ChecklistItem[] }) {
  if (items.every((i) => i.done)) return <p className="flex items-center gap-2 text-sm text-mint-ink"><Check className="size-4" aria-hidden />{copy.ds.allSet}</p>;
  return (
    <ol className="divide-y divide-border">
      {items.map((i) => {
        const mark = (
          <span
            aria-hidden
            className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-full border', i.done ? 'border-mint bg-mint text-white' : 'border-[#cfcfe0] text-transparent')}
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        );
        const text = <span className={cn('flex-1 text-sm', i.done && 'text-muted-foreground line-through decoration-muted-foreground/40')}>{i.label}</span>;
        const cls = 'flex items-center gap-3 py-3';
        return (
          <li key={i.label}>
            {i.done ? <span className="sr-only">{copy.ds.done}: </span> : null}
            {!i.done && i.href ? (
              <Link href={i.href} className={cn(cls, 'rounded-md outline-none hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring')}>
                {mark}
                {text}
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            ) : !i.done && i.onClick ? (
              <button type="button" onClick={i.onClick} className={cn(cls, 'w-full rounded-md text-left outline-none hover:text-primary-strong focus-visible:ring-2 focus-visible:ring-ring')}>
                {mark}
                {text}
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            ) : (
              <div className={cls}>
                {mark}
                {text}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
