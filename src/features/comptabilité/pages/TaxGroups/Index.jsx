// src/features/comptabilite/pages/TaxGroups/Index.jsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCopy, FiPlus, FiTrash2 } from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import { taxGroupsIndex } from '../../../../entities/accounting/lot2Indexes';
import {
  FilterClear,
  FilterOption,
  FilterOptions,
  FilterPanel,
  FilterSection,
} from '../../../../components/shared/FilterPanel';
import { useEntity } from '../../../../context/EntityContext';
import useRouteBootstrap from '../../../../hooks/useRouteBootstrap';
import { useUi } from '../../../../context/UiContext';
import { apiClient } from '../../../../services/apiClient';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';

const MEMORY_KEY = 'comptabilite:groupes-taxes:index';
const CACHE_PREFIX = 'comptabilite:groupes-taxes:cache:';
const DEFAULT_COLUMNS = [
  'nom',
  'sequence',
  'pays',
  'compte_du',
  'compte_credit',
  'compte_acompte',
  'sous_total',
];

const asArray = (payload) => {
  const value = payload?.data ?? payload;
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.results)) return value.results;
  if (Array.isArray(value?.data)) return value.data;
  return [];
};

const resolveId = (value) => {
  if (value === null || value === undefined || value === '') return null;
  return typeof value === 'object' ? value.id ?? null : value;
};

const countryName = (country) => (
  country?.nom_fr || country?.nom || country?.name || country?.code || ''
);

const accountText = (group, prefix) => {
  const relation = group[prefix];
  const code = group[`${prefix}_code`] || relation?.code || '';
  const name = group[`${prefix}_name`] || relation?.name || relation?.nom || '';
  return [code, name].filter(Boolean).join(' - ') || '-';
};

const getErrorMessage = (error, fallback) => {
  const payload = error?.response?.data ?? error?.data;
  if (typeof payload === 'string' && payload.trim()) return payload;
  if (payload?.detail) return payload.detail;
  if (payload && typeof payload === 'object') {
    const value = Object.values(payload).flat().find(Boolean);
    if (value) return String(value);
  }
  return error?.message || fallback;
};

const readCache = (key) => {
  try {
    return asArray(JSON.parse(sessionStorage.getItem(key) || '[]'));
  } catch (_error) {
    return [];
  }
};

const writeCache = (key, rows) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(rows));
  } catch (_error) {
    // Le cache ne doit jamais bloquer l'interface.
  }
};

