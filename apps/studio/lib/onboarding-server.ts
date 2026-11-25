import 'server-only';
import { studioEnv } from './env';
import { createGatewayClient } from './gateway/client';
import { N8nMcp } from './n8n/mcp';
import { createCredential } from './n8n/rest';
import { Onboarding } from './onboarding';
import type { SetupDeps } from './setup';
import { getStore } from './store/server';

/** What the silent workspace setup needs, built from the environment when first used (never at import). */
export function setupDeps(): SetupDeps {
  const env = studioEnv();
  const gateway = createGatewayClient({ baseUrl: env.gatewayUrl, sessionSecret: env.sessionJwtSecret, serviceToken: env.serviceToken });
  const mcp = new N8nMcp({ url: env.n8nMcpUrl, token: env.n8nMcpToken });
  return {
    gateway,
    n8n: {
      findCredentials: (type, name) => mcp.findCredentials(type, name),
      createCredential: (body) => createCredential({ apiUrl: env.n8nApiUrl, apiKey: env.n8nApiKey }, body),
    },
    gatewayUrlForN8n: env.gatewayUrlForN8n,
    spendCapUsd: env.agentKeySpendCapUsd,
    log: console,
  };
}

let service: Onboarding | undefined;

/** The one onboarding service of this process. */
export function onboarding(): Onboarding {
  service ??= new Onboarding({ store: getStore(), setup: setupDeps(), log: console });
  return service;
}
