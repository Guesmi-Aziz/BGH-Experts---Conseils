import { formatNumber, formatValue } from '../../lib/format';
import { Skeleton } from '../ui/Skeleton';

/**
 * Supporting indicators, all straight from the backend except the surfer
 * count (distinct pseudonyms in the source sessions).
 */
export function KpiStrip({ result, statistics, surferCount }) {
  const corrections = result?.appliedCorrections?.length;
  const firstInput = result?.inputs?.[0];
  const items = [
    {
      key: 'sessions',
      label: 'Sessions reçues',
      value: statistics && formatNumber(statistics.totalRecords),
      sub: firstInput && `${firstInput.label} : ${formatValue(firstInput.value, firstInput.unit)}`,
    },
    {
      key: 'surfers',
      label: 'Surfeur·euse·s',
      value: surferCount !== undefined ? formatNumber(surferCount) : undefined,
      sub: 'Pseudonymes de démonstration',
    },
    {
      key: 'anomalies',
      label: 'Anomalies détectées',
      value: statistics && formatNumber(statistics.anomalies),
      sub: statistics && (statistics.pending > 0 ? `${statistics.pending} en attente de décision` : 'Toutes traitées'),
      tone: statistics?.pending > 0 ? 'warning' : undefined,
    },
    {
      key: 'corrections',
      label: 'Corrections acceptées',
      value: corrections !== undefined ? formatNumber(corrections) : undefined,
      sub: corrections ? result.appliedCorrections.join(', ') : 'Aucune pour le moment',
      tone: corrections ? 'success' : undefined,
    },
  ];

  return (
    <section className="kpis" aria-label="Indicateurs du résultat">
      {items.map((k) => (
        <div key={k.key} className={`kpi${k.tone ? ` kpi--${k.tone}` : ''}`}>
          <p className="kpi__label">{k.label}</p>
          <p className="kpi__value">{k.value ?? <Skeleton width={44} height={28} />}</p>
          <p className="kpi__sub">{k.sub ?? ' '}</p>
        </div>
      ))}
    </section>
  );
}
