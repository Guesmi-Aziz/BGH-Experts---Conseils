import { ArrowRight, CheckCircle2, FlaskConical, Info, Play, RotateCw } from 'lucide-react';
import { formatValue, unitLabel, withUnit } from '../../lib/format';
import { ErrorState } from '../ui/States';
import { Skeleton } from '../ui/Skeleton';
import { AnimatedValue } from '../ui/AnimatedValue';

const trend = (d) => (typeof d !== 'number' || d === 0 ? 'flat' : d > 0 ? 'up' : 'down');

/**
 * Before / after. Three visual states for the right-hand card:
 * - nothing yet: invitation to simulate;
 * - simulated: hatched, "Simulation — non appliquée" (backend estimate);
 * - accepted: solid green, the backend's current value after accepted corrections.
 * The initial result always stays on the left.
 */
export function SimulationComparison({ result, simulation, loading, error, onRun, accepted }) {
  const hasRun = Boolean(simulation);
  const unitOf = simulation?.unit ?? result?.unit;
  const original = simulation?.originalValue ?? result?.originalValue;
  const showAccepted = accepted && typeof result?.currentValue === 'number';
  const showGrid = hasRun || showAccepted;
  const state = showAccepted ? 'accepted' : 'simulated';

  return (
    <section className={`card panel simulation is-${showGrid ? state : 'idle'}`} aria-labelledby="sim-title" aria-busy={loading}>
      <div className="panel__head">
        <div>
          <h2 id="sim-title" className="panel__title">
            <FlaskConical size={18} aria-hidden="true" /> Simulation avant / après
          </h2>
          <p className="panel__subtitle">
            Rejouez le calcul avec la correction proposée, sans rien modifier.
          </p>
        </div>
        <button type="button" className={`btn ${hasRun || accepted ? 'btn--secondary' : 'btn--info'}`} onClick={onRun} disabled={loading}>
          {hasRun ? <RotateCw size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {loading ? 'Simulation en cours…' : hasRun ? 'Relancer la simulation' : 'Simuler la correction'}
        </button>
      </div>

      {error && <ErrorState error={error} onRetry={onRun} title="La simulation a échoué" />}

      {!error && !showGrid && !loading && (
        <div className="sim-placeholder">
          <Info size={18} aria-hidden="true" />
          Lancez la simulation pour comparer le résultat initial au résultat estimé après correction.
        </div>
      )}

      {loading && !showGrid && (
        <div className="sim-grid">
          <Skeleton height={150} radius={12} />
          <span />
          <Skeleton height={150} radius={12} />
        </div>
      )}

      {showGrid && !error && (
        <div className={`sim-body${loading ? ' is-refreshing' : ''}`}>
          <div className="sim-grid">
            <div className="sim-card sim-card--original">
              <p className="sim-card__label">Résultat initial</p>
              <p className="sim-card__value">{formatValue(original, unitOf)}</p>
              <p className="sim-card__unit">{unitLabel(result, original)}</p>
              <span className="sim-card__tag">Conservé, jamais écrasé</span>
            </div>

            <div className={`sim-delta sim-delta--${trend(simulation?.difference)}`}>
              <ArrowRight size={20} aria-hidden="true" />
              {hasRun && (
                <span>
                  <span className="sr-only">Impact : </span>
                  {formatValue(simulation.difference, unitOf, { signed: true })}
                </span>
              )}
            </div>

            <div className={`sim-card sim-card--outcome is-${state}`} aria-live="polite">
              <p className="sim-card__label">
                {showAccepted ? 'Résultat actuel, correction acceptée' : 'Résultat estimé après correction'}
              </p>
              <p className="sim-card__value">
                <AnimatedValue value={showAccepted ? result.currentValue : simulation.estimatedValue} unit={unitOf} />
              </p>
              <p className="sim-card__unit">{unitLabel(result, showAccepted ? result.currentValue : simulation.estimatedValue)}</p>
              {showAccepted ? (
                <span className="sim-card__tag sim-card__tag--accepted">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  Appliqué par le serveur{result.appliedCorrections?.length ? ` · ${result.appliedCorrections.join(', ')}` : ''}
                </span>
              ) : (
                <span className="sim-card__tag sim-card__tag--sim">
                  <FlaskConical size={13} aria-hidden="true" /> Simulation — non appliquée
                </span>
              )}
            </div>
          </div>

          {hasRun && (
            <div className="sim-sentences">
              <p>Résultat initial : <strong>{withUnit(result, simulation.originalValue)}</strong></p>
              <p>Résultat estimé après correction : <strong>{withUnit(result, simulation.estimatedValue)}</strong></p>
              <p className={`impact impact--${trend(simulation.difference)}`}>
                Impact : <strong>{withUnit(result, simulation.difference, { signed: true })}</strong>
              </p>
            </div>
          )}

          {hasRun && simulation.metrics?.length > 0 && (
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

          {hasRun && simulation.explanation && (
            <div className="callout callout--info">
              <Info size={18} aria-hidden="true" />
              <div>
                <p className="callout__title">Ce qui change et pourquoi</p>
                <p>{simulation.explanation}</p>
              </div>
            </div>
          )}

          <p className="sim-disclaimer">
            {showAccepted
              ? 'Correction acceptée : le résultat actuel est recalculé par le serveur. Le résultat initial et les sessions d’origine restent consultables.'
              : 'Ceci est une estimation. Le résultat initial et les données sources restent inchangés tant qu’aucune décision n’est validée.'}
          </p>
        </div>
      )}
    </section>
  );
}
