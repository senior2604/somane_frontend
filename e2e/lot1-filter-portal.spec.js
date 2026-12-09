const { test, expect } = require('@playwright/test');

const frameworksFixture = [
  { id: 1, code: 'SYS', name: 'Référentiel SYS', active: true, country: 'Togo' },
  { id: 2, code: 'OHADA', name: 'Référentiel OHADA', active: false, country: 'Bénin' },
];
const typesFixture = [
  { id: 11, code: 'ASSET', name: 'Nature active', active: true, default_balance_type: 'debit', allow_reconciliation: true, framework: 1 },
  { id: 12, code: 'LIABILITY', name: 'Nature inactive', active: false, default_balance_type: 'credit', allow_reconciliation: false, framework: 1 },
];
const accountsFixture = [
  { id: 101, code: '101000', name: 'Compte actif', active: true, reconcile: true, framework: 1, type: 11 },
  { id: 102, code: '201000', name: 'Compte passif', active: false, reconcile: false, framework: 1, type: 12 },
];

const lot1FilterCases = [
  {
    name: 'Comptes', path: '/comptabilite/accounts',
    searchText: 'Compte actif', searchExpected: 'Compte actif', searchHidden: 'Compte passif', sortable: true,
    groupingField: 'Classe / Groupe',
    searchRequest: 'Compte actif',
    apply: async (page) => {
      await page.getByRole('combobox').nth(3).click();
      await page.getByRole('option', { name: 'Inactifs' }).click();
    },
    expectFiltered: async (page, requests) => {
      await expect.poll(() => requests.some((request) => request.active === 'false')).toBe(true);
      await expect(page.getByText('Compte actif')).toHaveCount(0);
      await expect(page.getByText('Compte passif')).toBeVisible();
    },
    clear: async (page) => {
      await page.getByRole('combobox').nth(3).click();
      await page.getByRole('option', { name: 'Tous' }).click();
    },
    expectRestored: async (page) => {
      await expect(page.getByText('Compte actif')).toBeVisible();
      await expect(page.getByText('Compte passif')).toBeVisible();
    },
  },
  {
    name: 'Plans comptables', path: '/comptabilite/plans',
    searchText: 'Compte actif', searchExpected: 'Compte actif', searchHidden: 'Compte passif', sortable: false,
    groupingField: null,
    apply: async (page) => {
      await page.getByRole('combobox').nth(2).click();
      await page.getByRole('option', { name: 'Inactifs' }).click();
    },
    expectFiltered: async (page) => {
      await expect(page.getByText('Compte actif')).toHaveCount(0);
      await expect(page.getByText('Compte passif')).toBeVisible();
    },
    clear: async (page) => {
      await page.getByRole('combobox').nth(2).click();
      await page.getByRole('option', { name: 'Tous' }).click();
    },
    expectRestored: async (page) => {
      await expect(page.getByText('Compte actif')).toBeVisible();
      await expect(page.getByText('Compte passif')).toBeVisible();
    },
  },
  {
    name: 'Référentiels', path: '/comptabilite/frameworks',
    searchText: 'OHADA', searchExpected: 'Référentiel OHADA', searchHidden: 'Référentiel SYS', sortable: true,
    groupingField: 'Pays',
    apply: (page) => page.getByRole('button', { name: 'Inactifs', exact: true }).click(),
    expectFiltered: async (page) => {
      await expect(page.getByText('Référentiel SYS')).toHaveCount(0);
      await expect(page.getByText('Référentiel OHADA')).toBeVisible();
    },
    clear: (page) => page.getByRole('button', { name: 'Tous', exact: true }).click(),
    expectRestored: async (page) => {
      await expect(page.getByText('Référentiel SYS')).toBeVisible();
      await expect(page.getByText('Référentiel OHADA')).toBeVisible();
    },
  },
  {
    name: 'Groupes de comptes', path: '/comptabilite/groups',
    searchText: 'Groupe SYS', searchExpected: 'Groupe SYS', searchHidden: 'Groupe OHADA', sortable: false,
    groupingField: null,
    apply: async (page) => {
      await page.getByRole('combobox').click();
      await page.getByRole('option', { name: 'OHADA - Référentiel OHADA' }).click();
    },
    expectFiltered: async (page, requests) => {
      await expect.poll(() => requests.some((request) => request.endpoint === 'groups' && request.params.framework === '2')).toBe(true);
      await expect(page.getByText('Groupe SYS')).toHaveCount(0);
      await expect(page.getByText('Groupe OHADA')).toBeVisible();
    },
    clear: async (page) => {
      await page.getByRole('combobox').click();
      await page.getByRole('option', { name: 'SYS - Référentiel SYS' }).click();
    },
    expectRestored: async (page) => {
      await expect(page.getByText('Groupe SYS')).toBeVisible();
      await expect(page.getByText('Groupe OHADA')).toHaveCount(0);
    },
  },
  {
    name: 'Types de comptes', path: '/comptabilite/types',
    searchText: 'Nature active', searchExpected: 'Nature active', searchHidden: 'Nature inactive', sortable: true,
    groupingField: 'Groupe / Classe',
    apply: async (page) => {
      await page.getByRole('combobox').nth(1).click();
      await page.getByRole('option', { name: 'Inactifs' }).click();
    },
    expectFiltered: async (page) => {
      await expect(page.getByText('Nature active')).toHaveCount(0);
      await expect(page.getByText('Nature inactive')).toBeVisible();
    },
    clear: async (page) => {
      await page.getByRole('combobox').nth(1).click();
      await page.getByRole('option', { name: 'Tous' }).click();
    },
    expectRestored: async (page) => {
      await expect(page.getByText('Nature active')).toBeVisible();
      await expect(page.getByText('Nature inactive')).toBeVisible();
    },
  },
  {
    name: 'Journaux', path: '/comptabilite/journaux',
    searchText: 'Journal actif', searchExpected: 'Journal actif', searchHidden: 'Journal inactif', sortable: true,
    groupingField: 'Type',
    apply: (page) => page.getByRole('button', { name: 'Inactifs', exact: true }).click(),
    expectFiltered: async (page) => {
      await expect(page.getByText('Journal actif')).toHaveCount(0);
      await expect(page.getByText('Journal inactif')).toBeVisible();
    },
    clear: (page) => page.getByRole('button', { name: 'Effacer les filtres' }).click(),
    expectRestored: async (page) => {
      await expect(page.getByText('Journal actif')).toBeVisible();
      await expect(page.getByText('Journal inactif')).toBeVisible();
    },
  },
  {
    name: 'Séquences', path: '/comptabilite/sequences',
    searchText: 'Pièces comptables', searchExpected: 'Pièces comptables', sortable: true,
    groupingField: 'Document',
    apply: (page) => page.getByRole('button', { name: 'Configurées', exact: true }).click(),
    expectFiltered: async (page) => {
      await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(1);
    },
    clear: (page) => page.getByRole('button', { name: 'Tous', exact: true }).click(),
    expectRestored: async (page) => {
      await expect(page.locator('.somane-list-table tbody tr')).toHaveCount(6);
    },
  },
];

