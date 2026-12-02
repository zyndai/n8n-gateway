'use client';

// Agents (docs/DEVELOPER_PORTAL_PLAN.md, P2.6): the person's listings on the network. Create a draft, edit it, put it on
// the network, pause it, delete it, and see how to bind it to a workflow in n8n with the Zynd Trigger.
import { useState } from 'react';
import { toast } from 'sonner';
import { Bot, Loader2, MoreVertical, Plus } from '@/components/icons';
import { CodeBlock, DataTable, DevHeader, LoadError, MonoValue, copyText, shortId, Td } from '@/components/developer/dev-ui';
import { EmptyState } from '@/components/ds';
import { RowsSkeleton } from '@/components/ds/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { dev } from '@/lib/copy-dev';
import { devKeys, plainError, useAgents, useDevAction, useDevEnv } from '@/lib/developer-client';
import type { DevAgentView } from '@/lib/developer-contracts';
import { formatDay, formatUsd } from '@/lib/format';

const a = dev.agents;
const fail = (err: unknown) => toast.error(plainError(err));
const USD = /^\d{1,6}(\.\d{1,6})?$/;

const statusVariant = (status: string): 'live' | 'draft' | 'paused' | 'held' | 'needs-you' => (status === 'ACTIVE' ? 'live' : status === 'DRAFT' ? 'draft' : status === 'INACTIVE' ? 'paused' : status === 'REGISTERING' ? 'held' : 'needs-you');

/** Where the Gateway serves an agent: its call address and its card. */
export const agentAddresses = (gatewayUrl: string, entityId: string) => ({ call: `${gatewayUrl}/a/${entityId}/a2a/v1`, card: `${gatewayUrl}/a/${entityId}/.well-known/agent-card.json` });

