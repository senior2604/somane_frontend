import React from 'react';

export default function NavigationLoadError({ error, onRetry, retrying = false }) {
  return (
    <main className="fixed inset-0 z-[10001] flex items-center justify-center bg-white/90 px-6 py-10" data-testid="navigation-load-error">
      <section className="w-full max-w-lg rounded-md border border-red-200 bg-white p-6 text-center shadow-sm" role="alert">
        <h1 className="mb-2 text-lg font-semibold text-slate-900">Impossible de charger cette page</h1>
        <p className="mb-5 text-sm text-slate-600">{error?.message || 'Une erreur est survenue pendant le chargement.'}</p>
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"
        >
          {retrying ? 'Chargement…' : 'Réessayer'}
        </button>
      </section>
    </main>
  );
}
