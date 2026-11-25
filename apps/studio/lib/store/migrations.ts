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
];