test.describe('Lot 1 - comportement des filtres', () => {
  for (const scenario of lot1FilterCases) {
    test(`${scenario.name}: le filtre agit puis son retrait restaure les lignes`, async ({ page }) => {
      const requests = [];
      await page.addInitScript(() => {
        localStorage.setItem('access_token', 'playwright-filter-test-token');
        localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
        localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
        localStorage.setItem('entiteActive', '1');
        sessionStorage.clear();
      });
      await page.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        const params = Object.fromEntries(url.searchParams.entries());
        const reply = (data) => route.fulfill({ json: { count: data.length, results: data } });
        if (url.pathname.endsWith('/compta/frameworks/')) return reply(frameworksFixture);
        if (url.pathname.endsWith('/compta/accounts/plan-light/')) {
          return route.fulfill({ json: { groups: [], accounts: accountsFixture } });
        }
        if (url.pathname.endsWith('/compta/accounts/')) {
          requests.push({ endpoint: 'accounts', ...params });
          const data = accountsFixture.filter((account) => (
            (!params.active || String(account.active) === params.active)
            && (!params.type || String(account.type) === params.type)
            && (!params.search || `${account.code} ${account.name}`.toLocaleLowerCase().includes(params.search.toLocaleLowerCase()))
          ));
          return reply(data);
        }
        if (url.pathname.endsWith('/compta/groups/')) {
          requests.push({ endpoint: 'groups', params });
          return reply([{
            id: Number(params.framework) === 2 ? 202 : 201,
            code: Number(params.framework) === 2 ? 'OHADA-G' : 'SYS-G',
            name: Number(params.framework) === 2 ? 'Groupe OHADA' : 'Groupe SYS',
            framework: Number(params.framework) || 1,
            sequence: 1,
          }]);
        }
        if (url.pathname.endsWith('/compta/types/')) return reply(typesFixture);
        if (url.pathname.endsWith('/compta/journals/')) {
          return reply([
            { id: 301, code: 'VEN', name: 'Journal actif', active: true, type: { id: 1, code: 'VTE', name: 'Ventes' } },
            { id: 302, code: 'ACH', name: 'Journal inactif', active: false, type: { id: 2, code: 'ACH', name: 'Achats' } },
          ]);
        }
        if (url.pathname.endsWith('/compta/journal-types/')) {
          return reply([{ id: 1, code: 'VTE', name: 'Ventes' }, { id: 2, code: 'ACH', name: 'Achats' }]);
        }
        if (url.pathname.endsWith('/sequences/')) {
          return reply([{ id: 501, code: 'account.move', prefix: 'VTE/', active: true, current_number: 4, padding: 5 }]);
        }
        if (url.pathname.includes('/api/')) return reply([]);
        return route.continue();
      });

      await page.goto(scenario.path);
      await expect(page.locator('.somane-list-pagination')).toBeVisible();
      await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
      await scenario.apply(page);
      await scenario.expectFiltered(page, requests);
      await scenario.clear(page);
      await scenario.expectRestored(page);

      const searchInput = page.locator('.somane-list-search__input');
      await searchInput.fill(scenario.searchText);
      if (scenario.searchRequest) {
        await expect.poll(() => requests.some((request) => request.search === scenario.searchRequest)).toBe(true);
      }
      await expect(page.getByText(scenario.searchExpected).first()).toBeVisible();
      if (scenario.searchHidden) await expect(page.getByText(scenario.searchHidden)).toHaveCount(0);
      await searchInput.fill('');
      await scenario.expectRestored(page);

      const sortButtons = page.locator('.somane-list-table__sort-button');
      if (!scenario.sortable) {
        await expect(sortButtons).toHaveCount(0);
      } else {
        const firstSortButton = sortButtons.first();
        await firstSortButton.click();
        const header = firstSortButton.locator('xpath=ancestor::th');
        const firstSort = await header.getAttribute('aria-sort');
        expect(['ascending', 'descending']).toContain(firstSort);
        await firstSortButton.click();
        await expect(header).not.toHaveAttribute('aria-sort', firstSort);
      }

      const openFiltersButton = page.getByRole('button', { name: 'Ouvrir les filtres' });
      if (await openFiltersButton.count()) await openFiltersButton.click();
      const groupingSection = page.locator('.somane-search-panel__section').nth(1);
      if (!scenario.groupingField) {
        await expect(groupingSection.locator('button')).toHaveCount(0);
      } else {
        const groupingButton = groupingSection.getByRole('button', { name: new RegExp(scenario.groupingField) });
        await expect(groupingButton).toBeVisible();
        await groupingButton.click();
        await expect(groupingButton).toHaveAttribute('aria-pressed', 'true');
        await page.getByRole('button', { name: 'Fermer les filtres' }).click();
        await page.getByRole('button', { name: 'Kanban' }).click();
        await expect(page.locator('.somane-kanban__heading').first()).toBeVisible();
      }
    });
  }
});

