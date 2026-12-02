// Finding helpers (S2.4 `find_helpers`): the registry's search answers without a key (S0.5 d), and each result's
// public agent card holds the price. The card address comes from registry data, so it is fetched defensively:
// https only, public hosts only, no redirects, small and quick.
import { isInternalHost } from './n8n/policy';

export interface HelperCard {
  entityId: string;
  name: string;
  /** The listing summary: what it does and, for the showcase agents, what it takes in. */
  what: string;
  category: string;
  /** Price per use, a decimal string. */
  priceUsd: string;
  /** What its card says it takes in (`text/plain`, `application/json`), when it says. */
  inputModes?: string[];
}

export interface RegistryConfig {
  agentDnsUrl: string;
  /** Helpers dearer than this are not offered. */
  maxCallPriceUsd: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

/** One entry of the registry's full list (`GET /v1/entities`): an agent or a service, with public facts only. */
export interface RegistryEntity {
  entityId: string;
  kind: 'agent' | 'service';
  name: string;
  summary: string;
  category: string;
  tags: string[];
  /** Where it says it can be reached. May be an address Studio will never call (http, localhost). */
  entityUrl: string | null;
  /** The registry's own flag: it has sent a heartbeat lately. */
  online: boolean;
  /** `zns:dev:…` of the developer who registered it. */
  developerId: string | null;
  /** Its maker's registry handle, when the registry gives one. */
  handle: string | null;
}

/** How long the full registry list is kept before it is read again, and how much of it is read. */
const LIST_TTL_MS = 10 * 60_000;
const LIST_PAGE = 100;
const LIST_MAX_PAGES = 28;
const LIST_PARALLEL = 4;

interface SearchHit {
  entity_id?: unknown;
  name?: unknown;
  summary?: unknown;
  category?: unknown;
  status?: unknown;
  entity_type?: unknown;
  url?: unknown;
}

const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX = 500;
const MISS_TTL_MS = 60_000;
const CARD_MAX_BYTES = 200_000;

/**
 * Text from another agent's public card ends up in tool descriptions and prompts. Collapse it to one plain line, and
 * make sure n8n can never read it as an expression (a leading `=` or `{{ … }}`).
 */
export const plainText = (v: unknown, max: number): string =>
  String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^=+\s*/, '')
    .slice(0, max);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 0.05 -> "0.05", 1 -> "1.00", 0.0125 -> "0.0125": no more zeros than a price needs, never fewer than two decimals. */
export function priceText(n: number): string {
  const [whole = '0', frac = ''] = n.toFixed(6).split('.');
  return `${whole}.${frac.replace(/0+$/, '').padEnd(2, '0')}`;
}

/** `https://host/a/zns:…` -> the agent card address, or null for an address Studio will not fetch. */
export function cardUrl(entityUrl: unknown): URL | null {
  if (typeof entityUrl !== 'string') return null;
  try {
    const u = new URL(entityUrl);
    if (u.protocol !== 'https:' || u.username || u.password || isInternalHost(u.hostname)) return null;
    return new URL('.well-known/agent-card.json', u.href.endsWith('/') ? u.href : `${u.href}/`);
  } catch {
    return null;
  }
}

export class Registry {
  private readonly cache = new Map<string, { at: number; card: HelperCard }>();
  /** Where each agent found by a search keeps its public card (never sent to the browser). */
  private readonly urls = new Map<string, string>();
  /** Agents whose card could not be read, remembered briefly so a live view does not ask again every second. */
  private readonly misses = new Map<string, number>();
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  constructor(private readonly cfg: RegistryConfig) {
    this.fetchImpl = cfg.fetchImpl ?? fetch;
    this.now = cfg.now ?? Date.now;
  }

  private list: { at: number; entities: RegistryEntity[] } | null = null;
  private listing: Promise<RegistryEntity[]> | null = null;

  /**
   * Everything on the registry, agents and services, read page by page and kept for ten minutes. One read at a time:
   * callers that arrive while it is being read share it. When the registry cannot be read, the last good list is kept.
   */
  async entities(): Promise<RegistryEntity[]> {
    if (this.list && this.now() - this.list.at < LIST_TTL_MS) return this.list.entities;
    this.listing ??= this.readAll()
      .then((entities) => {
        this.list = { at: this.now(), entities };
        return entities;
      })
      .catch(() => this.list?.entities ?? [])
      .finally(() => {
        this.listing = null;
      });
    return this.listing;
  }

