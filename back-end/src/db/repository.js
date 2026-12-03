/** SQL access only — no business rules here. Rows are mapped to API-shaped objects. */

const parse = (json) => JSON.parse(json);

const toResult = (row) =>
  row && {
    id: row.id,
    name: row.name,
    description: row.description,
    spot: row.spot,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    unit: row.unit,
    unitLabels: row.unit_singular ? { singular: row.unit_singular, plural: row.unit_plural } : undefined,
  };

const toSession = (row) => ({
  id: row.id,
  waterman: row.waterman,
  spot: row.spot,
  date: row.date,
  startTime: row.start_time,
  endTime: row.end_time,
  declaredDuration: row.declared_duration,
  waveHeight: row.wave_height,
  waterTemperature: row.water_temperature,
  submittedAt: row.submitted_at,
  origin: row.origin,
});

const toAnomaly = (row) =>
  row && {
    id: row.id,
    resultId: row.result_id,
    type: row.type,
    severity: row.severity,
    status: row.status,
    description: row.description,
    validationRule: row.validation_rule,
    explanation: row.explanation,
    affectedRecords: parse(row.affected_records),
    highlightedFields: parse(row.highlighted_fields),
    originalData: parse(row.original_data),
    proposedCorrection: { action: row.correction_action, description: row.correction_description },
    effect: parse(row.correction_effect),
    detectedAt: row.detected_at,
  };

const toDecision = (row) => ({
  id: row.id,
  anomalyId: row.anomaly_id,
  decision: row.decision,
  previousStatus: row.previous_status,
  newStatus: row.new_status,
  reason: row.reason,
  user: row.user,
  createdAt: row.created_at,
});

export function createRepository(db) {
  const q = {
    result: db.prepare('SELECT * FROM results WHERE id = ?'),
    results: db.prepare('SELECT * FROM results ORDER BY id'),
    sessionsInScope: db.prepare(
      'SELECT * FROM sessions WHERE spot = ? AND date BETWEEN ? AND ? ORDER BY date, start_time, submitted_at, id',
    ),
    allSessions: db.prepare('SELECT * FROM sessions ORDER BY submitted_at DESC, id DESC'),
    maxSessionNumber: db.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(id, 5) AS INTEGER)), 0) AS n FROM sessions"),
    insertSession: db.prepare(`
      INSERT INTO sessions (id, waterman, spot, date, start_time, end_time, declared_duration,
        wave_height, water_temperature, submitted_at, origin)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'app')`),
    session: db.prepare('SELECT * FROM sessions WHERE id = ?'),
    anomalies: db.prepare('SELECT * FROM anomalies WHERE result_id = ? ORDER BY id'),
    anomaly: db.prepare('SELECT * FROM anomalies WHERE id = ?'),
    anomalyByFingerprint: db.prepare('SELECT id FROM anomalies WHERE fingerprint = ?'),
    maxAnomalyNumber: db.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(id, 6) AS INTEGER)), 0) AS n FROM anomalies"),
    insertAnomaly: db.prepare(`
      INSERT INTO anomalies (id, result_id, fingerprint, type, severity, status, description, validation_rule,
        explanation, affected_records, highlighted_fields, original_data, correction_action,
        correction_description, correction_effect, detected_at)
      VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    refreshAnomaly: db.prepare(`
      UPDATE anomalies SET severity = ?, description = ?, validation_rule = ?, explanation = ?,
        highlighted_fields = ?, original_data = ?, correction_action = ?, correction_description = ?,
        correction_effect = ?
      WHERE id = ?`),
    setStatus: db.prepare('UPDATE anomalies SET status = ? WHERE id = ?'),
    insertDecision: db.prepare(`
      INSERT INTO decisions (id, anomaly_id, result_id, decision, previous_status, new_status, reason, user, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    nextDecisionSeq: db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM decisions'),
    history: db.prepare('SELECT * FROM decisions WHERE result_id = ? ORDER BY seq DESC'),
  };

  return {
    getResult: (id) => toResult(q.result.get(id)),
    listResults: () => q.results.all().map(toResult),

    /** Sessions that feed a result: same spot, date inside the period. */
    listSessionsFor: (result) => q.sessionsInScope.all(result.spot, result.periodStart, result.periodEnd).map(toSession),
    listSessions: () => q.allSessions.all().map(toSession),
    getSession: (id) => {
      const row = q.session.get(id);
      return row ? toSession(row) : undefined;
    },
    insertSession(s) {
      const id = `SES-${String(q.maxSessionNumber.get().n + 1).padStart(3, '0')}`;
      q.insertSession.run(id, s.waterman, s.spot, s.date, s.startTime, s.endTime, s.declaredDuration,
        s.waveHeight, s.waterTemperature, s.submittedAt);
      return id;
    },

    listAnomalies: (resultId) => q.anomalies.all(resultId).map(toAnomaly),
    getAnomaly: (id) => toAnomaly(q.anomaly.get(id)),

    /** Insert a newly detected anomaly or refresh a known one (id, status and detection date are kept). */
    upsertAnomaly(resultId, finding, detectedAt) {
      const fingerprint = `${resultId}:${finding.fingerprint}`;
      const json = JSON.stringify;
      const c = finding.correction;
      const existing = q.anomalyByFingerprint.get(fingerprint);
      if (existing) {
        q.refreshAnomaly.run(
          finding.severity, finding.description, finding.validationRule, finding.explanation,
          json(finding.highlightedFields), json(finding.originalData), c.action, c.description,
          json(c.effect), existing.id,
        );
        return existing.id;
      }
      const id = `ANOM-${String(q.maxAnomalyNumber.get().n + 1).padStart(3, '0')}`;
      q.insertAnomaly.run(
        id, resultId, fingerprint, finding.type, finding.severity, finding.description, finding.validationRule,
        finding.explanation, json(finding.affectedRecords), json(finding.highlightedFields),
        json(finding.originalData), c.action, c.description, json(c.effect), detectedAt,
      );
      return id;
    },

    setAnomalyStatus: (id, status) => q.setStatus.run(status, id),

    insertDecision(d) {
      const id = `HIST-${String(q.nextDecisionSeq.get().n).padStart(3, '0')}`;
      q.insertDecision.run(id, d.anomalyId, d.resultId, d.decision, d.previousStatus, d.newStatus, d.reason, d.user, d.createdAt);
      return id;
    },

    listHistory: (resultId) => q.history.all(resultId).map(toDecision),
  };
}
