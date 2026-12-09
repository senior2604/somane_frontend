// src/services/apiClient.js
import { API_CONFIG } from '../config/api';
import { authService } from './authService';
import { ApiError } from './ApiError';
import { getActiveEntity } from './entityUtils';
import { beginGlobalLoading } from './globalLoadingService';
import { invalidateBusinessDataAfterMutation } from './businessMutationInvalidation';

class ApiClient {
  constructor() {
    // Normaliser l'URL de base
    this.baseURL = this.normalizeBaseURL(API_CONFIG.BASE_URL);
    console.log('📡 API Client initialisé avec URL:', this.baseURL);
    this.refreshPromise = null;
    
    // Endpoints qui ne nécessitent PAS d'entité
    this.nonEntityEndpoints = [
      'auth/',
      'login/',
      'register/',
      'security/me/',
      'user-settings/',
      'pays/',
      'devises/',
      'subdivisions/',
      'villes/',
      'langues/',
      'banques/',
      'banques-partenaires/',
      'taux-change/',
      'groupes/',
      'modules/',
      'modules/',
      'module-subscriptions/',
      'permissions/',
      'api/schema/',
      'swagger/',
      'redoc/'
    ];
    
    // Endpoints publics (sans authentification)
    this.publicEndpoints = [
      'auth/',
      'login/',
      'register/',
      'pays/',
      'api/schema/',
      'swagger/',
      'redoc/'
    ];
    
    // Mapping des corrections d'endpoints courants
    this.endpointCorrections = {
      'core/banque-partenaires/': 'core/banques-partenaires/',
      'core/banque/': 'core/banques/',
      'compta/journal/': 'compta/journals/',
      'banque-partenaires/': 'banques-partenaires/',
    };
    
    // Liste des endpoints qui nécessitent le préfixe 'core/'
    this.coreEndpoints = [
      // 'utilisateurentites/',
      // 'parametres/',
      // 'journals/',
      // 'taches/',
      // 'informations/',
      // 'modules/',
      // 'permissions/',
      // 'groupes/',
    ];
  }

  /**
   * Normalise l'URL de base pour qu'elle se termine par un slash
   */
  normalizeBaseURL(url) {
    if (!url) return '/api/';
    let normalized = url.replace(/\/+$/, '');
    if (!normalized.endsWith('/')) normalized += '/';
    return normalized;
  }

  /**
   * Vérifie si un endpoint nécessite une entité
   */
  requiresEntity(endpoint) {
    return !this.nonEntityEndpoints.some(nonEntityEndpoint => 
      endpoint.startsWith(nonEntityEndpoint)
    );
  }

  /**
   * Corrige automatiquement les endpoints mal écrits
   */
  correctEndpoint(endpoint) {
    let corrected = endpoint;
    
    // Nettoyer d'abord les slashes superflus
    if (corrected.startsWith('/')) {
      corrected = corrected.substring(1);
    }
    
    // Appliquer les corrections connues
    Object.entries(this.endpointCorrections).forEach(([wrong, correct]) => {
      if (corrected === wrong || corrected === wrong.replace(/\/$/, '')) {
        console.warn(`🔄 Correction automatique: "${wrong}" → "${correct}"`);
        corrected = correct;
      }
    });
    
    // ✅ NOUVEAU : Ajouter automatiquement 'core/' pour certains endpoints
    const needsCore = this.coreEndpoints.some(prefix => 
      corrected.startsWith(prefix) && !corrected.startsWith('core/')
    );
    
    if (needsCore) {
      corrected = 'core/' + corrected;
      console.warn(`🔄 Ajout automatique du préfixe core/: "${endpoint}" → "${corrected}"`);
    }
    
    // Correction générique: remplacer les underscores par des tirets
    if (corrected.includes('banque_')) {
      corrected = corrected.replace(/banque_/g, 'banques-');
      console.warn(`🔄 Correction auto (underscore → tiret): "${endpoint}" → "${corrected}"`);
    }
    
    return corrected;
  }

  /**
   * Méthode générique pour effectuer des requêtes HTTP
   * ✅ CORRIGÉ : Gestion correcte de FormData (ne pas définir Content-Type)
   */
  async request(endpoint, options = {}) {
    const finishLoading = beginGlobalLoading({ silent: options.silent });
    try {
      return await this.performRequest(endpoint, options);
    } finally {
      finishLoading();
    }
  }

