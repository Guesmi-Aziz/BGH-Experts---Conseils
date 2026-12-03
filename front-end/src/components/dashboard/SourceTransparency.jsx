import { Database, FlaskConical, Sigma, Radio } from 'lucide-react';
import { formatDateTime } from '../../lib/format';

/**
 * Where every number on the page comes from. Real external data and generated
 * demonstration sessions are kept visibly apart; the official water-quality
 * classification is a sanitary measurement, unrelated to data reliability.
 */
export function SourceTransparency({ result, spot, totalRecords, surferCount, isMock }) {
  return (
    <section className="card section provenance" aria-labelledby="prov-title">
      <header className="section__head">
        <div>
          <h2 id="prov-title" className="section__title">D’où viennent ces chiffres ?</h2>
          <p className="section__sub">Données réelles et données de démonstration, séparées.</p>
        </div>
      </header>

      <ul className="prov">
        <li className="prov__item">
          <span className="prov__tag prov__tag--real"><Database size={13} aria-hidden="true" /> Réel</span>
          <div>
            <p className="prov__title">Conditions de mer et météo</p>
            <p className="prov__text">
              Houle et température de l’eau horaires —{' '}
              <a className="link" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, CC BY 4.0.
            </p>
          </div>
        </li>
        <li className="prov__item">
          <span className="prov__tag prov__tag--real"><Database size={13} aria-hidden="true" /> Réel</span>
          <div>
            <p className="prov__title">Sites de baignade de Biarritz</p>
            <p className="prov__text">
              <a className="link" href="https://www.data.gouv.fr/datasets/qualite-des-sites-de-baignade-1/" target="_blank" rel="noreferrer">
                data.gouv.fr
              </a>, Licence Ouverte 2.0.
              {spot?.officialQuality && (
                <> Classement sanitaire officiel de l’eau (saison estivale) : <strong>{spot.officialQuality}</strong>. Il
                  mesure l’eau, pas la fiabilité des sessions ; aucun contrôle officiel n’a lieu en novembre.</>
              )}
            </p>
          </div>
        </li>
        <li className="prov__item">
          <span className="prov__tag prov__tag--demo"><FlaskConical size={13} aria-hidden="true" /> Démo</span>
          <div>
            <p className="prov__title">Sessions de surf</p>
            <p className="prov__text">
              {totalRecords ?? '…'} sessions <strong>générées pour la démonstration</strong> à partir des conditions
              réelles, attribuées à {surferCount ?? '…'} pseudonymes. Aucune donnée personnelle réelle.
            </p>
          </div>
        </li>
        <li className="prov__item">
          <span className="prov__tag prov__tag--rule"><Sigma size={13} aria-hidden="true" /> Calcul</span>
          <div>
            <p className="prov__title">Règle de calcul</p>
            <p className="prov__text">{result?.calculationRule ?? '…'}</p>
          </div>
        </li>
      </ul>

      <p className="prov__foot">
        <Radio size={14} aria-hidden="true" />
        <span>
          {isMock ? 'Instantané exporté du backend (mode démo hors ligne)' : 'Lu en direct depuis l’API (SQLite)'}
          {result?.calculatedAt && <> · dernière session reçue le {formatDateTime(result.calculatedAt)}</>}
        </span>
      </p>
    </section>
  );
}
