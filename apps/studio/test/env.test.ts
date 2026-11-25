import { describe, expect, it } from 'vitest';
import { ConfigError, builderConfigured, builderEnv, creditEnv, parseDataSources, startupWarnings } from '@/lib/env';

describe('parseDataSources', () => {
  const good = { name: 'Briefpixel news', listingUrl: 'https://airnode-briefpixel.fly.dev', operation: 'listArticles', what: 'News', maxPriceUsd: '0.01', fields: 'q, limit' };
  it('reads a list and normalises the address to its root', () => {
    expect(parseDataSources(JSON.stringify([good]))).toEqual([{ ...good, listingUrl: 'https://airnode-briefpixel.fly.dev/' }]);
  });
  it('defaults the price and leaves out what is not well formed, never guessing', () => {
    const list = parseDataSources(JSON.stringify([{ ...good, maxPriceUsd: undefined }, { ...good, name: '' }, { ...good, listingUrl: 'http://insecure.example.com' }, { ...good, listingUrl: 'nope' }, { ...good, maxPriceUsd: 'free' }, { ...good, operation: '' }, 'junk', null]));
    expect(list.map((s) => s.maxPriceUsd)).toEqual(['0.05']);
  });
  it('is empty for nothing or junk', () => {
    for (const raw of [undefined, '', '  ', 'not json', '{"a":1}', '42']) expect(parseDataSources(raw)).toEqual([]);
  });
  it('keeps one slug of a shared AirnodeHub host, with a trailing slash, and compares whole URLs', () => {
    const flight = { ...good, name: 'Flight status', listingUrl: 'https://airnodes.api3.org/aerodatabox', operation: 'flightStatusOnDate' };
    expect(parseDataSources(JSON.stringify([flight]))[0]?.listingUrl).toBe('https://airnodes.api3.org/aerodatabox/');
    expect(parseDataSources(JSON.stringify([{ ...flight, listingUrl: 'https://airnodes.api3.org/aerodatabox/' }]))[0]?.listingUrl).toBe('https://airnodes.api3.org/aerodatabox/');
  });
  it('drops listings with a deeper path, a query, a fragment, a port or user info', () => {
    for (const listingUrl of ['https://airnodes.api3.org/a/b/', 'https://airnodes.api3.org/a/?x=1', 'https://airnodes.api3.org/a/#f', 'https://airnodes.api3.org:8443/a/', 'https://u@airnodes.api3.org/a/', 'https://airnodes.api3.org/A/']) {
      expect(parseDataSources(JSON.stringify([{ ...good, listingUrl }])), listingUrl).toEqual([]);
    }
  });
});

describe('builderEnv', () => {
  const env = { OPENAI_API_KEY: 'sk-test', OPENAI_MODEL: 'gpt-5', N8N_OPENAI_CREDENTIAL_ID: 'cred1' };
  it('reads the settings with defaults', () => {
    expect(builderEnv(env)).toMatchObject({ openAiApiKey: 'sk-test', openAiModel: 'gpt-5', agentModel: 'gpt-5.4-mini', openAiCredentialId: 'cred1', agentDnsUrl: 'https://zns01.zynd.ai', maxCallPriceUsd: '0.25', dataSources: [], flightStaleMinutes: 180 });
    expect(builderEnv({ ...env, FLIGHT_STALE_MINUTES: '45' }).flightStaleMinutes).toBe(45);
    expect(builderEnv({ ...env, FLIGHT_STALE_MINUTES: 'soon' }).flightStaleMinutes).toBe(180);
  });
  it('names what is missing without printing a value', () => {
    try {
      builderEnv({ OPENAI_API_KEY: 'sk-secret-value' });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      expect((e as ConfigError).missing).toEqual(['OPENAI_MODEL', 'N8N_OPENAI_CREDENTIAL_ID']);
      expect((e as Error).message).not.toContain('sk-secret-value');
    }
  });
  it('is "configured" only with every setting for sign-in and the builder', () => {
    expect(builderConfigured({})).toBe(false);
    expect(builderConfigured(env)).toBe(false); // the sign-in settings are missing too
  });
});

describe('creditEnv', () => {
  it('is off without a platform wallet', () => expect(creditEnv({})).toBeNull());
  it('reads the wallet with the test-network defaults', () => {
    expect(creditEnv({ TREASURY_PRIVATE_KEY: '0xabc' })).toMatchObject({ treasuryKey: '0xabc', rpcUrl: 'https://sepolia.base.org', chainId: 84532, decimals: 6, amountUsd: '1', maxAgents: 3, asset: '0xbeA34973e5f67F18F656A2C6070C64326C791808' });
    expect(creditEnv({ TREASURY_PRIVATE_KEY: '0xabc', STARTER_CREDIT_USD: '2', STARTER_CREDIT_MAX_AGENTS: '1', X402_RPC_URL: 'https://rpc.example.com/' })).toMatchObject({ amountUsd: '2', maxAgents: 1, rpcUrl: 'https://rpc.example.com' });
  });
});

describe('startupWarnings', () => {
  const real = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k', GATEWAY_URL: 'http://gw', SESSION_JWT_SECRET: 's'.repeat(40), STUDIO_SERVICE_TOKEN: 't',
    N8N_API_URL: 'http://n8n', N8N_API_KEY: 'k', N8N_MCP_URL: 'http://n8n/mcp', N8N_MCP_TOKEN: 't', OPENAI_API_KEY: 'sk', OPENAI_MODEL: 'm', N8N_OPENAI_CREDENTIAL_ID: 'c',
  };
  it('is quiet for a normal server and for local work', () => {
    expect(startupWarnings({ ...real, NODE_ENV: 'production' })).toEqual([]);
    expect(startupWarnings({ STUDIO_PREVIEW: '1', NODE_ENV: 'development' })).toEqual([]);
    expect(startupWarnings({})).toEqual([]);
  });
  it('warns when a production server is in preview, which makes every page public', () => {
    expect(startupWarnings({ STUDIO_PREVIEW: '1', NODE_ENV: 'production' })).toEqual([expect.stringMatching(/sample data and nobody signs in/)]);
  });
  it('warns louder when the real settings are there too: it was probably meant to be live', () => {
    const w = startupWarnings({ ...real, STUDIO_PREVIEW: 'true', NODE_ENV: 'production' });
    expect(w).toHaveLength(2);
    expect(w[1]).toMatch(/Unset STUDIO_PREVIEW/);
  });
  it('never prints a secret', () => {
    expect(JSON.stringify(startupWarnings({ ...real, STUDIO_PREVIEW: '1', NODE_ENV: 'production' }))).not.toMatch(/sk|ssss/);
  });
});
