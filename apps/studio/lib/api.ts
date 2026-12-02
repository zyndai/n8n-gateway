import 'server-only';
import { ConfigError, isPreview } from './env';
import { errorBody, guardWrite, readJson } from './api-guard';
import { forgetAgents } from './data';
import { getSession, getSignedInUser, isDeveloperDone, isGuidedDone, type SignedInUser } from './session';
import type { StudioSession } from './session-cookie';

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * The common start of a Studio API route: preview mode has no real backend, writes must come from Studio's own pages,
 * and the person must be signed in. Returns the session, or the response to send back.
 */
export async function apiSession(request: Request, opts: { write: boolean }): Promise<StudioSession | Response> {
  if (isPreview()) return json(403, { error: 'preview' });
  if (opts.write) {
    const g = guardWrite(request);
    if (g === 'forbidden') return json(403, { error: 'forbidden' });
    if (g === 'unsupported') return json(415, { error: 'bad-input' });
  }
  try {
    const session = await getSession();
    if (!session) return json(401, { error: 'signed-out' });
    // The mode gate (DESIGN §2.4): only a guided account that is done reaches the guided routes. A developer-mode or
    // unfinished account is refused here, whatever its cookie says.
    if (!isGuidedDone(session.uid)) return json(403, { error: 'mode' });
    // A write is about to change this person's agents: what the pages remember about them is out of date from now on.
    if (opts.write) forgetAgents(session.did);
    return session;
  } catch (err) {
    if (err instanceof ConfigError) return json(503, { error: 'not-configured' });
    throw err;
  }
}

/**
 * The start of a developer portal route (docs/DEVELOPER_PORTAL_PLAN.md): the same checks, but only a finished developer
 * account gets through. A guided account is refused here the way a developer is refused by `apiSession`.
 */
export async function apiDeveloper(request: Request, opts: { write: boolean }): Promise<StudioSession | Response> {
  if (isPreview()) return json(403, { error: 'preview' });
  if (opts.write) {
    const g = guardWrite(request);
    if (g === 'forbidden') return json(403, { error: 'forbidden' });
    if (g === 'unsupported') return json(415, { error: 'bad-input' });
  }
  try {
    const session = await getSession();
    if (!session) return json(401, { error: 'signed-out' });
    if (!isDeveloperDone(session.uid)) return json(403, { error: 'mode' });
    return session;
  } catch (err) {
    if (err instanceof ConfigError) return json(503, { error: 'not-configured' });
    throw err;
  }
}

/**
 * The start of an onboarding route: the person must be signed in with Google, but has no Studio cookie yet (they
 * are choosing, or giving their name). Writes must come from Studio's own pages.
 */
export async function apiUser(request: Request, opts: { write: boolean }): Promise<SignedInUser | Response> {
  if (isPreview()) return json(403, { error: 'preview' });
  if (opts.write) {
    const g = guardWrite(request);
    if (g === 'forbidden') return json(403, { error: 'forbidden' });
    if (g === 'unsupported') return json(415, { error: 'bad-input' });
  }
  try {
    return (await getSignedInUser()) ?? json(401, { error: 'signed-out' });
  } catch (err) {
    if (err instanceof ConfigError) return json(503, { error: 'not-configured' });
    throw err;
  }
}

/** Turns a failure into a plain response. Configuration problems read as "not switched on"; the log keeps the detail. */
export function apiFailure(err: unknown, where: string): Response {
  if (err instanceof ConfigError) {
    console.error(`${where}: ${err.message}`);
    return json(503, { error: 'not-configured' });
  }
  const { status, body } = errorBody(err);
  if (status >= 500 || status === 429) console.error(`${where}: ${(err as Error)?.message ?? String(err)}`);
  return json(status, body);
}

export { json, readJson };
