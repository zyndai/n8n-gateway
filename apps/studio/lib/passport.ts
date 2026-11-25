// What a passport shows (PRD R3), from a real IdentityResult. Pure. The state is never "verified" unless a check
// actually passed: provisioning, a claimed handle or the registry's own "verified" flag never count.
import type { IdentityResult, PassportState } from './contracts';
import { copy } from './copy';
import { timeAgo } from './format';
import type { Evidence } from '@/components/ds';

/** The state of a passport. An assistant that is not published is a draft whatever else is known. */
export function passportState(kind: 'owner' | 'agent', result: IdentityResult | null | undefined, opts: { published?: boolean; checking?: boolean } = {}): PassportState {
  if (opts.checking) return 'checking';
  if (kind === 'agent' && (result?.reason === 'not_published' || (!result && opts.published === false))) return 'draft';
  if (!result) return kind === 'owner' ? 'claimed' : 'ready';
  return result.status;
}

/** One plain sentence: what passed, or why not. */
export function passportExplanation(kind: 'owner' | 'agent', result: IdentityResult | null | undefined, handle: string, now: number = Date.now()): string {
  const p = copy.passports;
  if (!result) return kind === 'owner' ? p.ownerClaimed : p.assistantReady;
  if (result.status === 'verified') {
    const age = now - Date.parse(result.checkedAt);
    return kind === 'owner' ? p.ownerVerified(handle, age < 60_000 ? p.justNow : timeAgo(result.checkedAt, now)) : p.assistantVerified(handle);
  }
  if (result.status === 'unavailable') return p.unavailable;
  return result.reason === 'not_published' ? p.notPublished : p.failed;
}

/** The checks in plain words. A check whose name is unknown is left out rather than shown raw. */
export function passportChecks(result: IdentityResult | null | undefined): { label: string; ok: boolean }[] {
  return (result?.checks ?? []).flatMap((c) => {
    const label = copy.passports.checkLabels[c.name];
    return label ? [{ label, ok: c.ok }] : [];
  });
}

/** The raw identifiers, only ever shown as values inside the collapsed "What we checked" list. */
export function passportEvidence(result: IdentityResult | null | undefined, ids: { zyndId?: string; draftId?: string; networkId?: string }): Evidence[] {
  const out: Evidence[] = [];
  const d = copy.ds.passport;
  if (ids.zyndId) out.push({ label: d.zyndId, value: ids.zyndId });
  if (ids.draftId) out.push({ label: d.draftId, value: ids.draftId });
  const network = ids.networkId ?? result?.subject.networkId;
  if (network) out.push({ label: d.networkId, value: network });
  if (result?.subject.keyFingerprint) out.push({ label: d.keyPrint, value: result.subject.keyFingerprint });
  return out;
}
