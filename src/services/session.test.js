import {
  SESSION_KEYS,
  clearSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  isAuthenticated,
  setSession,
} from './session';
import {
  businessCacheKey,
  clearBusinessCachesOnIdentityChange,
} from './businessCacheScope';
import useAccountStore from '../stores/comptabilite/accountStore';
import useFrameworkStore from '../stores/comptabilite/frameworkStore';
import useGroupStore from '../stores/comptabilite/groupStore';
import useTypeStore from '../stores/comptabilite/typeStore';
import useComptaStore from '../stores/comptaStore';

const LONG_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxfQ.signature-longue';

describe('services/session', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  test('setSession écrit la clé canonique et la clé de compatibilité', () => {
    setSession({ access: LONG_TOKEN, refresh: `${LONG_TOKEN}-refresh` });

    expect(localStorage.getItem(SESSION_KEYS.access)).toBe(LONG_TOKEN);
    expect(localStorage.getItem('accessToken')).toBe(LONG_TOKEN);
    expect(getAccessToken()).toBe(LONG_TOKEN);
    expect(isAuthenticated()).toBe(true);
  });

  test('getAccessToken lit les anciennes clés (compatibilité)', () => {
    localStorage.setItem('accessToken', LONG_TOKEN);

    expect(getAccessToken()).toBe(LONG_TOKEN);
  });

  test('getRefreshToken lit refreshToken et refresh', () => {
    localStorage.setItem('refresh', `${LONG_TOKEN}-refresh`);

    expect(getRefreshToken()).toBe(`${LONG_TOKEN}-refresh`);
  });

  test('les valeurs trop courtes ne sont pas considérées comme une session', () => {
    localStorage.setItem(SESSION_KEYS.access, 'abc');

    expect(getAccessToken()).toBeNull();
    expect(isAuthenticated()).toBe(false);
  });

  test('getStoredUser lit user_data puis user, sans planter sur du JSON invalide', () => {
    localStorage.setItem('user', JSON.stringify({ email: 'a@b.c' }));
    expect(getStoredUser()).toEqual({ email: 'a@b.c' });

    localStorage.setItem(SESSION_KEYS.user, '{pas du json');
    expect(getStoredUser()).toEqual({ email: 'a@b.c' });
  });

  test('clearSession efface les jetons et données métier mais conserve favoris et préférences', () => {
    [
      SESSION_KEYS.access,
      SESSION_KEYS.refresh,
      SESSION_KEYS.user,
      SESSION_KEYS.security,
      SESSION_KEYS.entity,
      'accessToken',
      'refreshToken',
      'token',
      'access',
      'user',
      'currentEntite',
      'entiteSelectedAt',
      'userEntites',
      'authToken',
    ].forEach((key) => localStorage.setItem(key, 'valeur'));
    sessionStorage.setItem(SESSION_KEYS.access, LONG_TOKEN);
    const paymentKey = businessCacheKey('payments:list');
    sessionStorage.setItem(paymentKey, JSON.stringify([{ id: 'confidentiel-A' }]));
    sessionStorage.setItem('somane:payments:list-cache:v2', JSON.stringify({ rows: [{ id: 'legacy-A' }] }));
    sessionStorage.setItem('somane:payment-methods:list-cache:v3', JSON.stringify({ rows: [{ id: 'legacy-method-A' }] }));
    sessionStorage.setItem('somane:assets:list-cache:v1', JSON.stringify({ rows: [{ id: 'legacy-asset-A' }] }));
    sessionStorage.setItem('somane:asset-categories:list-cache:v1', JSON.stringify({ rows: [{ id: 'legacy-category-A' }] }));
    sessionStorage.setItem('somane:loans:list-cache:v1', JSON.stringify({ rows: [{ id: 'legacy-loan-A' }] }));
    localStorage.setItem('somane:search-favorites:payments', JSON.stringify([{ name: 'Favori' }]));
    localStorage.setItem('compta-lettrage-auto-groups-entity-A', JSON.stringify(['Journal de ventes']));
    localStorage.setItem('erp_language', 'fr_FR');

    clearSession();

    expect(localStorage.getItem(SESSION_KEYS.access)).toBeNull();
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEYS.access)).toBeNull();
    expect(sessionStorage.getItem(paymentKey)).toBeNull();
    expect(sessionStorage.getItem('somane:payments:list-cache:v2')).toBeNull();
    expect(sessionStorage.getItem('somane:payment-methods:list-cache:v3')).toBeNull();
    expect(sessionStorage.getItem('somane:assets:list-cache:v1')).toBeNull();
    expect(sessionStorage.getItem('somane:asset-categories:list-cache:v1')).toBeNull();
    expect(sessionStorage.getItem('somane:loans:list-cache:v1')).toBeNull();
    expect(localStorage.getItem('somane:search-favorites:payments')).not.toBeNull();
    expect(localStorage.getItem('compta-lettrage-auto-groups-entity-A')).not.toBeNull();
    expect(localStorage.getItem('erp_language')).toBe('fr_FR');
    expect(isAuthenticated()).toBe(false);
  });

  test('les clés métier isolent utilisateur et entité', () => {
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    const keyA = businessCacheKey('payments:list');

    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-B' }));
    const entityBKey = businessCacheKey('payments:list');
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-B' }));
    const userBKey = businessCacheKey('payments:list');

    expect(entityBKey).not.toBe(keyA);
    expect(userBKey).not.toBe(entityBKey);

    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    localStorage.setItem('entiteActive', 'entity-B');
    expect(businessCacheKey('payments:list')).toBe(userBKey);
  });

  test('un changement d’identité efface les caches métier sans toucher aux favoris', () => {
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    const oldKey = businessCacheKey('assets:list');
    sessionStorage.setItem(oldKey, JSON.stringify([{ id: 'asset-A' }]));
    localStorage.setItem('somane:search-favorites:assets', 'favorite');

    clearBusinessCachesOnIdentityChange(
      { userId: 'user-A', entityId: 'entity-A' },
      { userId: 'user-B', entityId: 'entity-A' },
    );

    expect(sessionStorage.getItem(oldKey)).toBeNull();
    expect(localStorage.getItem('somane:search-favorites:assets')).toBe('favorite');
  });

  test('un changement d’identité réinitialise les stores Zustand comptables', () => {
    useAccountStore.setState({ accounts: [{ id: 'A' }] });
    useFrameworkStore.setState({ frameworks: [{ id: 'A' }] });
    useGroupStore.setState({ groups: [{ id: 'A' }] });
    useTypeStore.setState({ types: [{ id: 'A' }] });
    useComptaStore.setState({ entities: [{ id: 'A' }] });

    clearBusinessCachesOnIdentityChange(
      { userId: 'user-A', entityId: 'entity-A' },
      { userId: 'user-B', entityId: 'entity-A' },
    );

    expect(useAccountStore.getState().accounts).toEqual([]);
    expect(useFrameworkStore.getState().frameworks).toEqual([]);
    expect(useGroupStore.getState().groups).toEqual([]);
    expect(useTypeStore.getState().types).toEqual([]);
    expect(useComptaStore.getState().entities).toEqual([]);
  });
});
