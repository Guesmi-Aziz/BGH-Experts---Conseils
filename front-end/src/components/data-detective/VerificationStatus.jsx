import { CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import { Badge } from '../ui/Badge';

const STATUSES = {
  VERIFIED: { label: 'Vérifié', tone: 'success', icon: CheckCircle2 },
  TO_VERIFY: { label: 'À vérifier', tone: 'warning', icon: ShieldAlert },
  UNKNOWN: { label: 'Statut inconnu', tone: 'neutral', icon: HelpCircle },
};

/**
 * Uses `result.verificationStatus` when the backend provides it; otherwise
 * derives a display status from the backend statistics (pending anomalies).
 */
export function getVerificationStatus(result, statistics) {
  if (result?.verificationStatus && STATUSES[result.verificationStatus]) return result.verificationStatus;
  if (!statistics) return 'UNKNOWN';
  return statistics.pending > 0 ? 'TO_VERIFY' : 'VERIFIED';
}

export function VerificationStatus({ result, statistics, size }) {
  const s = STATUSES[getVerificationStatus(result, statistics)];
  return (
    <Badge tone={s.tone} icon={s.icon} className={size === 'lg' ? 'badge--lg' : ''}>
      {s.label}
    </Badge>
  );
}
