/**
 * Demo inputs. Only raw data lives here; the displayed value, anomalies and
 * simulations are computed from it.
 *   - REAL: Biarritz bathing sites (data.gouv.fr) and hourly conditions (Open-Meteo)
 *   - DEMO: surf sessions generated from those real conditions (see scripts/generateSessions.js)
 */
import { readFileSync } from 'node:fs';

const readJson = (file) => JSON.parse(readFileSync(new URL(`../../data/${file}`, import.meta.url), 'utf8'));

export const bathingSites = readJson('sources/bathing-sites-biarritz.json');
export const conditions = readJson('sources/conditions-cote-des-basques-2026-11.json');
export const seedSessions = readJson('seed/sessions-cote-des-basques-2026-11.json').sessions;

export const seedResults = [
  {
    id: 'EXPO-CDB-2026-11',
    name: 'Temps d’exposition cumulé',
    description:
      'Temps total passé dans l’eau par les surfeur·euse·s à la Côte des Basques (Biarritz) en novembre 2026, hors saison de surveillance officielle des eaux de baignade.',
    spot: 'COTE DES BASQUES',
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    unit: 'minutes',
    unitSingular: 'dans l’eau',
    unitPlural: 'dans l’eau',
  },
];
