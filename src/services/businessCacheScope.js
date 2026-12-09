const BUSINESS_CACHE_PREFIX = 'somane:business-cache:v1';
const cacheClearers = new Set();

const safeStorage = (kind) => {
  try {
    return typeof window === 'undefined' ? null : window[kind];
  } catch {
    return null;
  }
};

const readJson = (storage, key) => {
  try {
    return JSON.parse(storage?.getItem(key) || 'null');
  } catch {
    return null;
  }
};

export const getCurrentUserCacheId = () => {
  const local = safeStorage('localStorage');
  const session = safeStorage('sessionStorage');
  const user = readJson(local, 'user_data') || readJson(local, 'user') || readJson(session, 'user_data') || {};
  return String(user.id ?? user.user_id ?? user.username ?? user.email ?? 'anonymous');
};

export const getCurrentEntityCacheId = () => {
  const local = safeStorage('localStorage');
  const current = readJson(local, 'currentEntite');
  const active = local?.getItem('entiteActive') || local?.getItem('entite_active');
  let activeId = active;
  if (active) {
    try {
      const parsed = JSON.parse(active);
      if (parsed && typeof parsed === 'object') activeId = parsed.id;
    } catch {}
  }
  return String(activeId ?? current?.id ?? 'none');
};

const stableSerialize = (value) => {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};

export const businessCacheKey = (resource, entityId = getCurrentEntityCacheId(), params = {}) => (
  `${BUSINESS_CACHE_PREFIX}:${encodeURIComponent(getCurrentUserCacheId())}:${encodeURIComponent(String(entityId ?? 'none'))}:${encodeURIComponent(String(resource))}:${encodeURIComponent(stableSerialize(params || {}))}`
);

export const businessContextStorageKey = (namespace, resource, entityId = getCurrentEntityCacheId()) => (
  `${namespace}:${encodeURIComponent(getCurrentUserCacheId())}:${encodeURIComponent(String(entityId ?? 'none'))}:${encodeURIComponent(String(resource))}`
);

export const frameworkSelectionKey = (selection, entityId) => businessCacheKey(`framework-selection:${selection}`, entityId);

export const readFrameworkSelection = (selection, frameworks = null, entityId) => {
  const storage = safeStorage('sessionStorage');
  if (!storage) return '';
  const key = frameworkSelectionKey(selection, entityId);
  try {
    const value = storage.getItem(key) || '';
    if (!value || !Array.isArray(frameworks)) return value;
    if (frameworks.some((framework) => String(framework?.id) === String(value))) return value;
    storage.removeItem(key);
    return '';
  } catch {
    return '';
  }
};

export const writeFrameworkSelection = (selection, value, frameworks = null, entityId) => {
  const storage = safeStorage('sessionStorage');
  if (!storage || !value) return false;
  if (Array.isArray(frameworks)
    && !frameworks.some((framework) => String(framework?.id) === String(value))) return false;
  try {
    storage.setItem(frameworkSelectionKey(selection, entityId), String(value));
    return true;
  } catch {
    return false;
  }
};

export const createBusinessCacheMap = () => {
  const cache = new Map();
  registerBusinessCacheClearer(() => cache.clear());
  return cache;
};

export const registerBusinessCacheClearer = (clearer) => {
  if (typeof clearer !== 'function') return () => {};
  cacheClearers.add(clearer);
  return () => cacheClearers.delete(clearer);
};

const LEGACY_BUSINESS_PREFIXES = [
  'account_list_selected_framework',
  'group_list_selected_framework',
  'type_list_selected_framework',
  'plan_list_selected_framework',
  'somane:compta:memory:',
  'somane:navigation:',
  'somane:unified-index:',
  'somane:unified-index:last-page',
  'somane:payments:list-cache',
  'somane:payment-methods:list-cache',
  'somane:assets:list-cache',
  'somane:asset-categories:list-cache',
  'somane:loans:list-cache',
  'somane:compta-dashboard:',
  'comptabilite:pieces:data:',
  'comptabilite:taux-fiscaux:cache:',
  'comptabilite:positions-fiscales:cache:',
  'comptabilite:groupes-taxes:cache:',
  'comptabilite:retenues-source:cache:',
  'comptabilite:sequences:list:',
  'comptabilite:sequences:detail:',
  'comptabilite:tax:record:',
  'comptabilite:tax:options:',
  'comptabilite:position-fiscale:record:',
  'comptabilite:position-fiscale:options:',
  'comptabilite:groupes-taxes:record:',
  'comptabilite:groupes-taxes:accounts:',
  'comptabilite:retenues:record:',
  'comptabilite:retenues:options:',
  'comptabilite:retenues:accounts:',
  'comptabilite:loan:draft-schedule:',
  'somane:unified-form:',
  'somane:unified-index:/',
  'somane_piece_context_draft',
  'somane_journal_context_draft',
  'accountMoveCreateDraft:',
  'paymentAccountingDraft:',
];

