// A developer's n8n account, set up silently the first time they need it (docs/DEVELOPER_PORTAL_PLAN.md, P1.6):
//   1. account    - an n8n member with the email they signed in with and a password Studio generates and keeps sealed;
//   2. key        - a Gateway API key named "n8n" for their own identity;
//   3. credential - a "Zynd" credential holding that key, in their own n8n project, so the Zynd nodes work at once.
// Every step is idempotent and written down as it finishes, so a failure leaves a row that "Try again" resumes.
// Nothing here is shown to the person except through the portal's own routes.
import type { GatewayClient } from './gateway/client';
import type { N8nAccounts } from './n8n/accounts';
import { N8nError } from './n8n/rest';
import { generatePassword } from './password';
import { openSecret, sealSecret, validSecretsKey } from './secrets';
import { CREDENTIAL_TYPE } from './setup';
import type { StudioSession } from './session-cookie';
import type { DeveloperN8nRow, DeveloperN8nStep, Store } from './store';
import { randomBytes } from 'node:crypto';

/** The Gateway key that backs the person's "Zynd" credential in n8n. The portal marks it as in use. */
export const N8N_KEY_NAME = 'n8n';
/** What the credential is called in the person's own n8n project. */
export const N8N_CREDENTIAL_NAME = 'Zynd';
const SECRET_PURPOSE = 'developer-n8n-password';

export interface DeveloperSetupDeps {
  store: Store;
  gateway: GatewayClient;
  n8n: N8nAccounts;
  /** STUDIO_SECRETS_KEY. */
  secretsKey: string;
  /** The Gateway address n8n should put in the credential. */
  gatewayUrlForN8n: string;
  spendCapUsd: string;
  log?: Pick<Console, 'info' | 'warn'>;
}

/** Setup could not finish. The message is safe to log; the portal shows its own plain words for the step. */
export class DeveloperSetupError extends Error {
  constructor(
    message: string,
    readonly step: DeveloperN8nStep | 'config',
    /** True when n8n is only rate limiting sign-ins: trying again in a minute is expected to work. */
    readonly busy = false,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'DeveloperSetupError';
  }
}

