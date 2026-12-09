/**
 * Erreur API typée.
 *
 * Le code jetait des objets littéraux (`throw { status: 404, ... }`) :
 * - ce ne sont pas des `Error`, donc pas de stack trace et `instanceof Error`
 *   est faux ;
 * - les outils (Sentry, console, tests) les affichent mal.
 *
 * On conserve les propriétés attendues par le code existant (`status`,
 * `data`, `endpoint`, `url`) pour ne rien casser.
 */
export class ApiError extends Error {
  constructor(message, { status = 0, data, endpoint, url, method, originalError, responseText } = {}) {
    super(message || 'Erreur API inconnue');
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.endpoint = endpoint;
    this.url = url;
    this.method = method;
    this.originalError = originalError;
    this.responseText = responseText;
  }

  isNetworkError() {
    return this.status === 0;
  }
}

export default ApiError;
