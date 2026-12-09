import {
  businessCacheKey,
  businessContextStorageKey,
  clearBusinessCaches,
  createBusinessCacheMap,
  frameworkSelectionKey,
  readFrameworkSelection,
  writeFrameworkSelection,
} from './businessCacheScope';
import { navigationMemory } from '../utils/navigationMemory';

describe('business cache identity keys', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('user_data', JSON.stringify({ id: 17 }));
  });

  it('scopes the same resource by user, entity, and canonical request parameters', () => {
    localStorage.setItem('currentEntite', JSON.stringify({ id: 41 }));
    const key = businessCacheKey('accounting.move-lines', 41, { page: 1, ordering: '-date' });
    expect(key).toContain(':17:41:accounting.move-lines:');
    expect(key).toBe(businessCacheKey('accounting.move-lines', 41, { ordering: '-date', page: 1 }));
    expect(key).not.toBe(businessCacheKey('accounting.move-lines', 42, { page: 1, ordering: '-date' }));
    localStorage.setItem('user_data', JSON.stringify({ id: 18 }));
    expect(key).not.toBe(businessCacheKey('accounting.move-lines', 41, { page: 1, ordering: '-date' }));
  });

  it('ne restaure pas un brouillon de navigation entre utilisateurs ou entités', () => {
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    navigationMemory.save('form-draft:42', { amount: 900, confidential: 'A' });
    navigationMemory.saveReturnContext({ returnTo: '/comptabilite/pieces', memoryKey: 'form-draft:42' });

    localStorage.setItem('user_data', JSON.stringify({ id: 'user-B' }));
    expect(navigationMemory.load('form-draft:42')).toBeNull();
    expect(navigationMemory.getReturnContext()).toBeNull();

    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-B' }));
    expect(navigationMemory.load('form-draft:42')).toBeNull();
    expect(navigationMemory.getReturnContext()).toBeNull();
  });

  it('efface mémoire de navigation et contexte de retour à la déconnexion ou au changement d’entité', () => {
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    navigationMemory.save('form-draft:42', { amount: 900 });
    navigationMemory.saveReturnContext({ returnTo: '/comptabilite/pieces', memoryKey: 'form-draft:42' });
    sessionStorage.setItem('account_list_selected_framework', '401');
    expect(sessionStorage.length).toBeGreaterThan(0);

    clearBusinessCaches();

    expect(sessionStorage.length).toBe(0);
    expect(navigationMemory.load('form-draft:42')).toBeNull();
    expect(navigationMemory.getReturnContext()).toBeNull();
    expect(sessionStorage.getItem('account_list_selected_framework')).toBeNull();
  });

  it('scope les sélections de référentiel et ignore un identifiant étranger au contexte', () => {
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    const frameworksA = [{ id: 10 }, { id: 11 }];
    const selectionKeys = [
      'account_list_selected_framework',
      'group_list_selected_framework',
      'type_list_selected_framework',
      'plan_list_selected_framework',
    ];
    selectionKeys.forEach((selection) => {
      expect(writeFrameworkSelection(selection, 10, frameworksA)).toBe(true);
      expect(readFrameworkSelection(selection, frameworksA)).toBe('10');
    });

    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-B' }));
    selectionKeys.forEach((selection) => {
      expect(sessionStorage.getItem(frameworkSelectionKey(selection))).toBeNull();
      expect(readFrameworkSelection(selection, [{ id: 20 }])).toBe('');
      expect(writeFrameworkSelection(selection, 10, [{ id: 20 }])).toBe(false);
    });

    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    expect(readFrameworkSelection('account_list_selected_framework', [{ id: 20 }])).toBe('');
    expect(sessionStorage.getItem(frameworkSelectionKey('account_list_selected_framework'))).toBeNull();
  });

  it('vide les Maps métier enregistrées lors du nettoyage central', () => {
    const cache = createBusinessCacheMap();
    cache.set(businessCacheKey('journals:list'), [{ id: 1 }]);
    clearBusinessCaches();
    expect(cache.size).toBe(0);
  });

  it('scope les clés des contextes de navigation par utilisateur et entité', () => {
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-A' }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-A' }));
    const keyA = businessContextStorageKey('somane:navigation', 'history');
    localStorage.setItem('currentEntite', JSON.stringify({ id: 'entity-B' }));
    const keyEntityB = businessContextStorageKey('somane:navigation', 'history');
    localStorage.setItem('user_data', JSON.stringify({ id: 'user-B' }));
    const keyUserB = businessContextStorageKey('somane:navigation', 'history');
    expect(new Set([keyA, keyEntityB, keyUserB]).size).toBe(3);
  });

  it('déclare une raison pour chaque exception de persistance', () => {
    const { PERSISTENT_STORAGE_EXCEPTIONS } = require('./businessCacheScope');
    expect(PERSISTENT_STORAGE_EXCEPTIONS.length).toBeGreaterThan(0);
    PERSISTENT_STORAGE_EXCEPTIONS.forEach((exception) => {
      expect(exception.key || exception.keyPrefix).toBeTruthy();
      expect(exception.reason.trim()).not.toBe('');
    });
  });
});
