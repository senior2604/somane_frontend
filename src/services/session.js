import {
  clearBusinessCaches,
  clearBusinessCachesOnIdentityChange,
  getCurrentEntityCacheId,
  getCurrentUserCacheId,
} from './businessCacheScope';

/**
 * Source de vérité unique pour la session utilisateur.
 *
 * Avant ce module, chaque couche (axiosInstance, apiClient, authService,
 * ProtectedLayout, Header...) lisait et écrivait ses propres clés :
 * accessToken, access_token, token, access, refreshToken, refresh_token...
 * Résultat : la déconnexion effaçait `authToken` (une clé jamais écrite) et
 * laissait le vrai token en place.
 *
 * Règle : tout nouveau code passe par ces fonctions. Les anciennes clés sont
 * toujours lues (compatibilité) mais une seule est écrite.
 */

export const SESSION_KEYS = Object.freeze({
  access: 'access_token',
  refresh: 'refresh_token',
  user: 'user_data',
  security: 'security_data',
  entity: 'entite_active',
});

// Anciennes clés encore présentes dans les navigateurs des utilisateurs.
const ACCESS_ALIASES = ['accessToken', 'token', 'access'];
const REFRESH_ALIASES = ['refreshToken', 'refresh'];
const USER_ALIASES = ['user'];
const ENTITY_ALIASES = ['currentEntite', 'entiteSelectedAt', 'userEntites'];

function getStorage(kind) {
  try {
    const storage = kind === 'session' ? window.sessionStorage : window.localStorage;
    return storage || null;
  } catch {
    // Navigation privée / stockage bloqué : on ne doit jamais planter l'app.
    return null;
  }
}
function firstValidValue(storages, keys, minLength = 1) {
  for (const storage of storages) {
    if (!storage) continue;
    for (const key of keys) {
      let value;
      try {
        value = storage.getItem(key);
      } catch {
        continue;
      }
      if (typeof value === 'string' && value.trim().length >= minLength) {
        return value.trim();
      }
    }
  }
  return null;
}
/** Retourne le JWT d'accès, quelle que soit l'ancienne clé utilisée. */
export function getAccessToken() {
  // Un JWT fait toujours plus de 10 caractères : cela évite de considérer
  // une valeur vide ou corrompue comme une session valide.
  return firstValidValue([getStorage('local'), getStorage('session')], [
    SESSION_KEYS.access,
    ...ACCESS_ALIASES,
  ], 10);
}

/** Retourne le refresh token, quelle que soit l'ancienne clé utilisée. */
export function getRefreshToken() {
  return firstValidValue([getStorage('local'), getStorage('session')], [
    SESSION_KEYS.refresh,
    ...REFRESH_ALIASES,
  ], 10);
}

/** Retourne l'utilisateur stocké, ou null. */
export function getStoredUser() {
  for (const storage of [getStorage('local'), getStorage('session')]) {
    if (!storage) continue;
    for (const key of [SESSION_KEYS.user, ...USER_ALIASES]) {
      try {
        const raw = storage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // Valeur corrompue : on ignore cette clé.
      }
    }
  }
  return null;
}

/** Vrai si un token d'accès exploitable est présent. */
export function isAuthenticated() {
  return Boolean(getAccessToken());
}

/**
 * Enregistre une session. Les champs absents ne sont pas modifiés, ce qui
 * permet de rafraîchir uniquement le token sans écraser l'utilisateur.
 */
export function setSession({ access, refresh, user, security, entity } = {}) {
  const local = getStorage('local');
  if (!local) return false;

  try {
    if (user !== undefined && user !== null) {
      const previous = { userId: getCurrentUserCacheId(), entityId: getCurrentEntityCacheId() };
      const incomingUserId = user.id ?? user.user_id ?? user.username ?? user.email ?? 'anonymous';
      clearBusinessCachesOnIdentityChange(previous, {
        userId: incomingUserId,
        entityId: entity ?? user.entite_active ?? user.company_id ?? previous.entityId,
      });
    }
    if (typeof access === 'string' && access.trim()) {
      const token = access.trim();
      local.setItem(SESSION_KEYS.access, token);
      local.setItem('accessToken', token); // compatibilité
    }
    if (typeof refresh === 'string' && refresh.trim()) {
      const refreshToken = refresh.trim();
      local.setItem(SESSION_KEYS.refresh, refreshToken);
      local.setItem('refreshToken', refreshToken); // compatibilité
    }
    if (user !== undefined && user !== null) {
      local.setItem(SESSION_KEYS.user, JSON.stringify(user));
    }
    if (security !== undefined && security !== null) {
      local.setItem(SESSION_KEYS.security, JSON.stringify(security));
    }
    if (entity !== undefined && entity !== null) {
      local.setItem(SESSION_KEYS.entity, String(entity));
    }
    window.dispatchEvent(new Event('somane:auth-changed'));
    return true;
  } catch {
    return false;
  }
}

/** Supprime tous les cookies liés à l'authentification. */
export function clearAuthCookies() {
  try {
    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.split('=')[0]?.trim();
      if (name && (name.includes('auth') || name.includes('token') || name.includes('session'))) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${window.location.hostname}`;
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      }
    });
  } catch {
    // Rien à faire : la suppression des clés locales suffit.
  }
}

/**
 * Déconnexion côté client : efface TOUTES les clés de session connues,
 * anciennes comme nouvelles, dans localStorage et sessionStorage.
 */
export function clearSession() {
  const keys = new Set([
    SESSION_KEYS.access,
    SESSION_KEYS.refresh,
    SESSION_KEYS.user,
    SESSION_KEYS.security,
    SESSION_KEYS.entity,
    'authToken', // clé utilisée par erreur par les anciens handlers de logout
    ...ACCESS_ALIASES,
    ...REFRESH_ALIASES,
    ...USER_ALIASES,
    ...ENTITY_ALIASES,
  ]);

  for (const storage of [getStorage('local'), getStorage('session')]) {
    if (!storage) continue;
    keys.forEach((key) => {
      try {
        storage.removeItem(key);
      } catch {
        // ignore
      }
    });
  }

  clearBusinessCaches();

  clearAuthCookies();

  try {
    window.dispatchEvent(new Event('somane:auth-changed'));
  } catch {
    // SSR / test : pas de window.
  }
}
