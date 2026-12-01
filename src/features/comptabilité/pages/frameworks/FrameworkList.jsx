// src/features/comptabilite/pages/frameworks/FrameworkList.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiEye, FiPlus, FiTrash2 } from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import Badge from '../../../../components/shared/Badge';
import {
  FilterOption,
  FilterOptions,
  FilterPanel,
  FilterSection,
} from '../../../../components/shared/FilterPanel';
import { useUi } from '../../../../context/UiContext';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import useFrameworkStore from '../../../../stores/comptabilite/frameworkStore';
import useRouteBootstrap from '../../../../hooks/useRouteBootstrap';
import { frameworksIndex } from '../../../../entities/accounting/referenceIndexes';
import { resolveIndexSummary } from '../../../../entities/standardReferenceIndex';

const MEMORY_KEY = 'comptabilite:frameworks:index:v2';
const DEFAULT_COLUMNS = ['code', 'name', 'version', 'country', 'scope', 'length', 'status'];

const countryLabel = (framework) => {
  const country = framework?.country;
  if (country && typeof country === 'object') {
    return country.nom || country.name || country.label || country.code || '-';
  }
  return framework?.country_name
    || framework?.country_label
    || framework?.country_code
    || country
    || '-';
};

const companyCount = (framework) => {
  if (Array.isArray(framework?.company)) return framework.company.length;
  if (Array.isArray(framework?.company_ids)) return framework.company_ids.length;
  if (Array.isArray(framework?.company_names)) return framework.company_names.length;
  return 0;
};

const errorMessage = (error, fallback) => (
  error?.response?.data?.detail || error?.message || fallback
);

