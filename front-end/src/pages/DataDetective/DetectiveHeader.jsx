import { Link } from 'react-router-dom';
import { ArrowLeft, SearchCheck } from 'lucide-react';

export function DetectiveHeader({ backTo = '/', backLabel = 'Retour au tableau de bord', children }) {
  return (
    <header className="dd-header">
      <Link to={backTo} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> {backLabel}
      </Link>
      <div className="dd-header__row">
        <span className="dd-header__logo" aria-hidden="true"><SearchCheck size={22} /></span>
        <div>
          <h1 className="page-title">Data Detective</h1>
          <p className="page-subtitle">Comprendre, vérifier et faire confiance à vos données.</p>
        </div>
        {children}
      </div>
    </header>
  );
}
