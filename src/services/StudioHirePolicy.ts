import { createHmac } from 'node:crypto';

export type HireDecision = 'allowed' | 'below_trust' | 'trust_unavailable';

/** Studio owns the settings and the score. A missing or invalid verdict never permits a hire. */
export class StudioHirePolicy {
  constructor(
    private readonly origin: string | undefined,
    private readonly serviceToken: string | undefined,
    private readonly fetchImpl = fetch,
  ) {}

  async check(developerId: string, entityId: string): Promise<HireDecision> {
    if (!this.origin || !this.serviceToken || this.serviceToken.length < 32) return 'trust_unavailable';
    try {
      const url = new URL('/api/internal/hire-policy', this.origin);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return 'trust_unavailable';
      // A credential scoped to this direction and route. Never send the provisioning bearer token back to Studio.
      const token = createHmac('sha256', this.serviceToken).update('zynd-studio-hire-policy-v1').digest('hex');
      const res = await this.fetchImpl(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ developerId, entityId }),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return 'trust_unavailable';
      const verdict: unknown = (await res.json())?.decision;
      if (verdict === 'allowed' || verdict === 'below_trust') return verdict;
    } catch {
      // A network or protocol failure leaves the policy unknown.
    }
    return 'trust_unavailable';
  }
}