  private async readPage(page: number): Promise<unknown[]> {
    const res = await this.fetchImpl(`${this.cfg.agentDnsUrl}/v1/entities?limit=${LIST_PAGE}&offset=${page * LIST_PAGE}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`The agent directory answered ${res.status}`);
    const body = (await res.json().catch(() => null)) as { entities?: unknown[] } | null;
    return Array.isArray(body?.entities) ? body.entities : [];
  }

  /** Reads the pages four at a time (the first read is about a thousand entries), in order, until one comes back short. */
  private async readAll(): Promise<RegistryEntity[]> {
    const out: RegistryEntity[] = [];
    const seen = new Set<string>();
    for (let first = 0; first < LIST_MAX_PAGES; first += LIST_PARALLEL) {
      const pages = await Promise.all(Array.from({ length: Math.min(LIST_PARALLEL, LIST_MAX_PAGES - first) }, (_, i) => this.readPage(first + i)));
      for (const rows of pages) {
        for (const r of rows) {
          if (!isObj(r) || typeof r.entity_id !== 'string' || typeof r.name !== 'string' || seen.has(r.entity_id)) continue;
          seen.add(r.entity_id);
          const kind = r.entity_type === 'service' || r.entity_id.startsWith('zns:svc:') ? 'service' : 'agent';
          out.push({
            entityId: r.entity_id,
            kind,
            name: plainText(r.name, 80) || 'Unnamed',
            summary: plainText(r.summary, 300),
            category: plainText(r.category, 40) || 'general',
            tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string').slice(0, 12).map((t) => plainText(t, 40)) : [],
            entityUrl: typeof r.entity_url === 'string' ? r.entity_url : null,
            online: r.status === 'active',
            developerId: typeof r.developer_id === 'string' ? r.developer_id : typeof r.owner === 'string' ? r.owner : null,
            handle: typeof r.developer_handle === 'string' ? plainText(r.developer_handle, 60) : null,
          });
        }
      }
      if (pages.some((rows) => rows.length < LIST_PAGE)) break;
    }
    return out;
  }

  /** A helper found earlier in this process, or undefined. `update_preview` uses it so prices are never invented. */
  lookup(entityId: string): HelperCard | undefined {
    const hit = this.cache.get(entityId);
    return hit && this.now() - hit.at < CACHE_TTL_MS ? hit.card : undefined;
  }

  private remember(card: HelperCard): void {
    if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string);
    this.cache.set(card.entityId, { at: this.now(), card });
  }

  /** Active agents matching the words, with their prices. Agents whose price cannot be read, or is too high, are left out. */
  async search(query: string, limit = 6): Promise<HelperCard[]> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.cfg.agentDnsUrl}/v1/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.slice(0, 200), max_results: 12, offset: 0 }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new Error('The agent directory could not be reached');
    }
    if (!res.ok) throw new Error(`The agent directory answered ${res.status}`);
    const body = (await res.json().catch(() => null)) as { results?: SearchHit[] } | null;
    const hits = (body?.results ?? []).filter(
      (h) => typeof h.entity_id === 'string' && typeof h.name === 'string' && h.status === 'active' && (h.entity_type === undefined || h.entity_type === 'agent'),
    );
    for (const h of hits.slice(0, 10)) {
      if (typeof h.url === 'string') {
        if (this.urls.size >= CACHE_MAX) this.urls.delete(this.urls.keys().next().value as string);
        this.urls.set(h.entity_id as string, h.url);
      }
    }
    const cards = await Promise.all(hits.slice(0, 10).map((h) => this.card(h)));
    const max = Number(this.cfg.maxCallPriceUsd);
    return cards.filter((c): c is HelperCard => c !== null && Number(c.priceUsd) <= max).slice(0, limit);
  }

  /** The card of one agent a search turned up (S6), with its price, or null when it cannot be read. Cached. */
  async cardFromHit(h: { entityId: string; name: string; what: string; url: string }): Promise<HelperCard | null> {
    const hit = this.lookup(h.entityId);
    if (hit) return hit;
    const missed = this.misses.get(h.entityId);
    if (missed !== undefined && this.now() - missed < MISS_TTL_MS) return null;
    const card = await this.card({ entity_id: h.entityId, name: h.name, summary: h.what, url: h.url, status: 'active' });
    // Its card address is kept too, so a passport check on it works the same as on a search result.
    if (card && !this.urls.has(h.entityId)) {
      if (this.urls.size >= CACHE_MAX) this.urls.delete(this.urls.keys().next().value as string);
      this.urls.set(h.entityId, h.url);
    }
    if (!card) {
      if (this.misses.size >= CACHE_MAX) this.misses.delete(this.misses.keys().next().value as string);
      this.misses.set(h.entityId, this.now());
    }
    return card;
  }

  /**
   * The public card of an agent a search turned up, as JSON, for a passport check (C14). Fetched with the same limits as
   * every other card (https, public hosts, no redirects, small and quick). Null when it cannot be read.
   */
  async cardJson(entityId: string): Promise<Record<string, unknown> | null> {
    const url = cardUrl(this.urls.get(entityId));
    if (!url) return null;
    try {
      const res = await this.fetchImpl(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5_000), headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      const text = await res.text();
      if (text.length > CARD_MAX_BYTES) return null;
      const json = JSON.parse(text) as unknown;
      return isObj(json) ? json : null;
    } catch {
      return null;
    }
  }

  private async card(h: SearchHit): Promise<HelperCard | null> {
    const url = cardUrl(h.url);
    if (!url) return null;
    try {
      const res = await this.fetchImpl(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5_000), headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      const text = await res.text();
      if (text.length > CARD_MAX_BYTES) return null;
      const card = JSON.parse(text) as unknown;
      const rate = isObj(card) && isObj(card['x-zynd']) && isObj(card['x-zynd'].pricing) && isObj(card['x-zynd'].pricing.rates) ? card['x-zynd'].pricing.rates.default : undefined;
      const price = typeof rate === 'number' ? rate : typeof rate === 'string' ? Number(rate) : NaN;
      if (!Number.isFinite(price) || price < 0) return null;
      const skill = isObj(card) && Array.isArray(card.skills) && isObj(card.skills[0]) ? card.skills[0] : undefined;
      const modesRaw = Array.isArray(skill?.inputModes) ? skill.inputModes : isObj(card) && Array.isArray(card.defaultInputModes) ? card.defaultInputModes : [];
      const inputModes = modesRaw.filter((m): m is string => m === 'text/plain' || m === 'application/json');
      const out: HelperCard = {
        entityId: h.entity_id as string,
        name: plainText(h.name, 80),
        what: plainText(h.summary, 300),
        category: plainText(h.category, 40),
        priceUsd: priceText(price),
        ...(inputModes.length ? { inputModes } : {}),
      };
      this.remember(out);
      return out;
    } catch {
      return null;
    }
  }
}
