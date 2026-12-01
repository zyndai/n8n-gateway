import { json, readJson } from '@/lib/api';
import { isPreview } from '@/lib/env';
import { authenticHirePolicyRequest, decideHire, hirePolicyInput } from '@/lib/hire-policy';
import { exploreDeps, services } from '@/lib/services';
import { getStore } from '@/lib/store/server';

/** Only the Gateway can ask. The developer is taken from its authenticated n8n key. */
export async function POST(request: Request) {
  if (isPreview() || !authenticHirePolicyRequest(request.headers.get('authorization'), process.env.STUDIO_SERVICE_TOKEN)) {
    return json(401, { error: 'unauthorized' });
  }
  const input = hirePolicyInput(await readJson(request));
  if (!input) return json(400, { error: 'bad-input' });
  try {
    const decision = await decideHire(getStore().accounts, input, async () => {
      const { gateway, entities } = services();
      const scoped = gateway.as(input.developerId);
      const [records, passport] = await Promise.all([
        scoped.entityRecords([input.entityId]),
        entities.check(input.entityId, scoped),
      ]);
      if (!passport || passport.status === 'unavailable') throw new Error('Passport check unavailable');
      return { deps: exploreDeps(), network: records[input.entityId] ?? null };
    });
    return json(200, { decision });
  } catch {
    return json(503, { decision: 'trust_unavailable' });
  }
}
