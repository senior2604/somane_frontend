// C:\python\django\somane_frontend\src\config\axiosInstance.js

import axios from 'axios';
import { API_CONFIG } from './api';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  setSession,
} from '../services/session';
import { invalidateBusinessDataAfterMutation } from '../services/businessMutationInvalidation';

const buildApiUrl = (endpoint) => {
  const baseUrl = String(API_CONFIG.BASE_URL || '').replace(/\/+$/, '');
  const cleanEndpoint = String(endpoint || '').replace(/^\/+/, '');
  return `${baseUrl}/${cleanEndpoint}`;
};

// Instance Axios configuree une seule fois
const axiosInstance = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercepteur pour ajouter automatiquement le token JWT
axiosInstance.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Normaliser l'entite active : objet JSON ou ID brut
    const raw = localStorage.getItem('entiteActive');
    if (raw) {
      let entityId = raw;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          entityId = String(parsed.id ?? '');
        }
      } catch {
        // Deja un ID brut, on garde raw
      }
      if (entityId) {
        config.headers['X-Entity-ID'] = entityId;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Intercepteur pour gerer le refresh token automatiquement
axiosInstance.interceptors.response.use(
  (response) => {
    const method = String(response.config?.method || 'get').toLowerCase();
    if (method !== 'get' && method !== 'head' && method !== 'options') {
      void invalidateBusinessDataAfterMutation(response.config);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const isRefreshRequest = String(originalRequest.url || '').includes('auth/jwt/refresh/');

    // Si erreur 401 et qu'on n'a pas deja tente de refresh
    if (error.response?.status === 401 && !originalRequest._retry && !isRefreshRequest) {
      originalRequest._retry = true;

      try {
        const refreshToken = getRefreshToken();
        if (refreshToken) {
          const response = await axios.post(
            buildApiUrl('auth/jwt/refresh/'),
            { refresh: refreshToken }
          );

          setSession({ access: response.data.access, refresh: response.data.refresh });
          axiosInstance.defaults.headers.Authorization = `Bearer ${response.data.access}`;
          originalRequest.headers.Authorization = `Bearer ${response.data.access}`;

          return axiosInstance(originalRequest);
        }
      } catch (refreshError) {
        // Refresh token invalide ou expiré : on efface uniquement la session
        // (pas localStorage.clear(), qui détruirait les préférences UI).
        clearSession();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
