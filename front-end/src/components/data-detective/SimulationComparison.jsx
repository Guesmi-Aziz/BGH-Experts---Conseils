import { ArrowRight, FlaskConical, Info, Play, RotateCw } from 'lucide-react';
import { formatValue, unitLabel, withUnit } from '../../lib/format';
import { ErrorState } from '../ui/States';
import { Skeleton } from '../ui/Skeleton';

const trend = (d) => (typeof d !== 'number' || d === 0 ? 'flat' : d > 0 ? 'up' : 'down');

export function SimulationComparison({ result, simulation, loading, error, onRun, accepted }) {
  const hasRun = Boolean(simulation);
  const unitOf = simulation?.unit ?? result?.unit;

  return (
    <section className="card panel simulation" aria-labelledby="sim-title" aria-busy={loading}>
      <div className="panel__head">
        <div>
          <h2 id="sim-title" className="panel__title">
            <FlaskConical size={18} aria-hidden="true" /> Simulation avant / après
          </h2>
          <p className="panel__subtitle">
            Rejouez le calcul avec la correction proposée, sans rien modifier.
          </p>
        </div>
        <button type="button" className="btn btn--info" onClick={onRun} disabled={loading}>
          {hasRun ? <RotateCw size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {loading ? 'Simulation en cours…' : hasRun ? 'Relancer la simulation' : 'Simuler la correction'}
        </button>
      </div>

      {error && <ErrorState error={error} onRetry={onRun} title="La simulation a échoué" />}

      {!error && !hasRun && !loading && (
        <div className="sim-placeholder">
          <Info size={18} aria-hidden="true" />
          Lancez la simulation pour comparer le résultat initial au résultat estimé après correction.
        </div>
      )}

      {loading && !hasRun && (
        <div className="sim-grid">
          <Skeleton height={130} radius={14} />
          <Skeleton height={130} radius={14} />
        </div>
      )}

      {hasRun && !error && (
        <div className={loading ? 'is-refreshing' : undefined}>
          <div className="sim-grid">
            <div className="sim-card sim-card--original">
              <p className="sim-card__label">Résultat initial</p>
              <p className="sim-card__value">{formatValue(simulation.originalValue, unitOf)}</p>
              <p className="sim-card__unit">{unitLabel(result, simulation.originalValue)}</p>
              <span className="sim-card__tag">Valeur actuellement affichée</span>
            </div>

            <div className={`sim-delta sim-delta--${trend(simulation.difference)}`} aria-hidden="true">
              <ArrowRight size={20} />
              <span>{formatValue(simulation.difference, unitOf, { signed: true })}</span>
            </div>

            <div className="sim-card sim-card--estimated">
              <p className="sim-card__label">Résultat estimé après correction</p>
              <p className="sim-card__value">{formatValue(simulation.estimatedValue, unitOf)}</p>
              <p className="sim-card__unit">{unitLabel(result, simulation.estimatedValue)}</p>
              <span className="sim-card__tag sim-card__tag--sim">
                <FlaskConical size={13} aria-hidden="true" />
                {accepted ? 'Estimation — correction acceptée' : 'Simulation — non appliquée'}
              </span>
            </div>
          </div>

          <div className="sim-sentences">
            <p>Résultat initial : <strong>{withUnit(result, simulation.originalValue)}</strong></p>
            <p>Résultat estimé après correction : <strong>{withUnit(result, simulation.estimatedValue)}</strong></p>
            <p className={`impact impact--${trend(simulation.difference)}`}>
              Impact : <strong>{withUnit(result, simulation.difference, { signed: true })}</strong>
            </p>
          </div>

          {simulation.metrics?.length > 0 && (
            <div className="table-wrap">
              <table className="table table--compact">
                <caption className="sr-only">Détail de la simulation par indicateur</caption>
                <thead>
                  <tr>
                    <th scope="col">Indicateur</th>
                    <th scope="col" className="num">Initial</th>
                    <th scope="col" className="num">Estimé</th>
                    <th scope="col" className="num">Écart</th>
                  </tr>
                </thead>
                <tbody>
                  {simulation.metrics.map((m) => (
                    <tr key={m.label}>
                      <td>{m.label}</td>
                      <td className="num">{formatValue(m.original, m.unit)}</td>
                      <td className="num strong">{formatValue(m.estimated, m.unit)}</td>
                      <td className={`num delta-text delta-text--${trend(m.difference)}`}>
                        {m.difference === undefined ? '—' : formatValue(m.difference, m.unit, { signed: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {simulation.explanation && (
            <div className="callout callout--info">
              <Info size={18} aria-hidden="true" />
              <div>
                <p className="callout__title">Ce qui change et pourquoi</p>
                <p>{simulation.explanation}</p>
              </div>
            </div>
          )}

          <p className="sim-disclaimer">
            {accepted
              ? 'Correction acceptée : le recalcul officiel du résultat est effectué par le serveur. Les données sources d’origine restent consultables.'
              : 'Ceci est une estimation. Le résultat initial et les données sources restent inchangés tant qu’aucune décision n’est validée.'}
          </p>
        </div>
      )}
    </section>
  );
}