const clearStorageBusinessData = (storage) => {
  if (!storage) return;
  const keys = [];
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key && (key.startsWith(BUSINESS_CACHE_PREFIX) || LEGACY_BUSINESS_PREFIXES.some((prefix) => key.startsWith(prefix)))) {
        keys.push(key);
      }
    }
    keys.forEach((key) => storage.removeItem(key));
  } catch {}
};

export const clearBusinessCaches = () => {
  clearStorageBusinessData(safeStorage('sessionStorage'));
  clearStorageBusinessData(safeStorage('localStorage'));
  cacheClearers.forEach((clearer) => {
    try { clearer(); } catch {}
  });
  try {
    window.dispatchEvent(new Event('somane:business-cache-cleared'));
  } catch {}
};

export const clearBusinessCachesOnIdentityChange = (previous, next) => {
  if (String(previous?.userId ?? '') !== String(next?.userId ?? '')
    || String(previous?.entityId ?? '') !== String(next?.entityId ?? '')) {
    clearBusinessCaches();
  }
};

export const PERSISTENT_STORAGE_EXCEPTIONS = Object.freeze([
  { file: 'components/UnifiedIndexPage.jsx', keyPrefix: 'somane:search-favorites:', reason: 'Favoris de recherche utilisateur conservés à la déconnexion.' },
  { file: 'context/AppearancePreferencesContext.jsx', keyPrefix: 'somane:appearance:', reason: 'Préférences visuelles, non métier, séparées par utilisateur.' },
  { file: 'context/LanguageContext.jsx', key: 'erp_language', reason: 'Préférence de langue de l’interface.' },
  { file: 'features/comptabilité/pages/accounts/AccountForm.jsx', key: 'accountFormColumnWidths', reason: 'Préférence d’affichage des colonnes, sans donnée métier.' },
  { file: 'config/axiosInstance.js', key: 'entiteActive', reason: 'Résolution de l’entité active pour les en-têtes de requête.' },
  { file: 'context/EntityContext.jsx', key: 'currentEntite', reason: 'Source de session pour restaurer et changer l’entité active.' },
  { file: 'services/entityUtils.js', key: 'currentEntite', reason: 'Lecture de compatibilité de l’entité active.' },
  { file: 'services/authService.js', key: 'user_data', reason: 'Gestion de session et détection des changements d’identité.' },
  { file: 'services/session.js', key: 'user_data', reason: 'Source centralisée de session et nettoyage à la déconnexion.' },
  { file: 'services/developerMode.js', keyPrefix: 'developer-mode:', reason: 'Préférence de développement par utilisateur, non métier.' },
  { file: 'pages/Login/LoginPage.jsx', key: 'currentEntite', reason: 'Écriture du contexte d’entité après authentification.' },
  { file: 'components/Layout/ProtectedLayout.jsx', key: 'currentEntite', reason: 'Restauration de compatibilité des entités autorisées.' },
  { file: 'components/Header.jsx', key: 'user_data', reason: 'Lecture d’identité et synchronisation de session par le menu utilisateur.' },
  { file: 'components/EntityFormModal.jsx', key: 'user', reason: 'Affichage de l’identité dans le formulaire d’entité, sans cache métier.' },
  { file: 'pages/Entities/SelectEntitePage.jsx', key: 'currentEntite', reason: 'Mise à jour du contexte actif lors du choix d’entité.' },
  { file: 'pages/Profile/ProfilePage.jsx', key: 'user_data', reason: 'Mise à jour du profil de session après enregistrement.' },
  { file: 'features/comptabilité/pages/payement/paymentShared.jsx', key: 'entiteActive', reason: 'Résolution de l’entité active pour les paramètres de requête.' },
  { file: 'features/comptabilité/pages/parametrage/Accountcompanyconfigwizard.jsx', key: 'entiteActive', reason: 'Résolution de l’entité active pour la configuration comptable.' },
  { file: 'features/comptabilité/pages/immobilisations/assetShared.jsx', key: 'asset-form-columns:', reason: 'Préférences de colonnes des immobilisations, indexées par entité.' },
  { file: 'features/comptabilité/pages/Lettrage/Index.jsx', key: 'compta-lettrage-auto-groups-', reason: 'Préférence utilisateur de regroupement automatique, indexée par entité.' },
  { file: 'features/comptabilité/pages/PiecesComptables/PiecesDataToolsPanel.jsx', key: 'SETTINGS_KEY', reason: 'Préférences locales des outils de données, indexées par entité.' },
]);

export const BUSINESS_CACHE_MAP_EXCEPTIONS = Object.freeze([
  { file: 'entities/entityDefinition.js', variable: 'definitions', reason: 'Registre de définitions statique, non alimenté par des données métier de session.' },
]);

