import 'server-only';
import { AgentService, type AgentServiceDeps } from './agents/service';
import { createTreasury } from './credit/starter';
import { builderConfigured, builderEnv, creditEnv, studioEnv } from './env';
import { createGatewayClient } from './gateway/client';
import { N8nMcp } from './n8n/mcp';
import { restExecutionReader, restWorkflowWriter } from './n8n/rest';
import { OpenAIClient } from './openai';
import { EntityChecker } from './entity-check';
import { Registry } from './registry';
import type { RunsDeps } from './runs';
import type { StudioSession } from './session-cookie';
import { getStore } from './store/server';
import type { NetworkRecord } from './track';

/** Process-wide pieces: they keep a session or a cache, so they are built once. */
interface Shared {
  mcp: N8nMcp;
  registry: Registry;
  /** Passport checks of other agents, kept for 10 minutes (C14). */
  entities: EntityChecker;
  openai: OpenAIClient;
  deps: Omit<AgentServiceDeps, 'gateway'>;
  gateway: ReturnType<typeof createGatewayClient>;
  builderModel: string;
  agentModel: string;
  sessionSecret: string;
  /** The name of the platform's OpenAI credential in n8n, looked up once. */
  openAiCredentialName(): Promise<string>;
}

let shared: Shared | undefined;

const CREDENTIAL_TTL_MS = 5 * 60_000;

export { builderConfigured };

function build(): Shared {
  const env = studioEnv();
  const b = builderEnv();
  const credit = creditEnv();
  const mcp = new N8nMcp({ url: env.n8nMcpUrl, token: env.n8nMcpToken });
  const gateway = createGatewayClient({ baseUrl: env.gatewayUrl, sessionSecret: env.sessionJwtSecret, serviceToken: env.serviceToken });

  const cache = new Map<string, { at: number; value: string | undefined }>();
  const cached = async (key: string, load: () => Promise<string | undefined>): Promise<string | undefined> => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CREDENTIAL_TTL_MS && hit.value !== undefined) return hit.value;
    const value = await load();
    cache.set(key, { at: Date.now(), value });
    return value;
  };

  const openAiCredentialName = async (): Promise<string> => {
    const name = await cached(`openai-name|${b.openAiCredentialId}`, async () => {
      const out = (await mcp.callTool('list_credentials', { type: 'openAiApi', limit: 50 })) as { data?: { id: string; name: string }[] } | null;
      return out?.data?.find((c) => c.id === b.openAiCredentialId)?.name;
    });
    if (!name) throw new Error('The platform OpenAI credential was not found in n8n');
    return name;
  };

  const registry = new Registry({ agentDnsUrl: b.agentDnsUrl, maxCallPriceUsd: b.maxCallPriceUsd });
  const deps: Shared['deps'] = {
    mcp,
    workflows: restWorkflowWriter({ apiUrl: env.n8nApiUrl, apiKey: env.n8nApiKey }),
    executions: restExecutionReader({ apiUrl: env.n8nApiUrl, apiKey: env.n8nApiKey }),
    registry,
    findCredentialId: (type, name) =>
      cached(`${type}|${name}`, async () => {
        const found = await mcp.findCredentials(type, name);
        return found.length === 1 ? found[0]?.id : undefined;
      }),
    treasury: credit ? createTreasury(credit) : null,
    starterCreditUsd: credit?.amountUsd ?? '0',
    starterCreditMaxAgents: credit?.maxAgents ?? 0,
    openAiCredentialId: b.openAiCredentialId,
    openAiCredentialName,
    agentModel: b.agentModel,
    dataSources: b.dataSources,
    maxCallPriceUsd: b.maxCallPriceUsd,
    flightStaleMinutes: b.flightStaleMinutes,
    log: console,
  };
  return {
    mcp,
    registry,
    entities: new EntityChecker({ registry }),
    openai: new OpenAIClient({ apiKey: b.openAiApiKey }),
    deps,
    gateway,
    builderModel: b.openAiModel,
    agentModel: b.agentModel,
    sessionSecret: env.sessionJwtSecret,
    openAiCredentialName,
  };
}

export function services(): Shared {
  shared ??= build();
  return shared;
}

/** The agent service for one signed-in person. */
export function agentsFor(session: StudioSession): AgentService {
  const s = services();
  return new AgentService({ ...s.deps, gateway: s.gateway }, session);
}

/** What starting and reading runs needs for one signed-in person: Studio's store and their agent service. */
export function runsFor(session: StudioSession): RunsDeps {
  const s = services();
  const gateway = s.gateway.as(session.did);
  return { store: getStore(), agents: agentsFor(session), checkPassport: (entityId) => s.entities.check(entityId, gateway) };
}

/** The Gateway scoped to one signed-in person (identity checks, wallet, tasks). */
export function gatewayAs(session: StudioSession) {
  return services().gateway.as(session.did);
}

/** How long the network's counts for an agent are kept before they are asked for again. */
const RECORD_TTL_MS = 5 * 60_000;
const records = new Map<string, { at: number; record: NetworkRecord | null }>();

/**
 * The network's counts for these agents, as the signed-in person (C19). An agent the network does not host is remembered as
 * "no record" for the same time, so Explore does not ask again for every card. A failure is not remembered.
 */
async function networkRecords(session: StudioSession, entityIds: string[], now = Date.now()): Promise<Record<string, NetworkRecord>> {
  const wanted = [...new Set(entityIds)];
  const stale = wanted.filter((id) => {
    const hit = records.get(id);
    return !hit || now - hit.at >= RECORD_TTL_MS;
  });
  if (stale.length > 0) {
    const got = await gatewayAs(session).entityRecords(stale);
    for (const id of stale) records.set(id, { at: now, record: got[id] ?? null });
    if (records.size > 2000) for (const k of [...records.keys()].slice(0, 500)) records.delete(k);
  }
  const out: Record<string, NetworkRecord> = {};
  for (const id of wanted) {
    const r = records.get(id)?.record;
    if (r) out[id] = r;
  }
  return out;
}

const DIRECTORY_TTL_MS = 30_000;
const directories = new Map<string, { at: number; agents: Promise<import('./gateway/client').DirectoryAgent[]> }>();

/** The Gateway's directory as this person sees it (never their own agents), kept for 30 seconds so paging and tab switches do not each ask the Gateway. */
function directoryFor(session: StudioSession, now = Date.now()): Promise<import('./gateway/client').DirectoryAgent[]> {
  const hit = directories.get(session.did);
  if (hit && now - hit.at < DIRECTORY_TTL_MS) return hit.agents;
  const agents = gatewayAs(session).directory();
  directories.set(session.did, { at: now, agents });
  // A failed read is not kept: the next one asks again.
  agents.catch(() => directories.delete(session.did));
  if (directories.size > 500) for (const k of [...directories.keys()].slice(0, 100)) directories.delete(k);
  return agents;
}

/** What Explore reads: the Gateway's directory, the registry's full list, Studio's own record, the network's counts and the last passport checks of other agents. */
export function exploreDeps(session?: StudioSession): import('./explore').ExploreDeps {
  const s = services();
  return {
    registry: s.registry,
    store: getStore(),
    checkedPassport: (entityId) => s.entities.cached(entityId),
    ...(session ? { networkRecords: (ids: string[]) => networkRecords(session, ids), directory: () => directoryFor(session), viewerDeveloperId: session.did } : {}),
  };
}
