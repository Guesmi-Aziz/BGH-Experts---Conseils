/** Display vocabulary (FR). Pure presentation: maps backend codes to labels/tones. */

export const ANOMALY_TYPES = {
  DUPLICATE: { label: 'Doublon', icon: 'Copy' },
  MISSING_DATA: { label: 'Donnée manquante', icon: 'CircleDashed' },
  INCONSISTENT_DATA: { label: 'Incohérence', icon: 'Shuffle' },
};

export const SEVERITIES = {
  HIGH: { label: 'Critique', tone: 'danger', rank: 3 },
  MEDIUM: { label: 'Moyenne', tone: 'warning', rank: 2 },
  LOW: { label: 'Faible', tone: 'neutral', rank: 1 },
};

export const ANOMALY_STATUSES = {
  PENDING: { label: 'En attente', tone: 'warning', icon: 'Clock' },
  NEEDS_REVIEW: { label: 'À vérifier', tone: 'review', icon: 'Eye' },
  ACCEPTED: { label: 'Correction acceptée', tone: 'success', icon: 'CheckCircle2' },
  REJECTED: { label: 'Rejetée', tone: 'neutral', icon: 'XCircle' },
};

export const DECISIONS = {
  ACCEPT: { label: 'Correction acceptée', tone: 'success' },
  REVIEW: { label: 'Laissée à vérifier', tone: 'review' },
  REJECT: { label: 'Correction rejetée', tone: 'neutral' },
};

export const RECORD_STATUSES = {
  CONFIRMED: 'Confirmée',
  CANCELLED: 'Annulée',
  PENDING: 'En attente',
};

/** Column labels for source records. Unknown keys fall back to the raw key. */
export const RECORD_FIELDS = {
  id: 'Enregistrement',
  reservationId: 'Réservation',
  date: 'Date',
  status: 'Statut',
  cancelledAt: 'Annulée le',
};

export const lookup = (table, code) => table[code] ?? { label: code ?? '—', tone: 'neutral' };
