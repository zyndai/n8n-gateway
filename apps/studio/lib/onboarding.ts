// Sign-in, the choice of experience and the claim of a username (docs/studio/DESIGN.md §2, PRD R1-R2).
//
// Pure of Next.js and of the network clients: it takes the store and the setup dependencies, so every stage,
// reload, double click and outage can be tested. The rules it keeps:
//   - Nothing is provisioned before a choice. Developer follows the same identity steps as Guided (a handle and a
//     Zynd identity) and then goes to the portal; the n8n account is the portal's own, resumable setup.
//   - Every step writes the stage before and after it, so a reload, a double click or a restart resumes where
//     it stopped, and a repeated request returns the same owner record and handle.
//   - Studio's cookie is sealed only once an account is done (the caller seals `session`).
import type { AccountProfile, Experience, OnboardingError as OnboardingErrorCode, OnboardingResponse } from './contracts';
import { claimIdentity, prepareWorkspace, setupUser, type SetupDeps } from './setup';
import type { StudioSession } from './session-cookie';
import { toProfile, type AccountRow, type Store } from './store';

/** Who is signed in with Google, as far as onboarding needs them. */
export interface OnboardingUser {
  id: string;
  /** Google's name for them; may be empty. */
  name: string;
  email: string;
}

export const NAME_MAX = 100;

/** A failure the screen has plain words for. `profile` is where the person is now (the claimed handle, the kept name). */
export class OnboardingError extends Error {
  constructor(
    readonly code: OnboardingErrorCode,
    readonly profile?: AccountProfile,
    options?: { cause?: unknown },
  ) {
    super(code, options);
    this.name = 'OnboardingError';
  }
}

export interface OnboardingResult {
  profile: AccountProfile;
  next: OnboardingResponse['next'];
  /** Present once the account is guided and done: the caller seals Studio's cookie with it. */
  session?: StudioSession;
}

export interface OnboardingDeps {
  store: Store;
  setup: SetupDeps;
  /** Only for the log: failures name their step, never a person. */
  log?: Pick<Console, 'warn'>;
}