/** A first name n8n accepts (letters, digits, space, - and ', at most 32), from what the person is called. */
export function n8nFirstName(display: string): string {
  const cleaned = display.replace(/[^\p{L}\p{N} '-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 32).trim();
  return cleaned || 'Zynd';
}

const normalEmail = (email: string) => email.trim().toLowerCase();

const inFlight = new Map<string, Promise<DeveloperN8nRow>>();

/** One setup per person at a time: a double click, or a second tab, waits for the first and finds the work done. */
export function setupDeveloperN8n(deps: DeveloperSetupDeps, session: StudioSession): Promise<DeveloperN8nRow> {
  const running = inFlight.get(session.uid);
  if (running) return running;
  const p = run(deps, session).finally(() => inFlight.delete(session.uid));
  inFlight.set(session.uid, p);
  return p;
}

async function run(deps: DeveloperSetupDeps, session: StudioSession): Promise<DeveloperN8nRow> {
  const { store, log } = deps;
  if (!validSecretsKey(deps.secretsKey)) throw new DeveloperSetupError('STUDIO_SECRETS_KEY is not set', 'config');
  const email = normalEmail(session.email);
  if (!email) throw new DeveloperSetupError('the person has no email', 'account');

  let row = store.developerN8n.ensure(session.uid, email);
  if (row.state === 'ready' || row.state === 'linked_external') return row;
  row = store.developerN8n.update(session.uid, { state: 'pending', failed_step: null });

  const stepFailed = (step: DeveloperN8nStep, err: unknown): never => {
    store.developerN8n.update(session.uid, { state: 'failed', failed_step: step });
    store.activity.add(session.uid, 'dev_n8n_failed', null, { step });
    const busy = err instanceof N8nError && err.status === 429;
    log?.warn(`developer setup: ${step} failed: ${(err as Error).message}`);
    throw new DeveloperSetupError(`${step} step failed: ${(err as Error).message}`, step, busy, { cause: err });
  };

  // 1. The n8n account.
  let password: string | null = row.passwordEnc ? openSecret(row.passwordEnc, deps.secretsKey, SECRET_PURPOSE, session.uid) : null;
  let haveAccount = false;
  try {
    if (password) {
      // An earlier attempt got as far as storing a password. If n8n accepts it, the account exists and is ours.
      haveAccount = await deps.n8n.signIn(email, password).then(
        () => true,
        (err) => {
          if (err instanceof N8nError && err.status === 401) return false;
          throw err;
        },
      );
    }
    if (!haveAccount) {
      const invited = await deps.n8n.invite(email);
      if (!invited) {
        // The email already belongs to an n8n account we did not create. Leave it alone: no password to show.
        row = store.developerN8n.update(session.uid, { state: 'linked_external', password_enc: null, failed_step: null });
        store.activity.add(session.uid, 'dev_n8n_linked');
        return row;
      }
      password ??= generatePassword();
      // Sealed and stored before the invitation is accepted: if we stop between the two, the next attempt knows it.
      row = store.developerN8n.update(session.uid, { n8n_user_id: invited.id, password_enc: sealSecret(password, deps.secretsKey, SECRET_PURPOSE, session.uid) });
      await deps.n8n.accept(invited.token, { firstName: n8nFirstName(session.name || session.handle), lastName: 'Developer' }, password);
      row = store.developerN8n.update(session.uid, { password_set_at: new Date().toISOString() });
    }
  } catch (err) {
    if (err instanceof DeveloperSetupError) throw err;
    return stepFailed('account', err);
  }
  if (!password) return stepFailed('account', new Error('no password'));

  // 2 and 3. A key for their identity, and the credential that holds it, in their own project.
  if (!row.credentialId) {
    const api = deps.gateway.as(session.did);
    let created;
    try {
      const keys = await api.listApiKeys();
      const old = keys.find((k) => k.name === N8N_KEY_NAME && !k.revokedAt && (!k.expiresAt || Date.parse(k.expiresAt) > Date.now()));
      // A key whose plaintext we no longer hold is replaced, not piled up.
      created = old ? await api.rotateApiKey(old.id, { graceHours: 0 }) : await api.createApiKey({ name: N8N_KEY_NAME, permissions: ['search', 'call', 'complete'], spendCapUsd: deps.spendCapUsd });
      row = store.developerN8n.update(session.uid, { gateway_key_id: created.id });
    } catch (err) {
      return stepFailed('key', err);
    }
    try {
      const member = await deps.n8n.signIn(email, password);
      const cred = await deps.n8n.createCredential(member, {
        name: N8N_CREDENTIAL_NAME,
        type: CREDENTIAL_TYPE,
        data: { apiUrl: deps.gatewayUrlForN8n, apiKey: created.key, webhookSecret: randomBytes(24).toString('hex') },
      });
      row = store.developerN8n.update(session.uid, { credential_id: cred.id });
    } catch (err) {
      // Do not leave a key nobody can read.
      await api.revokeApiKey(created.id).catch((e: unknown) => log?.warn(`developer setup: could not revoke key ${created.keyPrefix}…: ${(e as Error).message}`));
      store.developerN8n.update(session.uid, { gateway_key_id: null });
      return stepFailed('credential', err);
    }
  }

  row = store.developerN8n.update(session.uid, { state: 'ready', failed_step: null });
  store.activity.add(session.uid, 'dev_n8n_ready');
  log?.info(`developer setup: ${session.did} (${session.handle}) has an n8n account and credential`);
  return row;
}

/** The password to show, or null when there is none to show (no account, one we did not create, or a sealed value that does not open). */
export function readPassword(deps: Pick<DeveloperSetupDeps, 'store' | 'secretsKey'>, userId: string): string | null {
  if (!validSecretsKey(deps.secretsKey)) return null;
  const row = deps.store.developerN8n.get(userId);
  if (!row || row.state !== 'ready' || !row.passwordEnc) return null;
  return openSecret(row.passwordEnc, deps.secretsKey, SECRET_PURPOSE, userId);
}

export class PasswordResetError extends Error {
  constructor(
    readonly reason: 'none' | 'out-of-sync' | 'busy' | 'unavailable',
    options?: { cause?: unknown },
  ) {
    super(reason, options);
    this.name = 'PasswordResetError';
  }
}

/**
 * A new password for the n8n account. Signs in with the one we hold, so it can only fail when the account was changed
 * somewhere Studio does not control (`out-of-sync`: the owner has to reset it by hand, see the runbook).
 */
export async function resetPassword(deps: DeveloperSetupDeps, userId: string): Promise<string> {
  const row = deps.store.developerN8n.get(userId);
  const current = readPassword(deps, userId);
  if (!row || !current) throw new PasswordResetError('none');
  const next = generatePassword();
  try {
    await deps.n8n.changePassword(row.email, current, next);
  } catch (err) {
    if (err instanceof N8nError && err.status === 401) throw new PasswordResetError('out-of-sync', { cause: err });
    if (err instanceof N8nError && err.status === 429) throw new PasswordResetError('busy', { cause: err });
    throw new PasswordResetError('unavailable', { cause: err });
  }
  // n8n has the new password now: store it before anything else can fail.
  deps.store.developerN8n.update(userId, { password_enc: sealSecret(next, deps.secretsKey, SECRET_PURPOSE, userId), password_set_at: new Date().toISOString() });
  deps.store.activity.add(userId, 'dev_n8n_password_reset');
  return next;
}

/**
 * Takes a developer off n8n (docs/DEVELOPER_PORTAL_PLAN.md, P1.8): deletes the n8n user with their workflows and
 * credentials, revokes the Gateway key behind their credential and forgets the row. An account Studio did not create
 * (`linked_external`) is never deleted from n8n.
 */
export async function removeDeveloperN8n(deps: Pick<DeveloperSetupDeps, 'store' | 'gateway' | 'n8n'>, session: StudioSession): Promise<void> {
  const row = deps.store.developerN8n.get(session.uid);
  if (!row) return;
  if (row.state !== 'linked_external') await deps.n8n.deleteUser(row.email);
  if (row.gatewayKeyId) await deps.gateway.as(session.did).revokeApiKey(row.gatewayKeyId).catch(() => undefined);
  deps.store.developerN8n.delete(session.uid);
  deps.store.activity.add(session.uid, 'dev_n8n_removed');
}
