'use client';

// Passports for the whole app (PRD R3): one place that holds the last identity checks, runs a check when asked, and
// shows the passport of the person or of an assistant in a dialog. The sidebar, Home, the assistant page and the chat
// all open it from here, so they agree on the state.
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { saveIdentityResult, useIdentity, useQueryClient } from '@/lib/queries';
import { toast } from 'sonner';
import { PassportPanel } from '@/components/passport-panel';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { AssistantPurpose, IdentityResult, PassportState } from '@/lib/contracts';
import { apiMessage, copy } from '@/lib/copy';
import { passportExplanation, passportState } from '@/lib/passport';

export interface PassportAssistant {
  id: string;
  name: string;
  /** Has a network ID: it was published at some point. */
  published: boolean;
  networkId?: string | null;
  createdAt?: string | null;
  purpose?: AssistantPurpose | null;
}

interface Value {
  /** The signed-in person's @handle. */
  ownerHandle: string;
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

type Target = { kind: 'owner' } | { kind: 'agent'; id: string };

export function PassportProvider({
  owner,
  assistants,
  preview,
  children,
}: {
  owner: { name: string; handle: string; zyndId: string; picture?: string | null; issuedAt?: string | null };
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
      ownerHandle: owner.handle,
      ownerState: passportState('owner', ownerResult, { checking: checking === 'owner' }),
      ownerResult,
      stateOf: (id) => {
        const a = assistants.find((x) => x.id === id);
        return passportState('agent', agentResults[id], { published: a?.published ?? false, checking: checking === id });
      },
      resultOf: (id) => agentResults[id] ?? null,
      openOwner: () => setOpen({ kind: 'owner' }),
      openAssistant: (id) => setOpen({ kind: 'agent', id }),
      verifyAssistant: (id) => run('agent', id),
      checking,
    }),
    [agentResults, assistants, checking, owner.handle, ownerResult, run],
  );

  const agent = open?.kind === 'agent' ? assistants.find((a) => a.id === open.id) : undefined;

  const agentState = agent ? value.stateOf(agent.id) : 'ready';

  return (
    <Ctx.Provider value={value}>
      {children}
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto p-4 sm:max-w-xl sm:p-5">
          <DialogTitle className="pr-8 text-title">{open?.kind === 'owner' ? copy.passports.ownerTitle : (agent?.name ?? copy.ds.passport.evidence)}</DialogTitle>
          <DialogDescription className="sr-only">{open?.kind === 'owner' ? copy.passports.ownerCard.description : copy.ds.passport.evidence}</DialogDescription>
          {open?.kind === 'owner' ? (
            <PassportPanel
              base={{ kind: 'person', name: owner.name, handle: owner.handle, issuedAt: owner.issuedAt ?? null, id: owner.zyndId, picture: owner.picture ?? null }}
              state={value.ownerState}
              result={ownerResult}
              explanation={passportExplanation('owner', ownerResult, owner.handle)}
              onVerify={() => void run('owner')}
            />
          ) : agent ? (
            <PassportPanel
              base={{ kind: 'assistant', name: agent.name, handle: owner.handle, issuedAt: agent.createdAt ?? null, id: agent.id, networkId: agent.networkId ?? null }}
              state={agentState}
              result={agentResults[agent.id]}
              explanation={agentState === 'draft' && !agentResults[agent.id] ? copy.passports.draftNote : passportExplanation('agent', agentResults[agent.id], owner.handle)}
              onVerify={() => void run('agent', agent.id)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}