export default function TaxGroupsIndex() {
  const navigate = useNavigate();
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['taxGroups', 'countries']);
  const { activeEntity } = useEntity();
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'comptabilite.AccountTaxGroup', 'list', {
      preferredViewKey: 'somane_ui.accounting_accounttaxgroup_tree',
    }),
    [configuration],
  );
  const companyId = activeEntity?.id;
  const cacheKey = `${CACHE_PREFIX}${companyId || 'global'}`;
  const hasMatchingRouteData = routeData && String(routeData.companyId || '') === String(companyId || '');
  const requestRef = useRef(0);

  const [groups, setGroups] = useState(() => hasMatchingRouteData ? routeData.taxGroups : readCache(cacheKey));
  const [countries, setCountries] = useState(() => Object.fromEntries((hasMatchingRouteData ? routeData.countries : []).map((country) => [String(country.id), country])));
  const [loading, setLoading] = useState(() => !hasMatchingRouteData && readCache(cacheKey).length === 0);
  const [error, setError] = useState(() => routeData?.accountingDataError || '');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);

  const loadCountries = useCallback(async () => {
    try {
      const response = await apiClient.get('/pays/', { params: { page_size: 500 } });
      const map = {};
      asArray(response).forEach((country) => { map[String(country.id)] = country; });
      setCountries(map);
    } catch (_error) {
      // Le pays reste informatif.
    }
  }, []);

  const loadGroups = useCallback(async ({ force = false } = {}) => {
    if (!companyId) {
      setGroups([]);
      setLoading(false);
      return;
    }

    const cached = readCache(cacheKey);
    if (cached.length && !force) {
      setGroups(cached);
      setLoading(false);
    } else if (!cached.length) {
      setLoading(true);
    }

    const version = requestRef.current + 1;
    requestRef.current = version;
    setError('');

    try {
      const response = await apiClient.get('/compta/tax-groups/', {
        params: { company: companyId, page_size: 500 },
      });
      if (version !== requestRef.current) return;
      const rows = asArray(response);
      setGroups(rows);
      writeCache(cacheKey, rows);
    } catch (requestError) {
      if (version !== requestRef.current) return;
      if (!cached.length) setGroups([]);
      setError(getErrorMessage(requestError, 'Impossible de charger les groupes de taxes.'));
    } finally {
      if (version === requestRef.current) setLoading(false);
    }
  }, [cacheKey, companyId]);

  useEffect(() => {
    if (hasMatchingRouteData && consumeRouteData()) {
      setGroups(routeData.taxGroups);
      setCountries(Object.fromEntries(routeData.countries.map((country) => [String(country.id), country])));
      setSelectedIds([]);
      setPage(1);
      setError(routeData.accountingDataError || '');
      setLoading(false);
      writeCache(cacheKey, routeData.taxGroups);
      return;
    }
    const cached = readCache(cacheKey);
    setGroups(cached);
    setSelectedIds([]);
    setPage(1);
    setLoading(Boolean(companyId) && cached.length === 0);
    loadGroups();
    loadCountries();
  }, [cacheKey, companyId, loadCountries, loadGroups, consumeRouteData, routeData, hasMatchingRouteData]);

  const getCountry = useCallback((group) => {
    if (group.country && typeof group.country === 'object') return group.country;
    return countries[String(resolveId(group.country))] || null;
  }, [countries]);

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    return groups.filter((group) => {
      const country = countryName(getCountry(group));
      const content = [
        group.name,
        group.sequence,
        country,
        accountText(group, 'property_tax_payable_account'),
        accountText(group, 'property_tax_receivable_account'),
        accountText(group, 'property_advance_tax_payment_account'),
        group.preceding_subtotal,
      ].filter(Boolean).join(' ').toLocaleLowerCase('fr');

      if (query && !content.includes(query)) return false;
      return filters.every((filter) => (
        filter.field !== 'country'
        || String(resolveId(group.country)) === filter.value
      ));
    });
  }, [filters, getCountry, groups, search]);

  const addFilter = useCallback((field, value, label) => {
    setFilters((current) => [
      ...current.filter((filter) => filter.id !== `${field}:${value}`),
      { id: `${field}:${value}`, field, value, label },
    ]);
    setPage(1);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`Supprimer ${selectedIds.length} groupe(s) de taxes ?`)) return;
    try {
      await Promise.all(selectedIds.map((id) => apiClient.delete(`/compta/tax-groups/${id}/`)));
      setSuccess(`${selectedIds.length} groupe(s) de taxes supprimé(s).`);
      setSelectedIds([]);
      await loadGroups({ force: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Impossible de supprimer les groupes sélectionnés.'));
    }
  }, [loadGroups, selectedIds]);

  const handleDuplicate = useCallback(async () => {
    if (!selectedIds.length) return;
    try {
      const selected = groups.filter((group) => selectedIds.includes(group.id));
      await Promise.all(selected.map((group) => apiClient.post('/compta/tax-groups/', {
        name: `${group.name || 'Groupe de taxes'} (Copie)`,
        sequence: group.sequence || 10,
        country: resolveId(group.country),
        property_tax_payable_account_id: resolveId(group.property_tax_payable_account),
        property_tax_receivable_account_id: resolveId(group.property_tax_receivable_account),
        property_advance_tax_payment_account_id: resolveId(group.property_advance_tax_payment_account),
        preceding_subtotal: group.preceding_subtotal || '',
      })));
      setSuccess(`${selected.length} groupe(s) de taxes dupliqué(s).`);
      setSelectedIds([]);
      await loadGroups({ force: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Impossible de dupliquer les groupes sélectionnés.'));
    }
  }, [groups, loadGroups, selectedIds]);

  const baseColumns = useMemo(() => [
    {
      id: 'nom',
      label: 'Nom',
      minWidth: 170,
      value: (group) => group.name || '',
      render: (_, group) => (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            navigate(`/comptabilite/tax-groups/${group.id}`, { state: { taxGroupRecord: group } });
          }}
          className="block w-full truncate text-left font-medium text-teal-700 hover:text-purple-700 hover:underline"
          title={group.name}
        >
          {group.name || '-'}
        </button>
      ),
    },
    {
      id: 'sequence',
      label: 'Ordre',
      width: 75,
      numeric: true,
      value: (group) => Number(group.sequence || 0),
    },
    {
      id: 'pays',
      label: 'Pays',
      minWidth: 110,
      value: (group) => countryName(getCountry(group)) || 'Global',
    },
    {
      id: 'compte_du',
      label: 'Compte fiscal à payer',
      minWidth: 170,
      value: (group) => accountText(group, 'property_tax_payable_account'),
    },
    {
      id: 'compte_credit',
      label: 'Compte fiscal à recevoir',
      minWidth: 170,
      value: (group) => accountText(group, 'property_tax_receivable_account'),
    },
    {
      id: 'compte_acompte',
      label: 'Compte des acomptes',
      minWidth: 160,
      value: (group) => accountText(group, 'property_advance_tax_payment_account'),
    },
    {
      id: 'sous_total',
      label: 'Sous-total précédent',
      minWidth: 135,
      value: (group) => group.preceding_subtotal || '',
    },
  ], [getCountry, navigate]);

  const columns = useMemo(() => applyConfiguredListColumns(
    baseColumns,
    configuredList?.fields,
    {
      name: 'nom',
      country: 'pays',
      property_tax_payable_account: 'compte_du',
      property_tax_receivable_account: 'compte_credit',
      property_advance_tax_payment_account: 'compte_acompte',
      preceding_subtotal: 'sous_total',
    },
  ), [baseColumns, configuredList]);
  const configuredColumnIds = useMemo(() => configuredList?.fields?.map((field) => ({
    name: 'nom',
    country: 'pays',
    property_tax_payable_account: 'compte_du',
    property_tax_receivable_account: 'compte_credit',
    property_advance_tax_payment_account: 'compte_acompte',
    preceding_subtotal: 'sous_total',
  }[field.name] || field.name)).filter((id) => baseColumns.some((column) => column.id === id)), [baseColumns, configuredList]);

  useEffect(() => {
    if (configuredColumnIds?.length) setVisibleColumns(configuredColumnIds);
  }, [configuredColumnIds, configuredList?.view?.id]);

  const filterChips = useMemo(() => filters.map((filter) => ({
    id: filter.id,
    label: filter.label,
    source: filter,
  })), [filters]);

  const countryOptions = useMemo(() => Object.values(countries)
    .sort((a, b) => countryName(a).localeCompare(countryName(b), 'fr')), [countries]);

  const renderFilters = useCallback(({ close }) => (
    <FilterPanel>
      <FilterSection title="Pays" bordered={false}>
        <FilterOptions scroll>
          {countryOptions.map((country) => {
            const value = String(country.id);
            const selected = filters.some(
              (filter) => filter.field === 'country' && filter.value === value,
            );
            return (
              <FilterOption
                key={value}
                active={selected}
                onClick={() => addFilter('country', value, countryName(country))}
              >
                {countryName(country)}
              </FilterOption>
            );
          })}
        </FilterOptions>
      </FilterSection>
      {(filters.length > 0 || search.trim()) && (
        <FilterSection>
          <FilterClear
            onClick={() => {
              setFilters([]);
              setSearch('');
              setPage(1);
              close();
            }}
          />
        </FilterSection>
      )}
    </FilterPanel>
  ), [addFilter, countryOptions, filters, search]);

  const selectionActions = useMemo(() => [
    { id: 'duplicate', label: 'Dupliquer', icon: <FiCopy size={13} />, onClick: handleDuplicate },
    { id: 'delete', label: 'Supprimer', icon: <FiTrash2 size={13} />, variant: 'danger', onClick: handleDelete },
  ], [handleDelete, handleDuplicate]);

  const restoreMemory = useCallback((customState, savedState) => {
    if (Array.isArray(customState?.filters)) setFilters(customState.filters);
    if (Array.isArray(savedState?.visibleColumnIds) && savedState.visibleColumnIds.length) {
      setVisibleColumns(savedState.visibleColumnIds);
    }
  }, []);

  return (
    <UnifiedIndexPage
      indexDefinition={taxGroupsIndex}
      title="Groupes de taxes"
      modelName="comptabilite.AccountTaxGroup"
      pageHeader={{ summary: [
        { id: 'total', label: 'Groupes', value: groups.length },
        { id: 'active', label: 'Actifs', value: groups.filter((group) => group.active !== false).length },
        { id: 'inactive', label: 'Inactifs', value: groups.filter((group) => group.active === false).length },
      ] }}
      memoryKey={MEMORY_KEY}
      memoryState={{ filters }}
      onRestoreMemoryState={restoreMemory}
      favoriteState={{ filters }}
      onApplyFavoriteState={(state) => { if (Array.isArray(state?.filters)) setFilters(state.filters); }}
      rows={activeEntity ? filteredGroups : []}
      columns={columns}
      rowKey="id"
      loading={loading && groups.length === 0}
      error={!activeEntity ? 'Sélectionnez une entité pour afficher les groupes de taxes.' : error}
      success={success}
      messageDuration={15000}
      onDismissError={() => setError('')}
      onDismissSuccess={() => setSuccess('')}
      emptyText="Aucun groupe de taxes"
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPage(1); }}
      searchPlaceholder="Rechercher un groupe de taxes..."
      filterChips={filterChips}
      onRemoveFilterChip={(chip) => {
        setFilters((current) => current.filter((filter) => filter.id !== chip.source.id));
        setPage(1);
      }}
      renderFilters={renderFilters}
      primaryAction={{
        label: 'Nouveau groupe',
        icon: <FiPlus size={14} />,
        onClick: () => navigate('/comptabilite/tax-groups/create'),
      }}
      selectable={Boolean(activeEntity)}
      selectedRowKeys={selectedIds}
      onSelectionChange={setSelectedIds}
      selectionActions={selectionActions}
      renderSelectionSummary={() => <span>{selectedIds.length} groupe(s) sélectionné(s)</span>}
      onRowOpen={(group, { saveNow }) => {
        saveNow();
        navigate(`/comptabilite/tax-groups/${group.id}`, { state: { taxGroupRecord: group } });
      }}
      page={page}
      onPageChange={setPage}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      pageSizeOptions={[25, 50, 100, 200]}
      visibleColumnIds={visibleColumns}
      defaultVisibleColumnIds={DEFAULT_COLUMNS}
      onVisibleColumnsChange={setVisibleColumns}
      defaultSortColumn="sequence"
      defaultSortDirection="asc"
    />
  );
}