export function AgentsPanel() {
  const { gatewayUrl } = useDevEnv();
  const { data: agents, error, refetch, isPending } = useAgents();
  const [form, setForm] = useState<{ mode: 'create' } | { mode: 'edit'; agent: DevAgentView } | null>(null);
  const [binding, setBinding] = useState<DevAgentView | null>(null);
  const [deleting, setDeleting] = useState<DevAgentView | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const activate = useDevAction<{ id: string }, DevAgentView>('POST', (b) => `/agents/${encodeURIComponent(b.id)}/activate`, [devKeys.agents]);
  const pause = useDevAction<{ id: string }, DevAgentView>('POST', (b) => `/agents/${encodeURIComponent(b.id)}/deactivate`, [devKeys.agents]);

  function run(agent: DevAgentView, action: typeof activate, done: string) {
    setBusyId(agent.id);
    action.mutate({ id: agent.id }, { onSuccess: () => toast.success(done), onError: fail, onSettled: () => setBusyId(null) });
  }

  return (
    <>
      <DevHeader
        title={a.title}
        subtitle={a.subtitle}
        actions={
          <Button type="button" onClick={() => setForm({ mode: 'create' })}>
            <Plus aria-hidden />
            {a.create}
          </Button>
        }
      />
      {error && !agents ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <RowsSkeleton rows={4} />
      ) : (agents ?? []).length === 0 ? (
        <EmptyState icon={Bot} title={a.empty.title} body={a.empty.body}>
          <Button type="button" onClick={() => setForm({ mode: 'create' })}>
            <Plus aria-hidden />
            {a.create}
          </Button>
        </EmptyState>
      ) : (
        <DataTable label={a.title} columns={[{ label: a.columns.name }, { label: a.columns.status }, { label: a.columns.price }, { label: a.columns.network }, { label: a.columns.created }, { label: dev.actions, hidden: true }]}>
          {(agents ?? []).map((agent) => {
            const busy = busyId === agent.id;
            const live = agent.status === 'ACTIVE';
            return (
              <tr key={agent.id}>
                <Td>
                  <p className="font-medium">{agent.name}</p>
                  <p className="max-w-xs truncate text-caption text-muted-foreground" title={agent.summary}>
                    {agent.summary}
                  </p>
                </Td>
                <Td>
                  <Badge variant={statusVariant(agent.status)}>{a.status[agent.status] ?? agent.status}</Badge>
                </Td>
                <Td className="whitespace-nowrap tabular-nums">{agent.priceUsd === null ? <span className="text-muted-foreground">{a.defaultPrice}</span> : Number(agent.priceUsd) === 0 ? a.free : formatUsd(agent.priceUsd)}</Td>
                <Td>{agent.entityId ? <MonoValue value={agent.entityId} short={shortId(agent.entityId, 14, 4)} label={a.actions.copyNetworkId} /> : <span className="text-muted-foreground">{a.notOnNetwork}</span>}</Td>
                <Td className="whitespace-nowrap">{formatDay(agent.createdAt) || '—'}</Td>
                <Td className="text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1">
                    {live ? (
                      <Button type="button" variant="outline" size="xs" disabled={busy} onClick={() => run(agent, pause, a.toast.paused)}>
                        {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                        {a.actions.pause}
                      </Button>
                    ) : agent.status === 'REGISTERING' ? null : (
                      <Button type="button" size="xs" disabled={busy} onClick={() => run(agent, activate, a.toast.activated)}>
                        {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                        {a.actions.activate}
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${a.actions.menu}: ${agent.name}`}>
                          <MoreVertical aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-52">
                        <DropdownMenuItem onSelect={() => setBinding(agent)}>{a.bind.title}</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setForm({ mode: 'edit', agent })}>{a.actions.edit}</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => void copyText(agent.id, dev.n8n.copied)}>{a.actions.copyId}</DropdownMenuItem>
                        {agent.entityId ? (
                          <>
                            <DropdownMenuItem onSelect={() => void copyText(agentAddresses(gatewayUrl, agent.entityId as string).call, dev.n8n.copied)}>{a.actions.copyEndpoint}</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => void copyText(agentAddresses(gatewayUrl, agent.entityId as string).card, dev.n8n.copied)}>{a.actions.copyCard}</DropdownMenuItem>
                          </>
                        ) : null}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(agent)}>
                          {a.actions.delete}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </Td>
              </tr>
            );
          })}
        </DataTable>
      )}
      <AgentForm state={form} onClose={() => setForm(null)} />
      <BindDialog agent={binding} onClose={() => setBinding(null)} />
      <DeleteDialog agent={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function AgentForm({ state, onClose }: { state: { mode: 'create' } | { mode: 'edit'; agent: DevAgentView } | null; onClose: () => void }) {
  const d = a.dialog;
  const editing = state?.mode === 'edit' ? state.agent : null;
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [price, setPrice] = useState('');
  const [seeded, setSeeded] = useState<string | null>(null);
  const create = useDevAction<{ name: string; summary: string; priceUsd?: string }, DevAgentView>('POST', () => '/agents', [devKeys.agents]);
  const edit = useDevAction<{ id: string; name: string; summary: string; priceUsd: string | null }, DevAgentView>('PATCH', (b) => `/agents/${encodeURIComponent(b.id)}`, [devKeys.agents]);
  const pending = create.isPending || edit.isPending;

  // Fill the form from the agent being edited, once each time the dialog opens for it.
  const key = state ? (editing ? editing.id : 'new') : null;
  if (key !== seeded) {
    setSeeded(key);
    setName(editing?.name ?? '');
    setSummary(editing?.summary ?? '');
    setPrice(editing?.priceUsd ?? '');
  }

  const priceOk = price.trim() === '' || USD.test(price.trim());
  const valid = name.trim().length > 0 && summary.trim().length > 0 && priceOk;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || pending) return;
    const priceUsd = price.trim();
    if (editing) {
      edit.mutate({ id: editing.id, name: name.trim(), summary: summary.trim(), priceUsd: priceUsd === '' ? null : priceUsd }, { onSuccess: () => (toast.success(a.toast.saved), onClose()), onError: fail });
    } else {
      create.mutate({ name: name.trim(), summary: summary.trim(), ...(priceUsd ? { priceUsd } : {}) }, { onSuccess: () => (toast.success(a.toast.created), onClose()), onError: fail });
    }
  }

  return (
    <Dialog open={state !== null} onOpenChange={(o) => (!o && !pending ? onClose() : undefined)}>
      <DialogContent>
        <form className="space-y-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{editing ? d.editTitle : d.createTitle}</DialogTitle>
            <DialogDescription className="sr-only">{a.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="agent-name">{d.name}</Label>
            <Input id="agent-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="agent-summary">{d.summary}</Label>
            <Textarea id="agent-summary" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={280} rows={3} aria-describedby="agent-summary-help" />
            <p id="agent-summary-help" className="text-caption text-muted-foreground">
              {d.summaryHelp}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="agent-price">{d.price}</Label>
            <Input id="agent-price" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0.05" autoComplete="off" aria-invalid={!priceOk} aria-describedby="agent-price-help" />
            <p id="agent-price-help" className="text-caption text-muted-foreground">
              {d.priceHelp}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              {d.cancel}
            </Button>
            <Button type="submit" disabled={!valid || pending}>
              {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
              {editing ? (pending ? d.saving : d.save) : pending ? d.creating : d.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BindDialog({ agent, onClose }: { agent: DevAgentView | null; onClose: () => void }) {
  const b = a.bind;
  return (
    <Dialog open={agent !== null} onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{b.title}</DialogTitle>
          <DialogDescription className="sr-only">{agent?.name}</DialogDescription>
        </DialogHeader>
        {agent ? (
          <ol className="list-decimal space-y-3 pl-5 text-small">
            <li>{b.step1}</li>
            <li className="space-y-2">
              <span>{b.step2}</span>
              <CodeBlock code={agent.name} label={dev.docs.copy} />
            </li>
            <li>{b.step3}</li>
            <li>{b.step4}</li>
          </ol>
        ) : null}
        <DialogFooter>
          <Button type="button" onClick={onClose}>
            {b.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ agent, onClose }: { agent: DevAgentView | null; onClose: () => void }) {
  const d = a.delete;
  const remove = useDevAction<{ id: string }, unknown>('DELETE', (b) => `/agents/${encodeURIComponent(b.id)}`, [devKeys.agents]);
  return (
    <Dialog open={agent !== null} onOpenChange={(o) => (!o && !remove.isPending ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{d.title}</DialogTitle>
          <DialogDescription>{d.body}</DialogDescription>
        </DialogHeader>
        {agent ? <p className="text-small font-medium">{agent.name}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={remove.isPending}>
            {d.cancel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={remove.isPending || !agent}
            onClick={() => agent && remove.mutate({ id: agent.id }, { onSuccess: () => (toast.success(a.toast.deleted), onClose()), onError: fail })}
          >
            {remove.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            {remove.isPending ? d.deleting : d.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