test('le regroupement déclaré par le preset est appliqué aux cartes Kanban', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-grouping-test-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/compta/frameworks/')) {
      await route.fulfill({ json: { count: frameworksFixture.length, results: frameworksFixture } });
    } else if (url.pathname.includes('/api/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
    } else {
      await route.continue();
    }
  });

  await page.goto('/comptabilite/frameworks');
  await expect(page.getByText('Référentiel SYS')).toBeVisible();
  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  const groupingSection = page.locator('.somane-search-panel__section').nth(1);
  const countryGrouping = groupingSection.getByRole('button', { name: /Pays/ });
  await expect(countryGrouping).toBeVisible();
  await countryGrouping.click();
  await expect(groupingSection.getByRole('button', { name: /Pays/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fermer les filtres' }).click();
  await page.getByRole('button', { name: 'Kanban' }).click();
  await expect(page.locator('.somane-kanban__heading').filter({ hasText: 'Togo' })).toBeVisible();
  await expect(page.locator('.somane-kanban__heading').filter({ hasText: 'Bénin' })).toBeVisible();
});

test('un favori restaure le filtre métier et le regroupement', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-favorite-test-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/compta/frameworks/')) {
      await route.fulfill({ json: { count: frameworksFixture.length, results: frameworksFixture } });
    } else if (url.pathname.includes('/api/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
    } else {
      await route.continue();
    }
  });

  await page.goto('/comptabilite/frameworks');
  await expect(page.getByText('Référentiel SYS')).toBeVisible();
  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await page.getByRole('button', { name: 'Inactifs', exact: true }).click();
  const groupingSection = page.locator('.somane-search-panel__section').nth(1);
  await groupingSection.getByRole('button', { name: /Pays/ }).click();
  await page.getByRole('textbox', { name: 'Nom du favori de recherche' }).fill('Filtre inactif par pays');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Filtre inactif par pays', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Tous', exact: true }).click();
  await groupingSection.getByRole('button', { name: 'Effacer les regroupements' }).click();
  await expect(page.getByText('Référentiel SYS')).toBeVisible();
  await expect(groupingSection.getByRole('button', { name: /Pays/ })).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'Filtre inactif par pays', exact: true }).click();
  await expect(page.getByText('Référentiel SYS')).toHaveCount(0);
  await expect(page.getByText('Référentiel OHADA')).toBeVisible();
  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await expect(page.locator('.somane-search-panel__section').nth(1).getByRole('button', { name: /Pays/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fermer les filtres' }).click();
  await page.getByRole('button', { name: 'Kanban' }).click();
  await expect(page.locator('.somane-kanban__heading').filter({ hasText: 'Bénin' })).toBeVisible();
  await expect(page.locator('.somane-kanban__heading').filter({ hasText: 'Togo' })).toHaveCount(0);
});

test('un favori restaure aussi sa recherche même si celle-ci est représentée par sa puce', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-favorite-search-test-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/compta/frameworks/')) {
      await route.fulfill({ json: { count: frameworksFixture.length, results: frameworksFixture } });
    } else if (url.pathname.includes('/api/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
    } else {
      await route.continue();
    }
  });

  await page.goto('/comptabilite/frameworks');
  await expect(page.getByText('Référentiel SYS')).toBeVisible();
  const search = page.locator('.somane-list-search__input');
  await search.fill('Togo');
  await expect(page.getByText('Référentiel OHADA')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await page.getByRole('textbox', { name: 'Nom du favori de recherche' }).fill('Recherche Togo');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Recherche Togo', exact: true })).toBeVisible();

  await search.fill('');
  await expect(page.getByText('Référentiel OHADA')).toBeVisible();
  await page.getByRole('button', { name: 'Recherche Togo', exact: true }).click();
  await expect(page.locator('.somane-list-search__favorite-chip')).toContainText('Recherche Togo');
  await expect(page.getByText('Référentiel SYS')).toBeVisible();
  await expect(page.getByText('Référentiel OHADA')).toHaveCount(0);
});

