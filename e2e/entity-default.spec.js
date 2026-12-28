/* eslint-disable testing-library/prefer-screen-queries */
const { test, expect } = require('@playwright/test');

const entities = [
  { id: 101, raison_sociale: 'Entité Alpha', statut: true },
  { id: 202, raison_sociale: 'Entité Bêta', statut: true },
];

async function installEntityApi(page, state) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path.endsWith('/auth/jwt/create/')) {
      const activeId = state.defaultInvalid ? entities[1].id : (state.defaultId || entities[0].id);
      const loginEntities = state.defaultInvalid ? [entities[1]] : entities;
      await route.fulfill({ json: {
        access: 'e2e-access-token-entity-default',
        refresh: 'e2e-refresh-token-entity-default',
        user: {
          id: 44,
          email: 'entity-user@example.test',
          entites: loginEntities.map((entity) => ({
            ...entity,
            defaut: Boolean(state.defaultConfigured && !state.defaultInvalid && entity.id === state.defaultId),
          })),
          entite_active: activeId,
          default_entity_configured: state.defaultConfigured,
          default_entity_invalid: state.defaultInvalid,
        },
      } });
      return;
    }

    if (path.endsWith('/security/me/')) {
      await route.fulfill({ json: { user: { id: 44, is_superuser: Boolean(state.superuser) }, permissions: {}, menus: [] } });
      return;
    }

    if (path.endsWith('/auth/users/me/')) {
      await route.fulfill({ json: { id: 44, email: 'entity-user@example.test', first_name: 'Test' } });
      return;
    }

    if (path.endsWith('/set-default/')) {
      const id = Number(path.match(/\/entites\/(\d+)\/set-default\/$/)?.[1]);
      state.setDefaultCalls.push(id);
      if (state.failSetDefault) {
        await route.fulfill({ status: 503, json: { detail: 'Unavailable' } });
      } else {
        state.defaultId = id;
        state.defaultConfigured = true;
        state.defaultInvalid = false;
        await route.fulfill({ json: { entite_active: { id } } });
      }
      return;
    }

    if (path.endsWith('/entites/')) {
      await route.fulfill({ json: entities });
      return;
    }

    if (/\/entites\/\d+\/$/.test(path)) {
      await route.fulfill({ json: entities.find((entity) => entity.id === Number(path.match(/\d+/)?.[0])) || entities[0] });
      return;
    }

    await route.fulfill({ json: { results: [], count: 0 } });
  });
}

async function signIn(page) {
  await page.goto('/login');
  await page.getByPlaceholder('Adresse email').fill('entity-user@example.test');
  await page.getByPlaceholder('Mot de passe').fill('test-password');
  await page.getByRole('button', { name: 'Connexion' }).click();
}

async function signOut(page) {
  await page.getByRole('button', { name: 'Ouvrir le menu utilisateur' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test('première sélection devient le défaut et la connexion suivante l’ouvre directement', async ({ page }) => {
  const state = { defaultId: null, defaultConfigured: false, defaultInvalid: false, setDefaultCalls: [] };
  await installEntityApi(page, state);

  await signIn(page);
  await expect(page).toHaveURL(/\/select-entite$/);
  await page.getByRole('row').filter({ hasText: 'Entité Bêta' }).getByRole('button', { name: 'Sélectionner' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button', { name: /Entité Bêta/ })).toBeVisible();
  await expect.poll(() => state.defaultId).toBe(202);
  expect(state.setDefaultCalls).toEqual([202]);

  await signOut(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button', { name: /Entité Bêta/ })).toBeVisible();
  expect(state.setDefaultCalls).toEqual([202]);
});

test('le changement via le header reste temporaire et le prochain login reprend le défaut', async ({ page }) => {
  const state = { defaultId: 101, defaultConfigured: true, defaultInvalid: false, setDefaultCalls: [] };
  await installEntityApi(page, state);

  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('button', { name: /Entité Alpha/ }).click();
  await page.getByRole('button', { name: /Entité Bêta/ }).click();
  await expect(page.getByRole('button', { name: /Entité Bêta/ })).toBeVisible();
  expect(state.setDefaultCalls).toEqual([]);

  await signOut(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button', { name: /Entité Alpha/ })).toBeVisible();
  expect(state.defaultId).toBe(101);
  expect(state.setDefaultCalls).toEqual([]);
});

test('défaut devenu inaccessible affiche un avertissement et le nouveau choix le remplace', async ({ page }) => {
  const state = { defaultId: 101, defaultConfigured: true, defaultInvalid: true, setDefaultCalls: [] };
  await installEntityApi(page, state);

  await signIn(page);
  await expect(page).toHaveURL(/\/select-entite$/);
  await expect(page.getByRole('alert')).toContainText('Votre entité par défaut n’est plus accessible');
  await page.getByRole('row').filter({ hasText: 'Entité Bêta' }).getByRole('button', { name: 'Sélectionner' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect.poll(() => state.defaultId).toBe(202);
  expect(state.setDefaultCalls).toEqual([202]);
});

test('échec de persistance avertit sans empêcher l’accès au tableau de bord', async ({ page }) => {
  const state = { defaultId: null, defaultConfigured: false, defaultInvalid: false, failSetDefault: true, setDefaultCalls: [] };
  await installEntityApi(page, state);

  await signIn(page);
  await expect(page).toHaveURL(/\/select-entite$/);
  await page.getByRole('row').filter({ hasText: 'Entité Bêta' }).getByRole('button', { name: 'Sélectionner' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('status')).toContainText('n’a pas pu être enregistré comme entité par défaut');
});

test('une entité est auto-sélectionnée sans appel de persistance', async ({ page }) => {
  const state = { defaultId: null, defaultConfigured: false, defaultInvalid: false, setDefaultCalls: [] };
  await installEntityApi(page, state);
  await page.route('**/api/entites/', (route) => route.fulfill({ json: [entities[0]] }));

  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(state.setDefaultCalls).toEqual([]);
});

test('aucune entité mène toujours à la page dédiée', async ({ page }) => {
  const state = { defaultId: null, defaultConfigured: false, defaultInvalid: false, setDefaultCalls: [] };
  await installEntityApi(page, state);
  await page.route('**/api/entites/', (route) => route.fulfill({ json: [] }));

  await signIn(page);
  await expect(page).toHaveURL(/\/no-entite$/);
});

test('le superutilisateur conserve le choix manuel et ne persiste pas le défaut', async ({ page }) => {
  const state = { defaultId: 101, defaultConfigured: true, defaultInvalid: false, superuser: true, setDefaultCalls: [] };
  await installEntityApi(page, state);

  await signIn(page);
  await expect(page).toHaveURL(/\/select-entite$/);
  await page.getByRole('row').filter({ hasText: 'Entité Bêta' }).getByRole('button', { name: 'Sélectionner' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(state.setDefaultCalls).toEqual([]);
});
