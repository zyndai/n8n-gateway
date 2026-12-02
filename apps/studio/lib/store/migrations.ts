// Studio's own database (docs/studio/DESIGN.md §3). Ordered SQL, one transaction each, the version kept in
// `PRAGMA user_version`. Never edit a released entry: add a new one at the end.
export const MIGRATIONS: string[] = [
  // v1
  `
CREATE TABLE account (
  user_id       TEXT PRIMARY KEY,
  experience    TEXT CHECK (experience IN ('guided','developer')),
  stage         TEXT NOT NULL DEFAULT 'choose' CHECK (stage IN ('choose','name','claiming','claimed','done')),
  display_name  TEXT,
  developer_id  TEXT,
  handle        TEXT,
  returning_user INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE identity_check (
  user_id       TEXT NOT NULL,
  subject_type  TEXT NOT NULL CHECK (subject_type IN ('owner','agent')),
  subject_id    TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('verified','failed','unavailable')),
  reason        TEXT,
  checks        TEXT NOT NULL,
  result        TEXT NOT NULL,
  checked_at    TEXT NOT NULL,
  PRIMARY KEY (user_id, subject_type, subject_id)
);

CREATE TABLE assistant (
  listing_id    TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  reads         TEXT,
  rule          TEXT,
  asks_before   TEXT,
  updated_at    TEXT NOT NULL
);
CREATE INDEX assistant_user ON assistant (user_id);

CREATE TABLE inbox_item (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  listing_id    TEXT NOT NULL,
  run_id        TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('review','held')),
  state         TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','approved','dismissed')),
  title         TEXT NOT NULL,
  reason        TEXT NOT NULL,
  draft         TEXT NOT NULL,
  receipts      TEXT NOT NULL,
  assistant_name TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  resolved_at   TEXT,
  UNIQUE (user_id, run_id)
);
CREATE INDEX inbox_open ON inbox_item (user_id, state, created_at DESC);

CREATE TABLE activity (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       TEXT NOT NULL,
  type          TEXT NOT NULL,
  listing_id    TEXT,
  at            TEXT NOT NULL,
  props         TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX activity_recent ON activity (user_id, at DESC);

CREATE TABLE run_request (
  user_id       TEXT NOT NULL,
  idem_key      TEXT NOT NULL,
  listing_id    TEXT NOT NULL,
  run_id        TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  finished_at   TEXT,
  PRIMARY KEY (user_id, idem_key)
);
`,
  // v2 (studio demo, phase 1): who approved a review item, and what a run cost (for the daily allowance and the money map).
  `
ALTER TABLE inbox_item  ADD COLUMN approved_by TEXT;
ALTER TABLE run_request ADD COLUMN cost_micros INTEGER;
-- Which network ID an assistant was published under, so Explore can say who made it (C6).
ALTER TABLE assistant   ADD COLUMN entity_id TEXT;
CREATE INDEX assistant_entity ON assistant (entity_id);
`,
  // v3 (studio demo, phase 2): what an assistant may do for a person (mandate), the person's notebook, staged trust factors,
  // and the one rule about trust.
  `
CREATE TABLE mandate (
  user_id          TEXT NOT NULL,
  listing_id       TEXT NOT NULL,
  target_entity    TEXT NOT NULL,
  daily_cap_micros INTEGER NOT NULL,
  pages            TEXT NOT NULL DEFAULT '[]',
  state            TEXT NOT NULL DEFAULT 'active'
    CHECK (state IN ('active','paused','revoked')),
  signed_at        TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  PRIMARY KEY (user_id, listing_id)
);

CREATE TABLE memory_fact (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  page       TEXT NOT NULL
    CHECK (page IN ('about','rules','decisions','suppliers')),
  text       TEXT NOT NULL,
  source     TEXT NOT NULL,
  state      TEXT NOT NULL
    CHECK (state IN ('proposed','saved','forgotten')),
  demo       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX memory_user ON memory_fact (user_id, state, page);

CREATE TABLE trust_seed (
  entity_id TEXT PRIMARY KEY,
  factors   TEXT NOT NULL,
  demo      INTEGER NOT NULL DEFAULT 1
);

-- The lowest trust score the person will use an assistant at (null: no rule).
ALTER TABLE account ADD COLUMN min_trust INTEGER;
`,
  // v4 (studio demo, phase 3): what Studio itself has seen agents do and what people reported (C19, replaces the staged
  // `trust_seed`, which stays in place unused), and the signed approval and its proof pack (C21).
  `
-- One row per agent per run that Studio read. role 'hired': someone's assistant hired it (ok = it answered). role 'ran':
-- it was the assistant that answered, so only its facts count. The sealed counts say how many of the facts it showed carried
-- a seal Studio could re-check.
CREATE TABLE trust_record (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_id    TEXT NOT NULL,
  role         TEXT NOT NULL CHECK (role IN ('hired','ran')),
  user_id      TEXT NOT NULL,
  run_id       TEXT NOT NULL,
  ok           INTEGER NOT NULL,
  facts_total  INTEGER NOT NULL DEFAULT 0,
  facts_sealed INTEGER NOT NULL DEFAULT 0,
  at           TEXT NOT NULL,
  UNIQUE (role, user_id, run_id, entity_id)
);
CREATE INDEX trust_record_entity ON trust_record (entity_id, role);

-- A problem a person reported with an answer. One per person per run per agent.
CREATE TABLE dispute (
  id         TEXT PRIMARY KEY,
  entity_id  TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  run_id     TEXT NOT NULL,
  at         TEXT NOT NULL,
  UNIQUE (user_id, run_id, entity_id)
);
CREATE INDEX dispute_entity ON dispute (entity_id);

-- The sealed sources an answer used (server only), and, once approved, the exact proof body that was hashed and signed.
ALTER TABLE inbox_item ADD COLUMN proof_sources TEXT;
ALTER TABLE inbox_item ADD COLUMN proof_body TEXT;
ALTER TABLE inbox_item ADD COLUMN signed TEXT;
`,
  // v5: resolve the account behind a Gateway hire-policy request.
  `
CREATE INDEX account_developer ON account (developer_id);
`,
  // v6: a developer's n8n account (docs/DEVELOPER_PORTAL_PLAN.md, P1.3). `password_enc` is sealed with STUDIO_SECRETS_KEY.
  `
CREATE TABLE developer_n8n (
  user_id          TEXT PRIMARY KEY,
  email            TEXT NOT NULL,
  n8n_user_id      TEXT,
  password_enc     TEXT,
  credential_id    TEXT,
  gateway_key_id   TEXT,
  state            TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','ready','failed','linked_external')),
  failed_step      TEXT,
  password_set_at  TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
`,
];