  async performRequest(endpoint, options = {}) {
    // Sauvegarder l'original pour les logs
    const originalEndpoint = endpoint;
    
    // Corriger l'endpoint si nécessaire
    endpoint = this.correctEndpoint(endpoint);
    
    // Supprimer le slash de début si présent
    if (endpoint.startsWith('/')) {
      endpoint = endpoint.substring(1);
      console.warn(`⚠️ Slash de début supprimé. Nouvel endpoint: ${endpoint}`);
    }
    
    // `fetch` ne traite pas l'option `params` comme Axios. Les pages de liste
    // utilisent pourtant toutes `apiClient.get(endpoint, { params })` : il faut
    // donc construire explicitement la query string avant l'appel réseau.
    const params = options.params;
    const fetchOptions = { ...options };
    delete fetchOptions.params;
    delete fetchOptions.silent;
    const queryParams = new URLSearchParams();

    const appendQueryParam = (key, value) => {
      if (value === undefined || value === null || value === '') return;

      if (Array.isArray(value)) {
        value.forEach((item) => appendQueryParam(key, item));
        return;
      }

      queryParams.append(key, String(value));
    };

    if (params instanceof URLSearchParams) {
      params.forEach((value, key) => appendQueryParam(key, value));
    } else if (params && typeof params === 'object') {
      Object.entries(params).forEach(([key, value]) => appendQueryParam(key, value));
    }

    const queryString = queryParams.toString();
    const baseUrl = `${this.baseURL}${endpoint}`;
    const url = queryString
      ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}${queryString}`
      : baseUrl;
    console.log('📤 API Request:', {
      url,
      method: fetchOptions.method || 'GET',
      endpoint: endpoint,
      originalEndpoint: originalEndpoint !== endpoint ? originalEndpoint : undefined
    });
    
    // Récupérer le token actuel
    let token = authService.getToken();
    
    // ✅ CORRECTION CRITIQUE : Vérifier si le body est un FormData
    const isFormData = fetchOptions.body instanceof FormData;
    
    // Configuration de la requête
    // ✅ NE PAS définir Content-Type pour FormData (le navigateur le génère automatiquement avec la boundary)
    const config = {
      method: fetchOptions.method || 'GET',
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...fetchOptions.headers,
      },
      ...fetchOptions,
    };

    // Ajouter le token d'authentification s'il existe
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
      console.log('🔑 Token JWT ajouté à la requête');
    }

    // Injecter l'entite active des qu'elle existe.
    // Important : meme les endpoints "permissions/" peuvent avoir besoin
    // du contexte d'entite pour verifier une permission liee a une entite.
    const activeEntity = getActiveEntity();
    const activeEntityId = activeEntity?.id ?? activeEntity;

    if (activeEntityId) {
    config.headers['X-Entity-ID'] = activeEntityId;


      console.log(
        `Entite active injectee: ${activeEntityId}`,
        activeEntity?.raison_sociale ? `(${activeEntity.raison_sociale})` : ''
      );
    } else if (this.requiresEntity(endpoint)) {
      console.log(`Endpoint ${endpoint} necessite une entite mais aucune n'est active`);
    } else {
      console.log(`Endpoint ${endpoint} appele sans entite active`);
    }

    try {
      const response = await fetch(url, config);
      console.log(`📥 API Response: ${response.status} ${response.statusText} pour ${endpoint}`);
      
      // Si la réponse n'est pas OK, on essaie de lire le body d'erreur
      if (!response.ok) {
        let errorData = null;
        let errorText = null;
        
        try {
          // Essayer de parser comme JSON d'abord
          errorData = await response.json();
          console.error('📄 Détails erreur serveur:', errorData);
        } catch (e) {
          // Si ce n'est pas du JSON, lire comme texte
          try {
            errorText = await response.text();
            if (errorText) {
              console.error('📄 Réponse erreur (texte):', errorText);
            }
          } catch (textError) {
            console.error('❌ Impossible de lire la réponse d\'erreur');
          }
        }
        
        // Gestion spécifique des codes d'erreur
        switch (response.status) {
          case 400:
            console.error(`❌ 400 Bad Request sur ${endpoint}`);
            console.error('📄 Détails:', errorData || errorText || 'Aucun détail');
            console.error('📄 Détails COMPLETS:', JSON.stringify(errorData, null, 2)); 
            throw new ApiError(
              errorData?.detail || errorData?.message || errorText || 'Bad Request',
              { status: 400, data: errorData, endpoint, url }
            );
            
          case 401:
            console.warn(`🔐 401 Unauthorized sur ${endpoint}`);
            if (token && await this.tryRefreshToken()) {
              console.log('🔄 Token rafraîchi, réessai...');
              return await this.request(endpoint, options);
            }
            authService.logout();
            if (!this.isPublicEndpoint(endpoint)) {
              setTimeout(() => {
                window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname);
              }, 1000);
            }
            throw new ApiError('Session expirée', { status: 401, endpoint, url });
            
          case 403:
            console.warn(`🚫 403 Forbidden sur ${endpoint}`);
            throw new ApiError('Accès refusé', { status: 403, endpoint, url });
            
          case 404:
            console.warn(`🔍 404 Not Found sur ${endpoint}`);
            console.log(`URL complète: ${url}`);
            
            const isOptionalModule = 
              endpoint.includes('banques-partenaires') || 
              endpoint.includes('taux-change') ||
              endpoint.includes('banques');
              
            if (isOptionalModule) {
              console.warn(`ℹ️ Module optionnel non disponible: ${endpoint} (retourne tableau vide)`);
              return [];
            }
            
            throw new ApiError(`Ressource non trouvée: ${endpoint}`, {
              status: 404,
              endpoint,
              url,
            });
            
          case 405:
            console.error(`⚠️ 405 Method Not Allowed sur ${endpoint}`);
            console.error('📄 Méthode:', config.method);
            console.error('📄 URL:', url);
            console.error('📄 Headers:', config.headers);
            if (isFormData) {
              console.error('📄 FormData détecté - Vérifiez que le backend accepte POST sur cette route');
            }
            throw new ApiError(`Méthode ${config.method} non autorisée pour ${endpoint}`, {
              status: 405,
              endpoint,
              url,
              method: config.method,
            });
            
          case 500:
            console.error(`🔥 500 Server Error sur ${endpoint}`);
            console.error('📄 Détails:', errorData || errorText || 'Aucun détail');
            throw new ApiError(
              errorData?.detail || errorData?.message || errorText || 'Erreur serveur interne',
              { status: 500, data: errorData, endpoint, url }
            );
            
          default:
            let errorMessage = `HTTP error! status: ${response.status}`;
            if (errorData) {
              errorMessage = errorData.detail || errorData.message || JSON.stringify(errorData);
            } else if (errorText) {
              errorMessage = errorText;
            }
            
            throw new ApiError(errorMessage, {
              status: response.status,
              data: errorData,
              endpoint,
              url,
            });
        }
      }

      if (response.status === 204) {
        console.log(`✅ 204 No Content pour ${endpoint}`);
        if (String(config.method || 'GET').toUpperCase() !== 'GET') {
          void invalidateBusinessDataAfterMutation(config);
        }
        return null;
      }

      try {
        const data = await response.json();
        console.log(`✅ Réponse JSON reçue pour ${endpoint}:`, 
          Array.isArray(data) ? `${data.length} items` : 'Objet reçu');
        if (String(config.method || 'GET').toUpperCase() !== 'GET') {
          void invalidateBusinessDataAfterMutation(config);
        }
        return data;
      } catch (e) {
        console.error(`❌ Erreur parsing JSON sur ${endpoint}:`, e);
        throw new ApiError('JSON invalide', { status: response.status, endpoint, url });
      }
      
    } catch (error) {
      // ✅ CORRIGÉ : Gestion des erreurs pour modules optionnels
      if (error.status === 404 && 
          (endpoint.includes('banques-partenaires') || 
           endpoint.includes('taux-change') ||
           endpoint.includes('banques'))) {
        console.warn(`ℹ️ Module optionnel non disponible: ${endpoint} (retourne tableau vide)`);
        return [];
      }
      
      console.error(`❌ API Request failed ${endpoint}:`, error);
      
      if (error.status && error.message) {
        throw error;
      }
      
      throw new ApiError(error.message || 'Erreur réseau', {
        status: 0,
        endpoint,
        url,
        originalError: error,
      });
    }
  }

  async tryRefreshToken() {
    if (this.refreshPromise) {
      return await this.refreshPromise;
    }
    
    this.refreshPromise = (async () => {
      try {
        console.log('🔄 Tentative de rafraîchissement du token...');
        const refreshToken = authService.getRefreshToken();
        
        if (!refreshToken) {
          console.warn('❌ Pas de refresh token disponible');
          return false;
        }
        
        const refreshUrl = `${this.baseURL.replace(/\/$/, '')}/auth/jwt/refresh/`;
        console.log('URL de rafraîchissement:', refreshUrl);
        
        const response = await fetch(refreshUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh: refreshToken }),
        });
        
        if (response.ok) {
          const data = await response.json();
          authService.setToken(data.access);
          console.log('✅ Token rafraîchi avec succès');
          return true;
        } else {
          console.warn('❌ Échec du rafraîchissement', response.status);
          return false;
        }
      } catch (error) {
        console.error('❌ Erreur refresh token:', error);
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();
    
    return await this.refreshPromise;
  }

  isPublicEndpoint(endpoint) {
    return this.publicEndpoints.some(publicEndpoint => 
      endpoint.startsWith(publicEndpoint)
    );
  }

  // Méthodes raccourcies
  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  /**
   * ✅ CORRIGÉ : Méthode post avec gestion automatique de FormData
   */
  post(endpoint, data, options = {}) {
    // Si data est un FormData, on ne le stringifie pas
    const isFormData = data instanceof FormData;
    const body = isFormData ? data : JSON.stringify(data);
    
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      body: body,
    });
  }

  /**
   * ✅ CORRIGÉ : Méthode put avec gestion automatique de FormData
   */
  put(endpoint, data, options = {}) {
    // Si data est un FormData, on ne le stringifie pas
    const isFormData = data instanceof FormData;
    const body = isFormData ? data : JSON.stringify(data);
    
    return this.request(endpoint, {
      ...options,
      method: 'PUT',
      body: body,
    });
  }

  patch(endpoint, data, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }

  /**
   * ✅ CORRIGÉ : Méthode upload dédiée pour FormData
   */
  upload(endpoint, formData, options = {}) {
    const config = {
      ...options,
      method: 'POST',
      headers: {
        ...options.headers,
      },
      body: formData,
    };
    
    // ✅ Supprimer Content-Type pour que le navigateur le génère avec la boundary
    delete config.headers['Content-Type'];
    return this.request(endpoint, config);
  }

  /**
   * ✅ CORRIGÉ : Méthode download avec injection de l'entité active
   */
  download(endpoint, options = {}) {
    const config = {
      ...options,
      method: 'GET',
      headers: {
        ...options.headers,
      },
    };
    
    // ✅ Ajouter le token JWT
    const token = authService.getToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
      console.log('🔑 Token JWT ajouté au téléchargement');
    }
    
    // ✅ AJOUTER l'entité active (crucial pour la permission)
    const activeEntity = getActiveEntity();
    const activeEntityId = activeEntity?.id ?? activeEntity;

    if (activeEntityId) {
    config.headers['X-Entity-ID'] = activeEntityId;

      console.log(`Entite active injectee pour telechargement: ${activeEntityId}`);
    } else {
      console.warn('Telechargement sans entite active - risque de 403');
    }
    
    // Nettoyer l'endpoint
    if (endpoint.startsWith('/')) {
      endpoint = endpoint.substring(1);
    }
    
    const url = `${this.baseURL}${endpoint}`;
    console.log(`📥 Téléchargement: ${url}`);
    
    return fetch(url, config);
  }
  
  async testConnection() {
    console.log('🔧 Test de connexion API...');
    try {
      const response = await fetch(this.baseURL);
      console.log('Status racine:', response.status);
      return response.ok;
    } catch (error) {
      console.error('❌ Erreur connexion:', error);
      return false;
    }
  }
  
  getConfig() {
    return {
      baseURL: this.baseURL,
      hasToken: !!authService.getToken(),
    };
  }
}

export const apiClient = new ApiClient();

export const useApiClient = () => {
  return {
    get: apiClient.get.bind(apiClient),
    post: apiClient.post.bind(apiClient),
    put: apiClient.put.bind(apiClient),
    patch: apiClient.patch.bind(apiClient),
    delete: apiClient.delete.bind(apiClient),
    upload: apiClient.upload.bind(apiClient),
    download: apiClient.download.bind(apiClient),
    testConnection: apiClient.testConnection.bind(apiClient),
    getConfig: apiClient.getConfig.bind(apiClient),
  };
};
