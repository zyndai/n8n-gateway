import type { Invited, MemberSession, N8nAccounts } from '@/lib/n8n/accounts';
import { N8nError } from '@/lib/n8n/rest';

interface Member {
  id: string;
  email: string;
  password: string | null;
  pending: boolean;
  token: string | null;
  credentials: { id: string; name: string; type: string; data: Record<string, string> }[];
}

/** An in-memory stand-in for the accounts on n8n: same rules as the real one where Phase 0 measured them. */
export class FakeN8nAccounts implements N8nAccounts {
  members = new Map<string, Member>();
  /** Emails that already have an account we did not create (the owner, or someone who signed up another way). */
  external = new Set<string>(['owner@example.test']);
  calls: string[] = [];
  failNext: Partial<Record<'invite' | 'accept' | 'signIn' | 'createCredential' | 'changePassword' | 'deleteUser', N8nError>> = {};
  private n = 0;

  private maybeFail(op: keyof FakeN8nAccounts['failNext']): void {
    const err = this.failNext[op];
    if (err) {
      delete this.failNext[op];
      throw err;
    }
  }

  async invite(email: string): Promise<Invited | null> {
    this.calls.push(`invite ${email}`);
    this.maybeFail('invite');
    if (this.external.has(email)) return null;
    const existing = this.members.get(email);
    if (existing && !existing.pending) return null;
    const m = existing ?? { id: `n8n-user-${++this.n}`, email, password: null, pending: true, token: null, credentials: [] };
    m.token = `token-${++this.n}`;
    this.members.set(email, m);
    return { id: m.id, token: m.token };
  }

  async accept(token: string, _name: { firstName: string; lastName: string }, password: string): Promise<void> {
    this.calls.push('accept');
    this.maybeFail('accept');
    const m = [...this.members.values()].find((x) => x.token === token);
    if (!m || !m.pending) throw new N8nError('invalid token', 400);
    m.password = password;
    m.pending = false;
    m.token = null;
  }

  async signIn(email: string, password: string): Promise<MemberSession> {
    this.calls.push('signIn');
    this.maybeFail('signIn');
    const m = this.members.get(email);
    if (!m || m.pending || m.password !== password) throw new N8nError('n8n did not accept the sign-in', 401);
    return { cookie: `cookie-${m.id}` };
  }

  async createCredential(session: MemberSession, body: { name: string; type: string; data: Record<string, string> }): Promise<{ id: string }> {
    this.calls.push('createCredential');
    this.maybeFail('createCredential');
    const m = [...this.members.values()].find((x) => `cookie-${x.id}` === session.cookie);
    if (!m) throw new N8nError('Unauthorized', 401);
    const id = `cred-${++this.n}`;
    m.credentials.push({ id, ...body });
    return { id };
  }

  async changePassword(email: string, current: string, next: string): Promise<void> {
    this.calls.push('changePassword');
    this.maybeFail('changePassword');
    await this.signIn(email, current);
    (this.members.get(email) as Member).password = next;
  }

  async findUser(email: string) {
    const m = this.members.get(email);
    return m ? { id: m.id, pending: m.pending } : null;
  }

  async deleteUser(email: string): Promise<void> {
    this.calls.push(`deleteUser ${email}`);
    this.maybeFail('deleteUser');
    this.members.delete(email);
  }
}
