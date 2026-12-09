import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { authService } from '../services/authService';
import {
  clearSession,
  getStoredUser,
  isAuthenticated as hasStoredSession,
} from '../services/session';

export const AuthContext = createContext(null);

/**
 * État d'authentification unique de l'application.
 *
 * Ce provider existait mais n'était jamais monté, et il importait un client
 * axios vide (`src/api/axiosClient.js`). Il s'appuie désormais sur
 * `services/session.js` (source de vérité) et `authService` (appels réseau).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [authenticated, setAuthenticated] = useState(() => hasStoredSession());

  const syncFromStorage = useCallback(() => {
    setUser(getStoredUser());
    setAuthenticated(hasStoredSession());
  }, []);

  useEffect(() => {
    window.addEventListener('somane:auth-changed', syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener('somane:auth-changed', syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, [syncFromStorage]);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      syncFromStorage();
      return data;
    },
    [syncFromStorage]
  );

  const logout = useCallback(async () => {
    try {
      // authService.logout() capture le token avant de le supprimer, puis
      // tente d'invalider la session côté serveur (blacklist du refresh).
      await authService.logout();
    } finally {
      clearSession();
      syncFromStorage();
    }
  }, [syncFromStorage]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: authenticated,
      login,
      logout,
      refresh: syncFromStorage,
    }),
    [user, authenticated, login, logout, syncFromStorage]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé à l\'intérieur d\'un AuthProvider.');
  }
  return context;
}
