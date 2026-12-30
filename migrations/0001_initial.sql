-- L.A.P.S. SimRacing — Esquema inicial Cloudflare D1
-- Almacena inscripciones con integridad relacional/atómica y backups de CMS.

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  receipt_code TEXT NOT NULL UNIQUE,
  championship_id TEXT NOT NULL,
  pilot_name TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review',
  amount_ars INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_registrations_status
  ON registrations (status);

CREATE INDEX IF NOT EXISTS idx_registrations_created_at
  ON registrations (created_at DESC);

CREATE TABLE IF NOT EXISTS cms_backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
