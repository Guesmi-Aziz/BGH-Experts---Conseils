import { transaction } from './connection.js';
import { seedResults, seedSessions } from './seedData.js';

/** Loads the demo inputs. With `reset`, wipes everything first (sessions added in the app, statuses, history). */
export function seedDatabase(db, { reset = false } = {}) {
  transaction(db, () => {
    if (reset) db.exec('DELETE FROM decisions; DELETE FROM anomalies; DELETE FROM sessions; DELETE FROM results;');
    if (db.prepare('SELECT COUNT(*) AS n FROM results').get().n > 0) return;

    const insertResult = db.prepare(`
      INSERT INTO results (id, name, description, spot, period_start, period_end, unit, unit_singular, unit_plural)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of seedResults) {
      insertResult.run(r.id, r.name, r.description, r.spot, r.periodStart, r.periodEnd, r.unit, r.unitSingular, r.unitPlural);
    }
    const insertSession = db.prepare(`
      INSERT INTO sessions (id, waterman, spot, date, start_time, end_time, declared_duration,
        wave_height, water_temperature, submitted_at, origin)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'demo')`);
    for (const s of seedSessions) {
      insertSession.run(s.id, s.waterman, s.spot, s.date, s.startTime, s.endTime, s.declaredDuration,
        s.waveHeight, s.waterTemperature, s.submittedAt);
    }
  });
}
