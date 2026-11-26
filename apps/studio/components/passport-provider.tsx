'use client';

// Passports for the whole app (PRD R3): one place that holds the last identity checks, runs a check when asked, and
// shows the passport of the person or of an assistant in a dialog. The sidebar, Home, the assistant page and the chat
// all open it from here, so they agree on the state.
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { saveIdentityResult, useIdentity, useQueryClient } from '@/lib/queries';
import { toast } from 'sonner';
import { OwnerIdentityCard, PassportCard } from '@/components/ds';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { AssistantPurpose, IdentityResult, PassportState } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { passportChecks, passportEvidence, passportExplanation, passportState } from '@/lib/passport';
import { cn } from '@/lib/utils';

export interface PassportAssistant {
  id: string;
  name: string;
  /** Has a network ID: it was published at some point. */
  published: boolean;
  purpose?: AssistantPurpose | null;
}

interface Value {
  ownerState: PassportState;
  ownerResult: IdentityResult | null;
  stateOf(assistantId: string): PassportState;
  openOwner(): void;
  openAssistant(id: string): void;
  /** Checks one assistant (used by the assistant page's own Verify button). */
  verifyAssistant(id: string): Promise<IdentityResult | null>;
  resultOf(assistantId: string): IdentityResult | null;
  checking: string | null;
}

const Ctx = createContext<Value | null>(null);

export function usePassports(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePassports must be used inside <PassportProvider>');
  return v;
}

type Target = { kind: 'owner'; expanded: boolean } | { kind: 'agent'; id: string };

export function PassportProvider({
  owner,
  assistants,
  preview,
  children,
}: {
  owner: { name: string; handle: string; zyndId: string };
  assistants: PassportAssistant[];
  preview: boolean;
  children: React.ReactNode;
}) {
  // The last checks live in the browser's data cache (the layout filled it): one place, shared with every page.
  const client = useQueryClient();
  const { data: identity } = useIdentity();
  const ownerResult = identity?.owner ?? null;
  const agentResults = useMemo(() => identity?.agents ?? {}, [identity]);
  const [checking, setChecking] = useState<string | null>(null);
  const [open, setOpen] = useState<Target | null>(null);

  const run = useCallback(
    async (kind: 'owner' | 'agent', id?: string): Promise<IdentityResult | null> => {
      const key = kind === 'owner' ? 'owner' : (id as string);
      setChecking(key);
      try {
        if (preview) {
          // Preview has no registry: show what a real answer looks like.
          await new Promise((r) => setTimeout(r, 900));
          const a = assistants.find((x) => x.id === id);
          const fake: IdentityResult =
            kind === 'owner'
              ? { subject: { type: 'owner', id: owner.zyndId, handle: owner.handle, keyFingerprint: 'q8Zt1a…Yh2kLm' }, status: 'verified', checks: ['registry_key_binds_id', 'handle_resolves', 'stored_key_matches', 'live_signature'].map((name) => ({ name, ok: true })), checkedAt: new Date().toISOString() }
              : a?.published
                ? { subject: { type: 'agent', id: id as string, networkId: 'zns:5a8e0c2f4b6d8e1f3a5c7e9b1d3f5a7c', keyFingerprint: 'Mn4pQe…r7XwVb' }, status: 'verified', checks: ['registry_entity_key', 'id_derives_from_key', 'card_signature', 'owner_signed_agent', 'registry_owner'].map((name) => ({ name, ok: true })), checkedAt: new Date().toISOString() }
                : { subject: { type: 'agent', id: id as string, draftId: id as string }, status: 'failed', reason: 'not_published', checks: [], checkedAt: new Date().toISOString() };
          saveIdentityResult(client, fake, kind === 'owner' ? 'owner' : { agent: id as string });
          return fake;
        }
        const res = await fetch(kind === 'owner' ? '/api/identity/verify' : `/api/agents/${encodeURIComponent(id as string)}/identity`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const body = (await res.json().catch(() => ({}))) as IdentityResult & { error?: string };
        if (!res.ok) {
          toast.error(kind === 'owner' ? copy.passports.ownerCard.checkError : apiMessage(body.error));
          return null;
        }
        saveIdentityResult(client, body, kind === 'owner' ? 'owner' : { agent: id as string });
        return body;
      } catch {
        toast.error(kind === 'owner' ? copy.passports.ownerCard.checkError : copy.errors.network);
        return null;
      } finally {
        setChecking(null);
      }
    },
    [assistants, client, owner.handle, owner.zyndId, preview],
  );

  const value = useMemo<Value>(
    () => ({
      ownerState: passportState('owner', ownerResult, { checking: checking === 'owner' }),
      ownerResult,
      stateOf: (id) => {
        const a = assistants.find((x) => x.id === id);
        return passportState('agent', agentResults[id], { published: a?.published ?? false, checking: checking === id });
      },
      resultOf: (id) => agentResults[id] ?? null,
      openOwner: () => setOpen({ kind: 'owner', expanded: false }),
      openAssistant: (id) => setOpen({ kind: 'agent', id }),
      verifyAssistant: (id) => run('agent', id),
      checking,
    }),
    [agentResults, assistants, checking, ownerResult, run],
  );

  const agent = open?.kind === 'agent' ? assistants.find((a) => a.id === open.id) : undefined;

  return (
    <Ctx.Provider value={value}>
      {children}
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className={cn(
          'gap-0',
          open?.kind === 'owner'
            ? ['max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 pt-11', open.expanded ? 'sm:max-w-2xl' : 'sm:max-w-md']
            : 'max-w-xl p-0 sm:max-w-xl',
        )}>
          <DialogTitle className="sr-only">{open?.kind === 'owner' ? copy.passports.ownerTitle : (agent?.name ?? copy.ds.passport.evidence)}</DialogTitle>
          <DialogDescription className="sr-only">
            {open?.kind === 'owner' ? copy.passports.ownerCard.description : copy.ds.passport.evidence}
          </DialogDescription>
          {open?.kind === 'owner' ? (
            <OwnerIdentityCard
              name={owner.name}
              username={owner.handle}
              state={value.ownerState}
              checkedAt={ownerResult?.checkedAt ?? null}
              onVerify={() => void run('owner')}
              expanded={open.expanded}
              onToggleView={() => setOpen({ kind: 'owner', expanded: !open.expanded })}
            />
          ) : agent ? (
            <PassportCard
              className="border-0 shadow-none"
              title={agent.name}
              subtitle={agent.published ? copy.ds.passport.networkId : copy.ds.passport.draft}
              state={value.stateOf(agent.id)}
              explanation={value.stateOf(agent.id) === 'draft' && !agentResults[agent.id] ? copy.passports.draftNote : passportExplanation('agent', agentResults[agent.id], owner.handle)}
              checkedAt={agentResults[agent.id]?.checkedAt ?? null}
              details={[
                { label: copy.passports.ownerLabel, value: `@${owner.handle}` },
                ...(agent.purpose?.reads ? [{ label: copy.overview.purpose.reads, value: agent.purpose.reads }] : []),
                ...(agent.purpose?.rule ? [{ label: copy.overview.purpose.rule, value: agent.purpose.rule }] : []),
                ...(agent.purpose?.asksBefore ? [{ label: copy.overview.purpose.asksBefore, value: agent.purpose.asksBefore }] : []),
              ]}
              checks={passportChecks(agentResults[agent.id])}
              evidence={passportEvidence(agentResults[agent.id], { draftId: agent.id })}
              onVerify={() => void run('agent', agent.id)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}