function FrameworkList() {
  const navigate = useNavigate();
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['frameworks']);
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'comptabilite.FinanceAccountFramework', 'list', {
      preferredViewKey: 'somane_ui.accounting_financeaccountframework_tree',
    }),
    [configuration],
  );
  const {
    frameworks = [],
    loading,
    error: storeError,
    fetchFrameworks,
    hydrateFrameworks,
    deleteFramework,
  } = useFrameworkStore();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [localError, setLocalError] = useState('');
  const [success, setSuccess] = useState('');

  const applyFavoriteState = useCallback((state) => {
    if (['all', 'active', 'inactive'].includes(state?.status)) {
      setStatus(state.status);
      setPage(1);
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLocalError('');
      await fetchFrameworks({ page_size: 500, ordering: 'code' });
    } catch (requestError) {
      setLocalError(errorMessage(requestError, 'Impossible de charger les référentiels comptables.'));
    }
  }, [fetchFrameworks]);

  useEffect(() => {
    if (routeData) {
      if (consumeRouteData()) hydrateFrameworks(routeData.frameworks);
      return;
    }
    if (!frameworks.length) loadData();
  }, [frameworks.length, loadData, routeData, consumeRouteData, hydrateFrameworks]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    return frameworks.filter((framework) => {
      if (status !== 'all' && Boolean(framework.active) !== (status === 'active')) return false;
      if (!query) return true;
      return [
        framework.code,
        framework.name,
        framework.version,
        framework.description,
        countryLabel(framework),
      ].filter(Boolean).join(' ').toLocaleLowerCase('fr').includes(query);
    });
  }, [frameworks, search, status]);

  const openFramework = useCallback((framework) => {
    navigate(`/comptabilite/frameworks/${framework.id}`, { state: { frameworkRecord: framework } });
  }, [navigate]);

  const editFramework = useCallback((framework) => {
    navigate(`/comptabilite/frameworks/${framework.id}/edit`, { state: { frameworkRecord: framework } });
  }, [navigate]);

  const selectedRows = useMemo(() => {
    const selected = new Set(selectedIds.map(String));
    return frameworks.filter((framework) => selected.has(String(framework.id)));
  }, [frameworks, selectedIds]);

  const deleteSelected = useCallback(async () => {
    if (!selectedRows.length) return;
    const label = selectedRows.length === 1
      ? `le référentiel « ${selectedRows[0].name || selectedRows[0].code} »`
      : `${selectedRows.length} référentiels comptables`;
    if (!window.confirm(`Supprimer ${label} ?`)) return;
    try {
      await Promise.all(selectedRows.map((row) => deleteFramework(row.id)));
      setSelectedIds([]);
      setSuccess('Suppression effectuée avec succès.');
    } catch (requestError) {
      setLocalError(errorMessage(requestError, 'Impossible de supprimer la sélection.'));
    }
  }, [deleteFramework, selectedRows]);

  const baseColumns = useMemo(() => [
    {
      id: 'code', label: 'Code', width: 120, value: (row) => row.code || '',
      render: (_, row) => <span className="font-mono font-semibold text-purple-700">{row.code || '-'}</span>,
    },
    {
      id: 'name', label: 'Nom du plan', minWidth: 210, value: (row) => row.name || '',
      render: (_, row) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-gray-900" title={row.name || ''}>{row.name || '-'}</div>
          {row.description && <div className="truncate text-[10px] text-gray-500" title={row.description}>{row.description}</div>}
        </div>
      ),
    },
    { id: 'version', label: 'Version', width: 100, value: (row) => row.version || '-' },
    { id: 'country', label: 'Pays', minWidth: 130, value: countryLabel },
    { id: 'country_group', label: 'Zone', minWidth: 130, value: (row) => row.country_group || '-' },
    {
      id: 'scope', label: 'Portée', minWidth: 130,
      value: (row) => companyCount(row),
      render: (_, row) => {
        const count = companyCount(row);
        return <Badge tone={!count ? 'success' : 'neutral'}>{count ? `${count} entité(s)` : 'Toutes les entités'}</Badge>;
      },
    },
    {
      id: 'length', label: 'Longueur', width: 90, align: 'right',
      value: (row) => row.account_code_length || row.code_length || row.length || '-',
    },
    {
      id: 'status', label: 'Statut', width: 90, value: (row) => (row.active ? 'Actif' : 'Inactif'),
      render: (_, row) => <Badge tone={row.active ? 'success' : 'neutral'}>{row.active ? 'Actif' : 'Inactif'}</Badge>,
    },
  ], []);
  const columns = useMemo(() => applyConfiguredListColumns(
    baseColumns,
    configuredList?.fields,
    { account_code_length: 'length', company: 'scope', active: 'status' },
  ), [baseColumns, configuredList]);
  const configuredColumnIds = useMemo(() => configuredList?.fields?.map((field) => ({
    account_code_length: 'length', company: 'scope', active: 'status',
  }[field.name] || field.name)).filter((id) => baseColumns.some((column) => column.id === id)), [baseColumns, configuredList]);

  useEffect(() => {
    if (configuredColumnIds?.length) setVisibleColumns(configuredColumnIds);
  }, [configuredColumnIds, configuredList?.view?.id]);

  const filterChips = useMemo(() => (
    status === 'all' ? [] : [{ id: 'status', label: status === 'active' ? 'Actifs' : 'Inactifs' }]
  ), [status]);

  const renderFilters = useCallback(() => (
    <FilterPanel>
      <FilterSection title="Statut" bordered={false}>
        <FilterOptions>
          {[
            ['all', 'Tous'],
            ['active', 'Actifs'],
            ['inactive', 'Inactifs'],
          ].map(([value, label]) => (
            <FilterOption
              key={value}
              active={status === value}
              onClick={() => { setStatus(value); setPage(1); }}
            >
              {label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>
    </FilterPanel>
  ), [status]);

  const selectionActions = useMemo(() => [
    {
      id: 'view', label: 'Voir', icon: <FiEye size={13} />, disabled: selectedRows.length !== 1,
      onClick: () => selectedRows[0] && openFramework(selectedRows[0]),
    },
    {
      id: 'edit', label: 'Modifier', icon: <FiEdit2 size={13} />, disabled: selectedRows.length !== 1,
      onClick: () => selectedRows[0] && editFramework(selectedRows[0]),
    },
    { id: 'delete', label: 'Supprimer', icon: <FiTrash2 size={13} />, variant: 'danger', onClick: deleteSelected },
  ], [deleteSelected, editFramework, openFramework, selectedRows]);

  return (
    <UnifiedIndexPage
      title="Référentiels comptables"
      indexDefinition={frameworksIndex}
      modelName="comptabilite.FinanceAccountFramework"
      pageHeader={{ summary: resolveIndexSummary(frameworksIndex, {
        total: frameworks.length,
        active: frameworks.filter((framework) => framework.active !== false).length,
        inactive: frameworks.filter((framework) => framework.active === false).length,
      }) }}
      memoryKey={MEMORY_KEY}
      rows={filteredRows}
      rowKey="id"
      columns={columns}
      loading={loading && !frameworks.length}
      error={localError || storeError || ''}
      success={success}
      messageDuration={15000}
      onDismissError={() => setLocalError('')}
      onDismissSuccess={() => setSuccess('')}
      emptyText="Aucun référentiel comptable"
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPage(1); }}
      searchPlaceholder={frameworksIndex.features.search.placeholder}
      filterChips={filterChips}
      onRemoveFilterChip={() => { setStatus('all'); setPage(1); }}
      renderFilters={renderFilters}
      favoriteState={{ status }}
      onApplyFavoriteState={applyFavoriteState}
      primaryAction={{ label: 'Nouveau plan', icon: <FiPlus size={14} />, onClick: () => navigate('/comptabilite/frameworks/new') }}
      selectedRowKeys={selectedIds}
      onSelectionChange={setSelectedIds}
      selectionActions={selectionActions}
      renderSelectionSummary={() => `${selectedIds.length} référentiel(s) sélectionné(s)`}
      onRowOpen={openFramework}
      page={page}
      onPageChange={setPage}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      visibleColumnIds={visibleColumns}
      defaultVisibleColumnIds={DEFAULT_COLUMNS}
      onVisibleColumnsChange={setVisibleColumns}
      defaultSortColumn="code"
      defaultSortDirection="asc"
      footerText={`${filteredRows.length} référentiel(s)`}
    />
  );
}

export { FrameworkList };
export default FrameworkList;
