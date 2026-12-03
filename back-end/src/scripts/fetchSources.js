/**
 * Downloads the real open data used by the demo and saves it in data/sources/
 * (committed, so the app works offline). Run again only to refresh.
 *
 *   - Official bathing sites of Biarritz — data.gouv.fr "Qualité des sites de baignade"
 *     (published by TACCT, Licence Ouverte 2.0)
 *   - Hourly marine + weather conditions at Côte des Basques for November 2026 —
 *     Open-Meteo (CC BY 4.0)
 */
import { writeFileSync } from 'node:fs';

const OUT = new URL('../../data/sources/', import.meta.url);
const QSB_DATASET = 'https://www.data.gouv.fr/datasets/qualite-des-sites-de-baignade-1/';
const QSB_CSV = 'https://static.data.gouv.fr/resources/qualite-des-sites-de-baignade-1/20260709-081710/qualite-sites-baignade.csv';
const PERIOD = { start: '2026-11-01', end: '2026-11-30' };

async function getText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} on ${url}`);
  return res.text();
}

async function fetchBathingSites() {
  const [header, ...lines] = (await getText(QSB_CSV)).trim().split('\n');
  const cols = header.split(';');
  const rows = lines.map((l) => Object.fromEntries(l.split(';').map((v, i) => [cols[i], v])));
  const sites = rows
    .filter((r) => r.code_geographique === '64122') // Biarritz
    .map((r) => ({
      name: r.nom_site,
      commune: r.libelle_geographique,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      waterType: r.type_eau_norm,
      officialQuality: r.qualite,
    }));
  return {
    source: 'Qualité des sites de baignade (data.gouv.fr)',
    publisher: 'TACCT',
    license: 'Licence Ouverte 2.0',
    url: QSB_DATASET,
    note: 'Classement officiel de la saison balnéaire (prélèvements estivaux), pas une mesure de novembre.',
    fetchedAt: new Date().toISOString(),
    sites,
  };
}

async function fetchConditions(site) {
  const common = `latitude=${site.latitude}&longitude=${site.longitude}&start_date=${PERIOD.start}&end_date=${PERIOD.end}&timezone=Europe%2FParis`;
  const marineUrl = `https://marine-api.open-meteo.com/v1/marine?${common}&hourly=wave_height,wave_period,swell_wave_height,sea_surface_temperature`;
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?${common}&hourly=temperature_2m,wind_speed_10m,precipitation`;
  const [marine, weather] = await Promise.all([getText(marineUrl), getText(weatherUrl)].map((p) => p.then(JSON.parse)));
  const hourly = marine.hourly.time.map((time, i) => ({
    time,
    waveHeight: marine.hourly.wave_height[i],
    wavePeriod: marine.hourly.wave_period[i],
    swellHeight: marine.hourly.swell_wave_height[i],
    waterTemperature: marine.hourly.sea_surface_temperature[i],
    airTemperature: weather.hourly.temperature_2m[i],
    windSpeed: weather.hourly.wind_speed_10m[i],
    precipitation: weather.hourly.precipitation[i],
  }));
  return {
    source: 'Open-Meteo Marine Weather API + Weather API',
    license: 'CC BY 4.0',
    url: 'https://open-meteo.com/',
    site: site.name,
    requested: { latitude: site.latitude, longitude: site.longitude },
    // The marine model snaps to its nearest offshore grid cell.
    marineGridPoint: { latitude: marine.latitude, longitude: marine.longitude },
    timezone: marine.timezone,
    period: PERIOD,
    fetchedAt: new Date().toISOString(),
    units: { waveHeight: 'm', wavePeriod: 's', swellHeight: 'm', waterTemperature: '°C', airTemperature: '°C', windSpeed: 'km/h', precipitation: 'mm' },
    hourly,
  };
}

const bathing = await fetchBathingSites();
writeFileSync(new URL('bathing-sites-biarritz.json', OUT), JSON.stringify(bathing, null, 2) + '\n');
const spot = bathing.sites.find((s) => s.name === 'COTE DES BASQUES');
const conditions = await fetchConditions(spot);
writeFileSync(new URL('conditions-cote-des-basques-2026-11.json', OUT), JSON.stringify(conditions) + '\n');
const nulls = conditions.hourly.filter((h) => h.waveHeight === null).length;
console.log(`${bathing.sites.length} sites de Biarritz, ${conditions.hourly.length} heures de conditions (${nulls} sans hauteur de vagues).`);
