import { RULES } from './rules.js';

/**
 * Runs every rule on the records and returns findings with a stable
 * fingerprint (type + sorted affected records) used to match them with
 * already-stored anomalies across restarts.
 */
export function detectAnomalies(records, rules = RULES) {
  return rules.flatMap((rule) =>
    rule.detect(records).map((finding) => ({
      ...finding,
      type: rule.type,
      validationRule: rule.validationRule,
      fingerprint: `${rule.type}:${[...finding.affectedRecords].sort().join(',')}`,
    })),
  );
}
