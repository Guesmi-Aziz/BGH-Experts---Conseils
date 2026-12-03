import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { FlaskConical, LayoutDashboard, SearchCheck } from 'lucide-react';
import { isMockApi } from '../../services/dataDetectiveApi';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';

export function AppLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app">
      <a href="#main" className="skip-link">Aller au contenu</a>
      <header className="topbar">
        <div className="topbar__inner">
          <NavLink to="/" className="brand" aria-label="Accueil — Réservations Horizon">
            <span className="brand__logo" aria-hidden="true">H</span>
            <span className="brand__name">Horizon<span className="brand__sub"> Réservations</span></span>
          </NavLink>
          <nav className="nav" aria-label="Navigation principale">
            <NavLink to="/" end className="nav__link">
              <LayoutDashboard size={16} aria-hidden="true" /> <span>Tableau de bord</span>
            </NavLink>
            <NavLink to={`/data-detective/${RESULT_ID}`} className="nav__link">
              <SearchCheck size={16} aria-hidden="true" /> <span>Data Detective</span>
            </NavLink>
          </nav>
          {isMockApi && (
            <span className="env-pill" title="Les données proviennent du jeu de démonstration (mock), pas du backend.">
              <FlaskConical size={14} aria-hidden="true" /> <span>Données de démo</span>
            </span>
          )}
        </div>
      </header>
      <main id="main" className="main">
        <Outlet />
      </main>
    </div>
  );
}
