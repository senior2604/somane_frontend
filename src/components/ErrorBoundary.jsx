import React from 'react';

/**
 * Filet de sécurité global : une erreur de rendu dans un écran ne doit
 * jamais laisser l'utilisateur devant une page blanche.
 *
 * On affiche un écran de secours, on log l'erreur, et on propose un retour
 * au tableau de bord (qui recharge l'application).
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('💥 Erreur non gérée dans l\'interface :', error, info?.componentStack);
  }

  handleReload = () => {
    window.location.assign('/dashboard');
  };

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;

    if (!error) return this.props.children;

    const isDev = process.env.NODE_ENV !== 'production';

    return (
      <div className="flex min-h-screen items-center justify-center bg-somane-background px-4">
        <div className="w-full max-w-lg rounded-xl border border-somane-border bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-somane-text">
            Une erreur inattendue est survenue
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            L'écran courant n'a pas pu s'afficher. Vos données enregistrées ne sont pas affectées.
          </p>

          {isDev && (
            <pre className="mt-4 max-h-40 overflow-auto rounded-lg bg-gray-50 p-3 text-xs text-red-700">
              {String(error?.stack || error?.message || error)}
            </pre>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-lg bg-somane-primary px-4 py-2 text-sm font-medium text-white hover:bg-somane-hover"
            >
              Retour au tableau de bord
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="rounded-lg border border-somane-border px-4 py-2 text-sm font-medium text-somane-text hover:bg-gray-50"
            >
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }
}
