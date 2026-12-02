import type { Db } from './db';

/** `pending` = being set up, `ready` = account and credential exist, `failed` = a step failed (retry), `linked_external` = the email already had an n8n account we did not create. */
export type DeveloperN8nState = 'pending' | 'ready' | 'failed' | 'linked_external';

/** The step that failed, for the log and for the screen's plain words. */
export type DeveloperN8nStep = 'account' | 'key' | 'credential';

export interface DeveloperN8nRow {
  userId: string;
  email: string;
  n8nUserId: string | null;
  /** Sealed with STUDIO_SECRETS_KEY (lib/secrets.ts). Never leaves the server except through the reveal route. */
  passwordEnc: string | null;
  credentialId: string | null;
  gatewayKeyId: string | null;
  state: DeveloperN8nState;
  failedStep: DeveloperN8nStep | null;
  passwordSetAt: string | null;
  createdAt: string;
  updatedAt: string;
}

type Raw = Record<string, string | number | null>;

const toRow = (r: Raw): DeveloperN8nRow => ({
  userId: r.user_id as string,
  email: r.email as string,
  n8nUserId: r.n8n_user_id as string | null,
  passwordEnc: r.password_enc as string | null,
  credentialId: r.credential_id as string | null,
  gatewayKeyId: r.gateway_key_id as string | null,
  state: r.state as DeveloperN8nState,
  failedStep: r.failed_step as DeveloperN8nStep | null,
  passwordSetAt: r.password_set_at as string | null,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

type Patch = Partial<Record<'email' | 'n8n_user_id' | 'password_enc' | 'credential_id' | 'gateway_key_id' | 'state' | 'failed_step' | 'password_set_at', string | null>>;

/** A developer's n8n account, as Studio set it up (docs/DEVELOPER_PORTAL_PLAN.md, P1.3). One row per signed-in developer. */
export class DeveloperN8n {
  constructor(
    private readonly db: Db,
    private readonly now: () => string,
  ) {}

  get(userId: string): DeveloperN8nRow | null {
    const r = this.db.prepare('SELECT * FROM developer_n8n WHERE user_id = ?').get(userId) as Raw | undefined;
    return r ? toRow(r) : null;
  }

  /** The row for this person, created `pending` on first sight. */
  ensure(userId: string, email: string): DeveloperN8nRow {
    const t = this.now();
    this.db.prepare('INSERT OR IGNORE INTO developer_n8n (user_id, email, state, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(userId, email, 'pending', t, t);
    return this.get(userId) as DeveloperN8nRow;
  }

  update(userId: string, set: Patch): DeveloperN8nRow {
    const keys = Object.keys(set) as (keyof Patch)[];
    if (keys.length > 0) {
      this.db.prepare(`UPDATE developer_n8n SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE user_id = ?`).run(...keys.map((k) => set[k] ?? null), this.now(), userId);
    }
    return this.get(userId) as DeveloperN8nRow;
  }

  delete(userId: string): void {
    this.db.prepare('DELETE FROM developer_n8n WHERE user_id = ?').run(userId);
  }

  /** Counts for `npm run metrics`. */
  counts(): Record<DeveloperN8nState, number> {
    const out: Record<DeveloperN8nState, number> = { pending: 0, ready: 0, failed: 0, linked_external: 0 };
    for (const r of this.db.prepare('SELECT state, COUNT(*) AS n FROM developer_n8n GROUP BY state').all() as { state: DeveloperN8nState; n: number }[]) out[r.state] = Number(r.n);
    return out;
  }
}
