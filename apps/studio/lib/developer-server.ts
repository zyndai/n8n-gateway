import 'server-only';
// What the developer portal's server side needs: the Gateway, n8n's accounts and Studio's store. Built from the
// environment when first used (never at import). It does not use `services()`, which belongs to the guided builder
// and wants OpenAI settings a developer portal has no use for.
import { developerEnv, studioEnv } from './env';
import { createGatewayClient, type DeveloperApi, type GatewayClient } from './gateway/client';
import { type DeveloperSetupDeps } from './developer-setup';
import { createN8nAccounts } from './n8n/accounts';
import type { StudioSession } from './session-cookie';
import { getStore } from './store/server';

let gateway: GatewayClient | undefined;
let setup: DeveloperSetupDeps | undefined;

function gatewayClient(): GatewayClient {
  if (!gateway) {
    const env = studioEnv();
    gateway = createGatewayClient({ baseUrl: env.gatewayUrl, sessionSecret: env.sessionJwtSecret, serviceToken: env.serviceToken });
  }
  return gateway;
}

/** The Gateway scoped to one signed-in developer. */
export function devApi(session: StudioSession): DeveloperApi {
  return gatewayClient().as(session.did);
}

/** Everything the n8n account setup needs. */
export function developerSetupDeps(): DeveloperSetupDeps {
  if (!setup) {
    const env = studioEnv();
    const dev = developerEnv();
    setup = {
      store: getStore(),
      gateway: gatewayClient(),
      n8n: createN8nAccounts({ baseUrl: env.n8nApiUrl, apiKey: env.n8nApiKey }),
      secretsKey: dev.secretsKey,
      gatewayUrlForN8n: env.gatewayUrlForN8n,
      spendCapUsd: env.agentKeySpendCapUsd,
      log: console,
    };
  }
  return setup;
}
