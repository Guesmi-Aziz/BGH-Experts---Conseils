import {
  AlertOctagon, AlertTriangle, CheckCircle2, CircleDashed, Clock, Copy, Eye, Minus, Shuffle, XCircle,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { ANOMALY_STATUSES, ANOMALY_TYPES, DECISIONS, SEVERITIES, lookup } from '../../lib/labels';

const ICONS = { Copy, CircleDashed, Shuffle, Clock, Eye, CheckCircle2, XCircle };
const SEVERITY_ICONS = { danger: AlertOctagon, warning: AlertTriangle, neutral: Minus };

export function AnomalyStatusBadge({ status }) {
  const s = lookup(ANOMALY_STATUSES, status);
  return <Badge tone={s.tone} icon={ICONS[s.icon]}>{s.label}</Badge>;
}

export function SeverityBadge({ severity }) {
  const s = lookup(SEVERITIES, severity);
  return <Badge tone={s.tone} icon={SEVERITY_ICONS[s.tone]} className="badge--outline">{s.label}</Badge>;
}

export function AnomalyTypeLabel({ type }) {
  const t = ANOMALY_TYPES[type] ?? { label: type };
  const Icon = ICONS[t.icon];
  return (
    <span className="type-label">
      {Icon && <Icon size={15} aria-hidden="true" />}
      {t.label}
    </span>
  );
}

export function DecisionBadge({ decision }) {
  const d = lookup(DECISIONS, decision);
  return <Badge tone={d.tone}>{d.label}</Badge>;
}
