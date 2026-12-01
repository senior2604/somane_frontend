import {
  SESSION_KEYS,
  clearSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  isAuthenticated,
  setSession,
} from './session';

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

  test('clearSession efface toutes les clés, y compris les anciennes', () => {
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

    clearSession();

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(isAuthenticated()).toBe(false);
  });
});
