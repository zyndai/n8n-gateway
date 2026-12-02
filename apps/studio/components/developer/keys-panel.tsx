'use client';

// API keys (docs/DEVELOPER_PORTAL_PLAN.md, P2.4): the list, and create, rotate and revoke. A new key's plaintext is shown
// once, in a dialog, and is never kept: it is not in the list, not in the cache and not in the page after the dialog closes.
import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus } from '@/components/icons';
import { CodeBlock, DataTable, DevHeader, LoadError, MonoValue, SpendBar, Td } from '@/components/developer/dev-ui';
import { RowsSkeleton } from '@/components/ds/skeletons';
import { EmptyState } from '@/components/ds';
import { KeyRound } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dev } from '@/lib/copy-dev';
import { devKeys, plainError, useDevAction, useKeys } from '@/lib/developer-client';
import type { DevKeyView } from '@/lib/developer-contracts';
import { formatDay, formatUsd, timeAgo } from '@/lib/format';
import type { CreatedApiKey } from '@/lib/gateway/client';
import { cn } from '@/lib/utils';

const k = dev.keys;
const PERMISSIONS = ['search', 'call', 'complete'] as const;
const GRACE = [0, 1, 24, 72] as const;

type KeyState = 'active' | 'expiring' | 'revoked' | 'expired';
export function keyState(key: Pick<DevKeyView, 'revokedAt' | 'expiresAt'>, now = Date.now()): KeyState {
  if (key.revokedAt) return 'revoked';
  if (key.expiresAt) return Date.parse(key.expiresAt) <= now ? 'expired' : 'expiring';
  return 'active';
}

const stateBadge: Record<KeyState, 'live' | 'held' | 'done'> = { active: 'live', expiring: 'held', revoked: 'done', expired: 'done' };

const fail = (err: unknown) => toast.error(plainError(err));

export function KeysPanel() {
  const { data: keys, error, refetch, isPending } = useKeys();
  const [creating, setCreating] = useState(false);
  const [shown, setShown] = useState<CreatedApiKey | null>(null);
  const [rotating, setRotating] = useState<DevKeyView | null>(null);
  const [revoking, setRevoking] = useState<DevKeyView | null>(null);

  const ordered = [...(keys ?? [])].sort((a, b) => Number(keyState(a) === 'revoked' || keyState(a) === 'expired') - Number(keyState(b) === 'revoked' || keyState(b) === 'expired') || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

  return (
    <>
      <DevHeader
        title={k.title}
        subtitle={k.subtitle}
        actions={
          <Button type="button" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            {k.create}
          </Button>
        }
      />
      {error && !keys ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <RowsSkeleton rows={4} />
      ) : ordered.length === 0 ? (
        <EmptyState icon={KeyRound} title={k.empty.title} body={k.empty.body}>
          <Button type="button" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            {k.create}
          </Button>
        </EmptyState>
      ) : (
        <DataTable label={k.title} columns={[{ label: k.columns.name }, { label: k.columns.key }, { label: k.columns.can }, { label: k.columns.spend }, { label: k.columns.used }, { label: k.columns.created }, { label: k.columns.status }, { label: dev.actions, hidden: true }]}>
          {ordered.map((key) => {
            const state = keyState(key);
            const dead = state === 'revoked' || state === 'expired';
            return (
              <tr key={key.id} className={cn(dead && 'text-muted-foreground')}>
                <Td>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{key.name}</span>
                    {key.usedByN8n ? <Badge variant="outline">{k.usedByN8n}</Badge> : null}
                  </div>
                </Td>
                <Td>
                  <MonoValue value={`${key.keyPrefix}…`} label={`${dev.n8n.copy}: ${key.name}`} />
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {key.permissions.map((p) => (
                      <Badge key={p} variant="secondary">
                        {k.permissions[p as keyof typeof k.permissions] ?? p}
                      </Badge>
                    ))}
                  </div>
                </Td>
                <Td>
                  <SpendBar spent={key.spentUsd} cap={key.spendCapUsd} words={key.spendCapUsd === null ? `${formatUsd(key.spentUsd ?? '0')} · ${k.noCap}` : k.spent(formatUsd(key.spentUsd ?? '0'), formatUsd(key.spendCapUsd))} />
                </Td>
                <Td className="whitespace-nowrap">{key.lastUsedAt ? timeAgo(key.lastUsedAt) : k.never}</Td>
                <Td className="whitespace-nowrap">{formatDay(key.createdAt) || '—'}</Td>
                <Td>
                  <Badge variant={stateBadge[state]} title={state === 'expiring' && key.expiresAt ? k.expiresOn(formatDay(key.expiresAt)) : undefined}>
                    {k.status[state]}
                  </Badge>
                </Td>
                <Td className="text-right whitespace-nowrap">
                  {dead ? null : (
                    <div className="flex justify-end gap-1">
                      <Button type="button" variant="ghost" size="xs" onClick={() => setRotating(key)}>
                        {k.rotate.action}
                      </Button>
                      <Button type="button" variant="ghost" size="xs" className="text-destructive hover:text-destructive" onClick={() => setRevoking(key)}>
                        {k.revoke.action}
                      </Button>
                    </div>
                  )}
                </Td>
              </tr>
            );
          })}
        </DataTable>
      )}
      <CreateDialog open={creating} onOpenChange={setCreating} onCreated={setShown} />
      <ShownDialog created={shown} onClose={() => setShown(null)} />
      <RotateDialog target={rotating} onClose={() => setRotating(null)} onRotated={setShown} />
      <RevokeDialog target={revoking} onClose={() => setRevoking(null)} />
    </>
  );
}

function CreateDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (key: CreatedApiKey) => void }) {
  const d = k.dialog;
  const [name, setName] = useState('');
  const [perms, setPerms] = useState<string[]>([...PERMISSIONS]);
  const [cap, setCap] = useState('');
  const create = useDevAction<{ name: string; permissions: string[]; spendCapUsd?: string }, CreatedApiKey>('POST', () => '/keys', [devKeys.keys]);
  const valid = name.trim().length > 0 && perms.length > 0 && (cap.trim() === '' || /^\d{1,6}(\.\d{1,6})?$/.test(cap.trim()));

  function change(next: boolean) {
    if (create.isPending) return;
    if (!next) {
      setName('');
      setCap('');
      setPerms([...PERMISSIONS]);
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            create.mutate(
              { name: name.trim(), permissions: perms, ...(cap.trim() ? { spendCapUsd: cap.trim() } : {}) },
              {
                onSuccess: (key) => {
                  change(false);
                  onCreated(key);
                  toast.success(k.toast.created);
                },
                onError: fail,
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>{d.title}</DialogTitle>
            <DialogDescription className="sr-only">{k.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="key-name">{d.name}</Label>
            <Input id="key-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={d.namePlaceholder} maxLength={100} autoComplete="off" autoFocus />
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-small font-medium">{d.can}</legend>
            {PERMISSIONS.map((p) => (
              <label key={p} className="flex items-start gap-2.5 text-small">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-primary"
                  checked={perms.includes(p)}
                  onChange={(e) => setPerms((cur) => (e.target.checked ? [...cur, p] : cur.filter((x) => x !== p)))}
                />
                <span>
                  <span className="font-medium">{k.permissions[p]}</span>
                  <span className="block text-muted-foreground">{k.permissionHelp[p]}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="key-cap">{d.cap}</Label>
            <Input id="key-cap" value={cap} onChange={(e) => setCap(e.target.value)} inputMode="decimal" placeholder="5" autoComplete="off" aria-describedby="key-cap-help" />
            <p id="key-cap-help" className="text-caption text-muted-foreground">
              {d.capHelp}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => change(false)} disabled={create.isPending}>
              {d.cancel}
            </Button>
            <Button type="submit" disabled={!valid || create.isPending}>
              {create.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
              {create.isPending ? d.creating : d.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The one place a key's plaintext is on screen. */
function ShownDialog({ created, onClose }: { created: CreatedApiKey | null; onClose: () => void }) {
  return (
    <Dialog open={created !== null} onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{k.created.title}</DialogTitle>
          <DialogDescription>{k.created.body}</DialogDescription>
        </DialogHeader>
        {created ? (
          <>
            <p className="text-small font-medium">{created.name}</p>
            <CodeBlock code={created.key} label={k.created.copy} />
          </>
        ) : null}
        <DialogFooter>
          <Button type="button" onClick={onClose}>
            {k.created.done}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RotateDialog({ target, onClose, onRotated }: { target: DevKeyView | null; onClose: () => void; onRotated: (key: CreatedApiKey) => void }) {
  const r = k.rotate;
  const [grace, setGrace] = useState<number>(24);
  const rotate = useDevAction<{ id: string; graceHours: number }, CreatedApiKey>('POST', (b) => `/keys/${encodeURIComponent(b.id)}/rotate`, [devKeys.keys]);
  return (
    <Dialog open={target !== null} onOpenChange={(o) => (!o && !rotate.isPending ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{r.title}</DialogTitle>
          <DialogDescription>{r.body}</DialogDescription>
        </DialogHeader>
        {target?.usedByN8n ? <p className="rounded-md bg-gold-soft px-3 py-2 text-small text-gold-ink">{k.usedByN8nWarning}</p> : null}
        <fieldset className="space-y-2">
          <legend className="mb-1 text-small font-medium">{r.grace}</legend>
          {GRACE.map((g) => (
            <label key={g} className="flex items-center gap-2.5 text-small">
              <input type="radio" name="grace" className="size-4 accent-primary" checked={grace === g} onChange={() => setGrace(g)} />
              {r.graceOptions[g]}
            </label>
          ))}
        </fieldset>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={rotate.isPending}>
            {r.cancel}
          </Button>
          <Button
            type="button"
            disabled={rotate.isPending || !target}
            onClick={() =>
              target &&
              rotate.mutate(
                { id: target.id, graceHours: grace },
                {
                  onSuccess: (key) => {
                    onClose();
                    onRotated(key);
                    toast.success(k.toast.rotated);
                  },
                  onError: fail,
                },
              )
            }
          >
            {rotate.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            {rotate.isPending ? r.rotating : r.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RevokeDialog({ target, onClose }: { target: DevKeyView | null; onClose: () => void }) {
  const r = k.revoke;
  const revoke = useDevAction<{ id: string }, unknown>('DELETE', (b) => `/keys/${encodeURIComponent(b.id)}`, [devKeys.keys]);
  return (
    <Dialog open={target !== null} onOpenChange={(o) => (!o && !revoke.isPending ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{r.title}</DialogTitle>
          <DialogDescription>{r.body}</DialogDescription>
        </DialogHeader>
        {target ? <p className="text-small font-medium">{target.name}</p> : null}
        {target?.usedByN8n ? <p className="rounded-md bg-gold-soft px-3 py-2 text-small text-gold-ink">{k.usedByN8nWarning}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={revoke.isPending}>
            {r.cancel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={revoke.isPending || !target}
            onClick={() =>
              target &&
              revoke.mutate(
                { id: target.id },
                {
                  onSuccess: () => {
                    onClose();
                    toast.success(r.done);
                  },
                  onError: fail,
                },
              )
            }
          >
            {revoke.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            {revoke.isPending ? r.revoking : r.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
