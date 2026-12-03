/**
 * The surf app's own session logging (the national subject). Data Detective
 * reads these same sessions: a session sent twice here shows up as an anomaly.
 */
import { bathingSites, conditions } from './db/seedData.js';
import { isHHMM, minutesBetween } from './domain/time.js';
import { spotLabel } from './domain/spots.js';
import { badRequest } from './errors.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Real conditions (Open-Meteo snapshot) at the start hour, when available. */
function conditionsAt(spot, date, startTime) {
  if (spot !== conditions.site || !date || !isHHMM(startTime)) return {};
  const hour = `${date}T${startTime.slice(0, 2).padStart(2, '0')}:00`;
  const h = conditions.hourly.find((x) => x.time === hour);
  return h ? { waveHeight: h.waveHeight, waterTemperature: h.waterTemperature } : {};
}

export function createSessionService(repo, { onSessionAdded }) {
  return {
    listSpots() {
      return {
        spots: bathingSites.sites.map((s) => ({
          name: s.name,
          label: spotLabel(s.name),
          commune: s.commune,
          latitude: s.latitude,
          longitude: s.longitude,
          officialQuality: s.officialQuality,
          hasConditions: s.name === conditions.site,
        })),
        source: { name: bathingSites.source, publisher: bathingSites.publisher, license: bathingSites.license, url: bathingSites.url, note: bathingSites.note },
      };
    },

    getConditions(date) {
      if (!date || !DATE.test(date)) throw badRequest('Paramètre date attendu au format AAAA-MM-JJ.');
      return {
        spot: conditions.site,
        date,
        hourly: conditions.hourly.filter((h) => h.time.startsWith(date)),
        units: conditions.units,
        source: { name: conditions.source, license: conditions.license, url: conditions.url },
      };
    },

    listSessions() {
      return { sessions: repo.listSessions() };
    },

    /**
     * Records a session as sent by the app. End time and duration may be left
     * empty (the surfer can complete them later) — Data Detective will flag it.
     * Identical sessions are accepted, as a real sync retry would be.
     */
    addSession(body = {}) {
      const s = {
        waterman: text(body.waterman, 60),
        spot: text(body.spot, 120),
        date: text(body.date, 10),
        startTime: text(body.startTime, 5),
        endTime: text(body.endTime, 5),
        declaredDuration: text(body.declaredDuration, 5),
      };
      const errors = [];
      if (!s.waterman) errors.push('le pseudo du surfeur·euse');
      if (!s.spot || !bathingSites.sites.some((x) => x.name === s.spot)) errors.push('un spot valide');
      if (!s.date || !DATE.test(s.date) || Number.isNaN(Date.parse(s.date))) errors.push('une date (AAAA-MM-JJ)');
      if (!isHHMM(s.startTime)) errors.push('une heure de début (hh:mm)');
      if (s.endTime && !isHHMM(s.endTime)) errors.push('une heure de fin au format hh:mm');
      if (s.declaredDuration && !isHHMM(s.declaredDuration)) errors.push('une durée au format hh:mm');
      if (errors.length) throw badRequest(`Session invalide : merci d’indiquer ${errors.join(', ')}.`);

      const session = { ...s, ...conditionsAt(s.spot, s.date, s.startTime), submittedAt: new Date().toISOString() };
      const id = repo.insertSession({ waveHeight: null, waterTemperature: null, ...session });
      onSessionAdded();
      const saved = repo.getSession(id);
      return { session: saved, durationFromTimes: minutesBetween(saved.startTime, saved.endTime) };
    },
  };
}
