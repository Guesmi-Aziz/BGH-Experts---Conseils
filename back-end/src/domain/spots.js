/** Display names for official site names (the open dataset is upper-case without accents). */
const DISPLAY = {
  'COTE DES BASQUES': 'Côte des Basques',
  'GRANDE PLAGE SUD (CASINO)': 'Grande Plage Sud (Casino)',
  'GRANDE PLAGE NORD (PALAIS)': 'Grande Plage Nord (Palais)',
};

export const spotLabel = (name) =>
  DISPLAY[name] ?? name.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (c) => c.toUpperCase());
