'use client';

// Calls (docs/DEVELOPER_PORTAL_PLAN.md, P2.7): every call in and out, newest first, with a drawer of details. Only metadata
// is ever shown: who, when, how it ended and what it cost, never what was said.
import { useState } from 'react';
import { AgentFilter } from '@/components/developer/agent-filter';
import { DataTable, DevHeader, LoadError, MonoValue, orDash, shortId, Td } from '@/components/developer/dev-ui';
import { EmptyState } from '@/components/ds';
import { RowsSkeleton } from '@/components/ds/skeletons';
import { Calls } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { SegmentedControl } from '@/components/ui/segmented';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { dev } from '@/lib/copy-dev';
import { useAgents, useCalls } from '@/lib/developer-client';
import type { DevCallView } from '@/lib/developer-contracts';
import { formatUsd, timeAgo } from '@/lib/format';

const c = dev.calls;
type Direction = '' | 'INBOUND' | 'OUTBOUND';

const statusVariant = (s: string): 'live' | 'needs-you' | 'held' | 'done' => (s === 'COMPLETED' ? 'live' : s === 'FAILED' ? 'needs-you' : s === 'CANCELED' || s === 'CANCELLED' ? 'done' : 'held');
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';

export function CallsPanel() {
  const [direction, setDirection] = useState<Direction>('');
  const [listingId, setListingId] = useState('');
  const { data: calls, error, refetch, isPending } = useCalls(direction, listingId);
  const { data: agents } = useAgents();
  const [open, setOpen] = useState<DevCallView | null>(null);
  const agentName = (id: string | null) => (id ? (agents?.find((a) => a.id === id)?.name ?? c.unknownAgent) : null);
  const filtered = direction !== '' || listingId !== '';

  return (
    <>
      <DevHeader
        title={c.title}
        subtitle={c.subtitle}
        actions={
          <>
            <AgentFilter value={listingId} onChange={setListingId} label={c.agent} allLabel={c.allAgents} />
            <SegmentedControl
              label={c.direction}
              value={direction}
              onChange={setDirection}
              options={[
                { value: '', label: c.all },
                { value: 'INBOUND', label: c.inbound },
                { value: 'OUTBOUND', label: c.outbound },
              ]}
            />
          </>
        }
      />
      {error && !calls ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <RowsSkeleton rows={6} />
      ) : (calls ?? []).length === 0 ? (
        <EmptyState icon={Calls} title={filtered ? c.emptyFiltered.title : c.empty.title} body={filtered ? c.emptyFiltered.body : c.empty.body} />
      ) : (
        <>
          <DataTable label={c.title} columns={[{ label: c.columns.when }, { label: c.columns.direction }, { label: c.columns.agent }, { label: c.columns.other }, { label: c.columns.status }, { label: c.columns.amount, className: 'text-right' }]}>
            {(calls ?? []).map((call) => (
              <tr key={call.id} className="cursor-pointer hover:bg-track/60 focus-within:bg-track/60" onClick={() => setOpen(call)}>
                <Td className="whitespace-nowrap">
                  <button type="button" className="text-left underline-offset-2 outline-none hover:underline focus-visible:underline" onClick={(e) => (e.stopPropagation(), setOpen(call))}>
                    {timeAgo(call.createdAt)}
                  </button>
                </Td>
                <Td>
                  <Badge variant={call.direction === 'INBOUND' ? 'secondary' : 'outline'}>{call.direction === 'INBOUND' ? c.inbound : c.outbound}</Badge>
                </Td>
                <Td>{agentName(call.listingId) ?? <span className="text-muted-foreground">—</span>}</Td>
                <Td>{call.callerId ? <span className="font-mono text-caption" title={call.callerId}>{shortId(call.callerId, 14, 4)}</span> : <span className="text-muted-foreground">—</span>}</Td>
                <Td>
                  <Badge variant={statusVariant(call.status)}>{c.status[call.status] ?? call.status}</Badge>
                </Td>
                <Td className="text-right tabular-nums">{call.paymentUsd ? formatUsd(call.paymentUsd) : '—'}</Td>
              </tr>
            ))}
          </DataTable>
          <p className="mt-2 text-caption text-muted-foreground">{c.showing((calls ?? []).length)}</p>
        </>
      )}
      <Sheet open={open !== null} onOpenChange={(o) => (o ? undefined : setOpen(null))}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{c.detail.title}</SheetTitle>
            <SheetDescription>{open ? (open.direction === 'INBOUND' ? c.inboundLong : c.outboundLong) : ''}</SheetDescription>
          </SheetHeader>
          {open ? (
            <dl className="space-y-4 px-4 pb-6 text-small">
              <Row label={c.detail.id}>
                <MonoValue value={open.id} label={`${dev.n8n.copy}: ${c.detail.id}`} />
              </Row>
              <Row label={c.columns.agent}>{agentName(open.listingId) ?? '—'}</Row>
              <Row label={c.columns.other}>{open.callerId ? <MonoValue value={open.callerId} short={shortId(open.callerId, 18, 6)} label={`${dev.n8n.copy}: ${c.columns.other}`} /> : '—'}</Row>
              <Row label={c.columns.status}>
                <Badge variant={statusVariant(open.status)}>{c.status[open.status] ?? open.status}</Badge>
              </Row>
              <Row label={c.detail.paid}>{open.paymentUsd ? formatUsd(open.paymentUsd) : c.detail.none}</Row>
              <Row label={c.detail.started}>{when(open.createdAt)}</Row>
              <Row label={c.detail.updated}>{when(open.updatedAt)}</Row>
              {open.error ? <Row label={c.detail.error}>{orDash(open.error)}</Row> : null}
            </dl>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
