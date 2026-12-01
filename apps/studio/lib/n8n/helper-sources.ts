// The signed sources a hired helper returns (C13). A helper's answer is text to the assistant that hired it; if the helper
// also returns the signed AirnodeHub answers it used, Studio can check them itself, for free, through the Gateway.
//
// What the showcase helpers (Counterparty Check, Wallet Risk Screener) return today, read from their recorded output
// (n8n/procurement-desk/preview/fixture-approve.json): `sources[]` rows with the label, the signer, the operation, the
// request hash and the helper's OWN verdict (`verified`, `requestHashMatches`), but not the signed answer itself (no
// signature, no timestamp, no data) and not the listing address or the parameters. Without those a signature cannot be
// re-checked, so those rows are not sealed: Studio does not take a helper's word for it. A helper that returns, for each
// source, `{ label, listingUrl, operation, parameters, attestation: { airnode, requestHash, timestamp, data, signature } }`
// is checked by the Gateway, and a seal appears only when that check passes.

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export interface HelperSource {
  label: string;
  listingUrl: string;
  operation: string;
  parameters: Record<string, unknown>;
  attestation: { airnode: string; requestHash: string; timestamp: string; data: string; signature: string };
  /** What the helper says it paid for this source, if it says. */
  paidUsd: string | null;
}

export interface HelperSources {
  helper: string;
  sources: HelperSource[];
}

export const MAX_SOURCES_PER_HELPER = 6;
export const MAX_SOURCES_PER_RUN = 8;

const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** One source row, only if it carries everything a re-check needs. */
export function toHelperSource(row: unknown): HelperSource | null {
  if (!isObj(row)) return null;
  const att = isObj(row.attestation) ? row.attestation : null;
  const listingUrl = text(row.listingUrl, 300);
  const operation = text(row.operation, 64);
  if (!att || !listingUrl || !operation) return null;
  const { airnode, requestHash, timestamp, data, signature } = att;
  const ts = typeof timestamp === 'number' ? String(timestamp) : timestamp;
  if (typeof airnode !== 'string' || typeof requestHash !== 'string' || typeof ts !== 'string' || typeof data !== 'string' || typeof signature !== 'string') return null;
  if (data.length > 64 * 1024) return null;
  const paid = typeof row.paidUsd === 'number' || typeof row.paidUsd === 'string' ? String(row.paidUsd) : null;
  return {
    label: text(row.label, 80) ?? operation,
    listingUrl,
    operation,
    parameters: isObj(row.parameters) ? row.parameters : {},
    attestation: { airnode, requestHash, timestamp: ts, data, signature },
    paidUsd: paid,
  };
}

/** The checkable sources in one hire's output (`output.sources`). Anything that cannot be re-checked is left out. */
export function helperSourcesOf(helper: string, output: unknown): HelperSources | null {
  if (!isObj(output) || !Array.isArray(output.sources)) return null;
  const sources = output.sources.map(toHelperSource).filter((s): s is HelperSource => s !== null).slice(0, MAX_SOURCES_PER_HELPER);
  return sources.length ? { helper, sources } : null;
}
