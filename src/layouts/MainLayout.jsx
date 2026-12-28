import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { SectionSidebar } from '../components/Sidebar';
import ApplicationLayout from '../components/ApplicationLayout';
import { isCorePage } from '../services/pageModule';
import { authService } from '../services/authService';
import { clearSession } from '../services/session';
import { NAVIGATION_GROUPS } from '../config/navigationGroups';

export default function MainLayout({ children, contentClassName }) {
  const location = useLocation();
  const navigate = useNavigate();
  const activeNavigationGroup = NAVIGATION_GROUPS.find((group) =>
    group.links.some((item) => (
      location.pathname === item.path
      || location.pathname.startsWith(`${item.path}/`)
    ))
  );

  const handleLogout = () => {
    // authService capture le token avant nettoyage et invalide la session
    // côté serveur ; clearSession() efface immédiatement toutes les clés.
    const serverLogout = authService.logout();
    clearSession();
    navigate('/login', { replace: true });
    serverLogout.catch(() => {});
  };

  return (
    <ApplicationLayout
      header={<Header onLogout={handleLogout} />}
      sidebar={activeNavigationGroup ? <SectionSidebar group={activeNavigationGroup} currentPath={location.pathname} className={isCorePage(location.pathname) ? 'somane-sidebar--core-offset' : ''} /> : null}
      contentClassName={contentClassName || (
        isCorePage(location.pathname)
          ? 'somane-app-shell__main--padded'
          : 'somane-app-shell__main--flush'
      )}
    >
      {children}
    </ApplicationLayout>
  );
}
