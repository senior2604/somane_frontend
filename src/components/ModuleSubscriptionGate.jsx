import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { securityService } from '../services/securityAccess';

export default function ModuleSubscriptionGate({ module, children }) {
  const [state, setState] = useState({ loading: true, security: null, error: '' });

  useEffect(() => {
    let alive = true;
    securityService.fetchMe()
      .then((security) => alive && setState({ loading: false, security, error: '' }))
      .catch((error) => alive && setState({
        loading: false,
        security: null,
        error: error?.message || 'Impossible de vérifier les abonnements de l’entité.',
      }));
    return () => { alive = false; };
  }, []);

  if (!authService.isAuthenticated()) return <Navigate to="/login" replace />;
  if (state.loading) {
    return <div className="p-8 text-center text-sm text-gray-500">Vérification de l’accès au module…</div>;
  }
  if (state.error) {
    return <div className="m-6 rounded border border-red-200 bg-red-50 p-5 text-sm text-red-700">{state.error}</div>;
  }

  const user = state.security?.user;
  const isAllowed = user?.is_superuser || state.security?.subscribed_modules?.includes(module);
  if (!isAllowed) {
    return (
      <main className="m-6 max-w-2xl rounded-lg border border-amber-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-gray-900">Module non accessible</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          L’entité sélectionnée n’a pas d’abonnement actif pour ce module, ou l’un de ses modules requis est suspendu.
          Les données existantes sont conservées. Contactez l’administrateur du système pour rétablir l’accès.
        </p>
        <Link to="/dashboard" className="mt-5 inline-flex rounded bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700">
          Retour au tableau de bord
        </Link>
      </main>
    );
  }

  return children;
}
