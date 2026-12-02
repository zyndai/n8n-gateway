// Counts every answer a key gets (docs/DEVELOPER_PORTAL_PLAN.md, G4.2). Wired right after apiKeyAuth, before the rate
// limit, so the 429s are counted too. It only bumps an in-memory number when the response is done.
import type { RequestHandler } from 'express';
import type { ApiKeyUsage } from '../services/ApiKeyUsage.js';

export function createUsageCount(getUsage: () => ApiKeyUsage | undefined): RequestHandler {
  return (req, res, next) => {
    const usage = getUsage();
    const keyId = req.apiKey?.id;
    if (usage && keyId) res.once('finish', () => usage.record(keyId, res.statusCode));
    next();
  };
}
