// What a passport shows (PRD R3), from a real IdentityResult. Pure. The state is never "verified" unless a check
// actually passed: provisioning, a claimed handle or the registry's own "verified" flag never count.
import type { IdentityResult, PassportState } from './contracts';
import { copy } from './copy';
import { timeAgo } from './format';
import type { Evidence } from '@/components/ds';
import { identiconSeed } from './identicon';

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
export function passportChecks(result: IdentityResult | null | undefined, whose: 'mine' | 'other' = 'mine'): { label: string; ok: boolean }[] {
  return (result?.checks ?? []).flatMap((c) => {
    const label = (whose === 'other' ? copy.passports.checkLabelsOther : copy.passports.checkLabels)[c.name];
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

// ------------------------------------------------------------------------------------------------ Passport v2 (C1)

export type PassportKind = 'person' | 'assistant';

/** Everything the passport card shows, in one shape, so the four sizes cannot disagree. */
export interface PassportView {
  kind: PassportKind;
  name: string;
  /** The person's own @handle, or the @handle of the assistant's owner. */
  handle: string;
  /** ISO time: when the account was made (people) or the assistant was created. */
  issuedAt: string | null;
  /** Only ever set for something that is on the network. A draft never has one. */
  networkId: string | null;
  draft: boolean;
  state: PassportState;
  /** What the picture is drawn from (assistants). */
  seed: string;
  /** A person's own photo (their Google picture). Null: a plain silhouette is drawn instead. Never set for an assistant. */
  picture: string | null;
  /** The machine strip along the bottom. */
  strip: string;
  explanation: string | null;
  checkedAt: string | null;
  checks: { label: string; ok: boolean }[];
  evidence: Evidence[];
}

/** ASCII letters and digits only, upper case: accents fold to their letter, everything else becomes a filler. */
function stripText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '<');
}

export const STRIP_LENGTH = 44;

/** The machine-readable line at the foot of a passport: type, name, then the ID (or DRAFT). Always 44 characters. */
export function mrz(p: { kind: PassportKind; name: string; networkId: string | null; draft: boolean }): string {
  const lead = p.kind === 'person' ? 'P<ZYND' : 'A<ZYND';
  const name = stripText(p.name).replace(/^<+|<+$/g, '');
  const tail = p.draft || !p.networkId ? 'DRAFT' : stripText(p.networkId.replace(/^zns:/i, '')).replace(/<+/g, '').slice(0, 16);
  const line = `${lead}${name}<<${tail}`;
  return line.length >= STRIP_LENGTH ? line.slice(0, STRIP_LENGTH) : line.padEnd(STRIP_LENGTH, '<');
}

/** Only an https URL is drawn as a photo: anything else falls back to the silhouette. */
export function safePicture(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/**
 * Builds what a passport shows from a real identity result. A draft never carries a network ID and never reads as
 * verified, whatever else was passed in.
 */
export function passportView(input: {
  kind: PassportKind;
  name: string;
  handle: string;
  issuedAt?: string | null;
  result?: IdentityResult | null;
  state: PassportState;
  /** The person's Zynd ID, or the assistant's Draft ID. */
  id: string;
  /** The assistant's network ID, if it has one. */
  networkId?: string | null;
  explanation?: string | null;
  /** The person's photo, if they have one. Ignored for an assistant. */
  picture?: string | null;
  /** Whose assistant it is: the wording of the checks changes ("you signed for it" is only true of your own). */
  whose?: 'mine' | 'other';
  now?: number;
}): PassportView {
  const draft = input.state === 'draft';
  const networkId = draft ? null : (input.networkId ?? input.result?.subject.networkId ?? (input.kind === 'person' ? input.id : null));
  const owner = input.kind === 'person';
  const evidence = passportEvidence(input.result, owner ? { zyndId: input.id } : { draftId: input.id, ...(networkId ? { networkId } : {}) });
  return {
    kind: input.kind,
    name: input.name,
    handle: input.handle,
    issuedAt: input.issuedAt ?? null,
    networkId,
    draft,
    state: input.state,
    seed: identiconSeed({ fingerprint: input.result?.subject.keyFingerprint, zyndId: owner ? input.id : networkId, draftId: draft ? input.id : undefined }),
    picture: owner ? safePicture(input.picture) : null,
    strip: mrz({ kind: input.kind, name: input.name, networkId, draft }),
    explanation: input.explanation ?? null,
    checkedAt: input.result?.checkedAt ?? null,
    checks: passportChecks(input.result, input.whose),
    evidence: draft ? evidence.filter((e) => e.label !== copy.ds.passport.networkId) : evidence,
  };
}
