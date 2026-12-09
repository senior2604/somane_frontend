// src/features/comptabilite/pages/TaxGroups/Index.jsx

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { useUi } from '../../../../context/UiContext';
import { apiClient } from '../../../../services/apiClient';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import { resolveResourceDataPlan, setResourceRows } from '../../../../services/resolveDataPlan';

const MEMORY_KEY = 'comptabilite:groupes-taxes:index';
const DEFAULT_COLUMNS = [
  'nom',
  'sequence',
  'pays',
  'compte_du',
  'compte_credit',
  'compte_acompte',
  'sous_total',
];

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

export default function TaxGroupsIndex() {
  const navigate = useNavigate();
  const { activeEntity } = useEntity();
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'comptabilite.AccountTaxGroup', 'list', {
      preferredViewKey: 'somane_ui.accounting_accounttaxgroup_tree',
    }),
    [configuration],
  );
  const companyId = activeEntity?.id;
  const dataParams = useMemo(() => ({ company: companyId || undefined, page_size: 500 }), [companyId]);
  const groupsQuery = useQuery(resolveResourceDataPlan('accounting.tax-groups', { entityId: companyId, params: dataParams }));
  const countriesQuery = useQuery(resolveResourceDataPlan('core.countries', { entityId: companyId, params: { page_size: 500 } }));
  const groups = groupsQuery.data?.rows || [];
  const countries = useMemo(() => Object.fromEntries((countriesQuery.data?.rows || []).map((country) => [String(country.id), country])), [countriesQuery.data]);
  const setGroups = useCallback((updater) => setResourceRows('accounting.tax-groups', updater, { entityId: companyId, params: dataParams }), [companyId, dataParams]);
  const loading = groupsQuery.isLoading || (groupsQuery.isFetching && !groups.length);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);

  const loadGroups = useCallback(async () => {
    setError('');
    const result = await groupsQuery.refetch();
    if (result.error) setError(getErrorMessage(result.error, 'Impossible de charger les groupes de taxes.'));
  }, [groupsQuery]);

  useEffect(() => {
    setSelectedIds([]);
    setPage(1);
  }, [companyId]);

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
      error={!activeEntity ? 'Sélectionnez une entité pour afficher les groupes de taxes.' : error || groupsQuery.error?.message || countriesQuery.error?.message || ''}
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
