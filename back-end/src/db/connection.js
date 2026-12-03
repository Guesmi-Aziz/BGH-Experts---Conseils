import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS results (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  description      TEXT,
  unit             TEXT NOT NULL,
  unit_singular    TEXT,
  unit_plural      TEXT,
  total_places     INTEGER NOT NULL,
  calculated_at    TEXT NOT NULL
);

-- Source data. Never updated by the application: corrections are applied at
-- calculation time from accepted decisions, so the original evidence is kept.
CREATE TABLE IF NOT EXISTS records (
  id               TEXT PRIMARY KEY,
  result_id        TEXT NOT NULL REFERENCES results(id),
  position         INTEGER NOT NULL,
  reservation_id   TEXT,
  date             TEXT,
  status           TEXT,
  cancelled_at     TEXT
);

CREATE TABLE IF NOT EXISTS anomalies (
  id                     TEXT PRIMARY KEY,
  result_id              TEXT NOT NULL REFERENCES results(id),
  fingerprint            TEXT NOT NULL UNIQUE,
  type                   TEXT NOT NULL,
  severity               TEXT NOT NULL,
  status                 TEXT NOT NULL DEFAULT 'PENDING',
  description            TEXT NOT NULL,
  validation_rule        TEXT NOT NULL,
  explanation            TEXT,
  affected_records       TEXT NOT NULL,  -- JSON array of record ids
  highlighted_fields     TEXT NOT NULL,  -- JSON array of field names
  original_data          TEXT NOT NULL,  -- JSON object
  correction_action      TEXT NOT NULL,
  correction_description TEXT NOT NULL,
  excluded_record_ids    TEXT NOT NULL,  -- JSON array: records the correction removes from the calculation
  detected_at            TEXT NOT NULL
);

-- Append-only audit log.
CREATE TABLE IF NOT EXISTS decisions (
  seq              INTEGER PRIMARY KEY AUTOINCREMENT,
  id               TEXT NOT NULL UNIQUE,
  anomaly_id       TEXT NOT NULL REFERENCES anomalies(id),
  result_id        TEXT NOT NULL REFERENCES results(id),
  decision         TEXT NOT NULL,
  previous_status  TEXT NOT NULL,
  new_status       TEXT NOT NULL,
  reason           TEXT NOT NULL,
  user             TEXT NOT NULL,
  created_at       TEXT NOT NULL
);
`;

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return db;
}

/** Runs `fn` inside a transaction (node:sqlite has no helper for it). */
export function transaction(db, fn) {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
