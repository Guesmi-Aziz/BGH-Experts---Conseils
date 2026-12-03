import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA_VERSION = 2; // 1 = reservations prototype, 2 = surf sessions

const SCHEMA = `
-- A displayed result that can be verified (here: exposure time at a spot over a period).
CREATE TABLE IF NOT EXISTS results (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  description      TEXT,
  spot             TEXT NOT NULL,
  period_start     TEXT NOT NULL,   -- YYYY-MM-DD, inclusive
  period_end       TEXT NOT NULL,   -- YYYY-MM-DD, inclusive
  unit             TEXT NOT NULL,
  unit_singular    TEXT,
  unit_plural      TEXT
);

-- Surf sessions logged in the app. Never updated by Data Detective: corrections
-- are applied at calculation time from accepted decisions.
CREATE TABLE IF NOT EXISTS sessions (
  id                 TEXT PRIMARY KEY,
  waterman           TEXT,
  spot               TEXT NOT NULL,
  date               TEXT,
  start_time         TEXT,
  end_time           TEXT,
  declared_duration  TEXT,            -- "hh:mm", as typed by the surfer
  wave_height        REAL,            -- real conditions at start (Open-Meteo)
  water_temperature  REAL,
  submitted_at       TEXT NOT NULL,
  origin             TEXT NOT NULL DEFAULT 'app'   -- 'demo' (seed) or 'app'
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
  affected_records       TEXT NOT NULL,  -- JSON array of session ids
  highlighted_fields     TEXT NOT NULL,  -- JSON array of field names
  original_data          TEXT NOT NULL,  -- JSON object
  correction_action      TEXT NOT NULL,
  correction_description TEXT NOT NULL,
  correction_effect      TEXT NOT NULL,  -- JSON { exclude: [ids], overrides: { id: minutes } }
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
  // A database from an older prototype is rebuilt rather than half-migrated.
  if (db.prepare('PRAGMA user_version').get().user_version !== SCHEMA_VERSION) {
    db.exec(`PRAGMA foreign_keys = OFF;
      DROP TABLE IF EXISTS decisions; DROP TABLE IF EXISTS anomalies;
      DROP TABLE IF EXISTS records; DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS results;
      PRAGMA foreign_keys = ON;`);
    db.exec(SCHEMA);
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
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
