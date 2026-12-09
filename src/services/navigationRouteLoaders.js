import { matchPath } from 'react-router-dom';

/**
 * Chargement de destination déclenché par le routeur après une navigation.
 *
 * Chaque page qui a des données coûteuses peut enregistrer un loader ici :
 *
 *   registerRouteLoader('/comptabilite/pieces/:id', loadPiece);
 *
 * Le loader de la route racine execute tous les loaders enregistres pour le
 * chemin cible. React Router garde la page courante affichee jusqu'a ce que ce
 * loader resolve ; l'indicateur en bas affiche alors Chargement. La page cible
 * consomme ensuite le cache, sans double appel.
 *
 * Une route sans loader déclaré n'attend actuellement que le chargement de son
 * composant. Elle doit enregistrer son chargement de données initial pour
 * conserver la page courante jusqu'à ce que sa destination soit prête.
 */

const registry = [];

/**
 * Enregistre un loader pour un motif de route (`/pieces/:id`, etc.).
 * Retourne une fonction de désinscription.
 */
export function registerRouteLoader(pattern, loader) {
  if (typeof pattern !== 'string' || !pattern || typeof loader !== 'function') {
    return () => {};
  }

  const entry = { pattern, loader };
  registry.push(entry);

  return () => {
    const index = registry.indexOf(entry);
    if (index >= 0) registry.splice(index, 1);
  };
}

/** Loaders correspondant à un chemin, dans l'ordre d'enregistrement. */
export function getRouteLoaders(pathname) {
  if (!pathname) return [];
  return registry
    .filter(({ pattern }) => matchPath({ path: pattern, end: true }, pathname))
    .map(({ loader }) => loader);
}

/**
 * Exécute tous les loaders correspondant au chemin cible.
 * Les erreurs sont isolées : une page qui échoue ne doit pas bloquer la
 * navigation, elle affichera simplement son erreur habituelle.
 */
export async function loadRouteData(pathname, context = {}) {
  const loaders = getRouteLoaders(pathname);
  if (!loaders.length) return [];
  return Promise.allSettled(loaders.map((loader) => loader(pathname, context)));
}

/** Réinitialise le registre (tests uniquement). */
export function resetRouteLoaderRegistry() {
  registry.length = 0;
}

const navigationRouteLoaders = {
  registerRouteLoader,
  getRouteLoaders,
  loadRouteData,
};

export default navigationRouteLoaders;