/** The name as stored: trimmed, control characters out, 1-100 characters. Null when nothing usable is left. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= NAME_MAX ? name : null;
}

export class Onboarding {
  private readonly chains = new Map<string, Promise<unknown>>();

  constructor(private readonly deps: OnboardingDeps) {}

  /** One action per person at a time: a double click waits for the first, then finds the work done. */
  private serial<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.chains.get(userId) ?? Promise.resolve();
    const run = previous.catch(() => undefined).then(fn);
    this.chains.set(userId, run);
    const clear = () => {
      if (this.chains.get(userId) === run) this.chains.delete(userId);
    };
    run.then(clear, clear);
    return run;
  }

  /** Where this person is. Creates their row at "choose" the first time. */
  profile(user: OnboardingUser): AccountProfile {
    return toProfile(this.deps.store.accounts.ensure(user.id));
  }

  /** The person picked Guided or Developer. Both claim a handle; Developer ends in the portal. Allowed once; repeating the same choice is a no-op that returns where they are. */
  choose(user: OnboardingUser, experience: Experience): Promise<OnboardingResult> {
    return this.serial(user.id, async () => {
      const { store, setup } = this.deps;
      const row = store.accounts.ensure(user.id);
      if (row.experience) {
        if (row.experience === experience) return this.where(user, row);
        throw new OnboardingError('already_chosen', toProfile(row));
      }

      // Ask first, read-only, whether this person already has an identity (from an earlier Studio sign-in or
      // the dashboard): they keep it, and skip the name step.
      let existing;
      try {
        existing = await setup.gateway.findDeveloper(user.id);
      } catch (err) {
        // Nothing has changed: they are still at "choose", and can try again.
        throw new OnboardingError('registry', toProfile(row), { cause: err });
      }
      store.activity.add(user.id, 'experience_selected', null, { experience });
      if (!existing) {
        const named = experience === 'developer' ? store.accounts.chooseDeveloper(user.id, cleanName(user.name)) : store.accounts.chooseGuided(user.id, cleanName(user.name));
        return { profile: toProfile(named), next: '/welcome/name' };
      }
      const adopted = store.accounts.adoptExisting(user.id, { displayName: existing.name || cleanName(user.name) || existing.handle, developerId: existing.developerId, handle: existing.handle }, experience);
      return this.finishWorkspace(user, adopted);
    });
  }

  /** The person typed the name to be called. Claims the username, then gets the workspace ready. Safe to repeat. */
  submitName(user: OnboardingUser, rawName: unknown): Promise<OnboardingResult> {
    const name = cleanName(rawName);
    if (!name) return Promise.reject(new OnboardingError('name_invalid'));
    return this.serial(user.id, async () => {
      const { store, setup } = this.deps;
      const row = store.accounts.get(user.id);
      // No choice yet: nothing is provisioned (the invariant of DESIGN §2.1).
      if (!row || !row.experience) throw new OnboardingError('wrong_stage', toProfile(row));
      if (row.stage === 'done') return this.where(user, row);

      let current = row;
      if (current.stage === 'name' || current.stage === 'claiming') {
        store.accounts.startClaim(user.id, name);
        try {
          const claimed = await claimIdentity(setup, { id: user.id, name, email: user.email });
          current = store.accounts.claimed(user.id, { developerId: claimed.did, handle: claimed.handle });
          store.activity.add(user.id, 'claim_succeeded');
        } catch (err) {
          // The registry (or the Gateway) could not be reached: back to the name step, the typed name kept.
          current = store.accounts.failClaim(user.id);
          store.activity.add(user.id, 'claim_failed');
          this.deps.log?.warn(`onboarding: claim failed: ${(err as Error).message}`);
          throw new OnboardingError('registry', toProfile(current), { cause: err });
        }
      }
      // Stage "claimed" (also when resuming after a failed workspace step): the handle is kept, only the rest is redone.
      return this.finishWorkspace(user, current);
    });
  }

  /**
   * Where a signed-in person goes (after Google, or when Studio's cookie is missing), and the session to seal when
   * they are guided and done. The only thing that may provision here is the idempotent recovery for a guided account
   * that already claimed its handle.
   */
  async resume(user: OnboardingUser): Promise<{ next: string; session?: StudioSession }> {
    const row = this.deps.store.accounts.get(user.id);
    if (!row || !row.experience) return { next: '/welcome' };
    if (row.experience === 'developer') {
      // An account from before developers had an identity: it gives its name now.
      if (row.stage === 'done' && !row.developerId) this.deps.store.accounts.reopenName(user.id);
      else if (row.stage === 'done') return { next: '/developer', session: this.developerSession(user, row) };
      return { next: '/welcome/name' };
    }
    if (row.stage !== 'done') return { next: '/welcome/name' };
    const session = await setupUser(this.deps.setup, { id: user.id, name: row.displayName ?? user.name, email: user.email });
    return { next: '/home', session: { ...session, name: row.displayName ?? session.name } };
  }

  /** A developer's session is whatever the claim stored: nothing else has to be read from the network. */
  private developerSession(user: OnboardingUser, row: AccountRow): StudioSession {
    return { uid: user.id, did: row.developerId as string, handle: row.handle as string, name: row.displayName ?? (row.handle as string), email: user.email };
  }

  /** The result for someone whose account is already past the step they asked for (a repeated click or request). */
  private where(user: OnboardingUser, row: AccountRow): Promise<OnboardingResult> | OnboardingResult {
    const profile = toProfile(row);
    if (row.experience === 'developer') {
      if (row.stage === 'done' && row.developerId && row.handle) return { profile, next: '/developer', session: this.developerSession(user, row) };
      if (row.stage === 'claimed' && row.returning) return this.finishWorkspace(user, row);
      return { profile, next: '/welcome/name' };
    }
    // Done: the stored row is the answer (same owner, same handle). No call to the Gateway is needed to repeat it.
    if (row.stage === 'done' && row.developerId && row.handle) {
      return { profile, next: '/home', session: { uid: user.id, did: row.developerId, handle: row.handle, name: row.displayName ?? row.handle, email: user.email } };
    }
    if (row.stage === 'claimed' && row.returning) return this.finishWorkspace(user, row);
    return { profile, next: '/welcome/name' };
  }

  /** Stage "claimed" -> key and credential -> "done". A failure leaves the account claimed, so "Try again" resumes here. */
  private async finishWorkspace(user: OnboardingUser, row: AccountRow): Promise<OnboardingResult> {
    const { store, setup } = this.deps;
    if (!row.developerId || !row.handle) throw new OnboardingError('workspace', toProfile(row));
    const name = row.displayName ?? row.handle;
    const session: StudioSession = { uid: user.id, did: row.developerId, handle: row.handle, name, email: user.email };
    if (row.experience === 'developer') {
      // Nothing more to prepare here: the portal sets up the n8n account itself, and shows where it stands.
      const done = store.accounts.done(user.id);
      store.activity.add(user.id, 'workspace_ready');
      return { profile: toProfile(done), next: '/developer', session };
    }
    try {
      await prepareWorkspace(setup, session);
    } catch (err) {
      store.activity.add(user.id, 'claim_failed', null, { step: 'workspace' });
      this.deps.log?.warn(`onboarding: workspace step failed: ${(err as Error).message}`);
      throw new OnboardingError('workspace', toProfile(row), { cause: err });
    }
    const done = store.accounts.done(user.id);
    store.activity.add(user.id, 'workspace_ready');
    return { profile: toProfile(done), next: '/home', session };
  }
}