test('un filtre Select dans le panneau commun applique son choix sans fermer le panneau', async ({ page }) => {
  const requests = [];
  const frameworks = [
    { id: 1, code: 'SYS', name: 'Référentiel SYS', active: true },
  ];
  const types = [
    { id: 11, code: 'ASSET', name: 'Actif', active: true },
    { id: 12, code: 'LIABILITY', name: 'Passif', active: true },
  ];
  const accounts = [
    { id: 101, code: '101000', name: 'Compte actif', active: true, reconcile: true, framework: 1, type: 11 },
    { id: 102, code: '201000', name: 'Compte passif', active: true, reconcile: false, framework: 1, type: 12 },
  ];

  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-filter-test-token');
    localStorage.setItem('user_data', JSON.stringify({ id: 1, username: 'e2e', company_id: 1 }));
    localStorage.setItem('currentEntite', JSON.stringify({ id: 1, raison_sociale: 'Entité E2E', currency_detail: { code: 'XOF' } }));
    localStorage.setItem('entiteActive', '1');
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const params = Object.fromEntries(url.searchParams.entries());
    if (url.pathname.endsWith('/compta/frameworks/')) {
      await route.fulfill({ json: { count: frameworks.length, results: frameworks } });
    } else if (url.pathname.endsWith('/compta/types/')) {
      await route.fulfill({ json: { count: types.length, results: types } });
    } else if (url.pathname.endsWith('/compta/groups/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
    } else if (url.pathname.endsWith('/compta/accounts/')) {
      requests.push(params);
      const filtered = accounts.filter((account) => !params.type || String(account.type) === String(params.type));
      await route.fulfill({ json: { count: filtered.length, results: filtered } });
    } else if (url.pathname.includes('/api/')) {
      await route.fulfill({ json: { count: 0, results: [] } });
    } else {
      await route.continue();
    }
  });

  await page.goto('/comptabilite/accounts');
  await expect(page.getByText('Compte actif')).toBeVisible();
  await expect(page.getByText('Compte passif')).toBeVisible();

  await page.getByRole('button', { name: 'Ouvrir les filtres' }).click();
  await page.getByRole('combobox').nth(1).click();
  await page.getByRole('option', { name: 'Passif' }).click();

  await expect(page.getByRole('button', { name: 'Fermer les filtres' })).toBeVisible();
  await expect(page.getByText('Compte passif')).toBeVisible();
  await expect(page.getByText('Compte actif')).toHaveCount(0);
  await expect.poll(() => requests.some((request) => request.type === '12')).toBe(true);

  await page.getByRole('combobox').nth(1).click();
  await page.getByRole('option', { name: 'Toutes' }).click();
  await expect(page.getByText('Compte actif')).toBeVisible();
  await expect(page.getByText('Compte passif')).toBeVisible();
});
