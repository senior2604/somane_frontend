// src/features/comptabilite/pages/accounts/AccountList.jsx
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router-dom';
import { FiDownload, FiEye, FiPlus, FiTrash2, FiUpload } from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import Monetary from '../../../../components/Monetary';
import Badge from '../../../../components/shared/Badge';
import {
  FilterClear,
  FilterField,
  FilterGrid,
  FilterPanel,
  FilterSection,
  FilterSelect,
} from '../../../../components/shared/FilterPanel';
import { useUi } from '../../../../context/UiContext';
import { ENDPOINTS } from '../../../../config/api';
import axiosInstance from '../../../../config/axiosInstance';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import useAccountStore from '../../../../stores/comptabilite/accountStore';
import useFrameworkStore from '../../../../stores/comptabilite/frameworkStore';
import useRouteBootstrap from '../../../../hooks/useRouteBootstrap';
import { accountsIndex } from '../../../../entities/accounting/referenceIndexes';
import { resolveIndexSummary } from '../../../../entities/standardReferenceIndex';
import { readFrameworkSelection, writeFrameworkSelection } from '../../../../services/businessCacheScope';
import { fetchResourceRows } from '../../../../services/resolveDataPlan';

const FRAMEWORK_SESSION_KEY = 'account_list_selected_framework';
const MEMORY_KEY = 'comptabilite:accounts:index:v3';
const DEFAULT_COLUMNS = [
  'number', 'name', 'commercial_name', 'nature', 'class', 'account_type',
  'parent', 'company', 'currency', 'reconcile', 'status',
];

const normalizeList = (payload) => (Array.isArray(payload) ? payload : payload?.results || []);
const relationLabel = (value) => {
  if (!value) return '-';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return [value.code, value.name || value.label || value.display_name].filter(Boolean).join(' - ') || '-';
};
const optionLabel = (value) => [value?.code, value?.name || value?.label].filter(Boolean).join(' - ');
const errorMessage = (error, fallback) => error?.response?.data?.detail || error?.message || fallback;

export default function AccountList() {
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['frameworks', 'accounts', 'accountTotal', 'types', 'groups', 'frameworkId']);
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'comptabilite.AccountAccount', 'list', {
      preferredViewKey: 'somane_ui.accounting_accountaccount_tree',
    }),
    [configuration],
  );
  const { frameworks = [], fetchFrameworks, hydrateFrameworks } = useFrameworkStore();
  const {
    accounts = [], loading, pagination = {}, fetchAccounts, deleteAccount, setPagination, hydrateAccounts,
  } = useAccountStore();

  const [frameworkId, setFrameworkId] = useState(() => readFrameworkSelection(FRAMEWORK_SESSION_KEY));
  const [search, setSearch] = useState('');
  const [typeId, setTypeId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [status, setStatus] = useState('all');
  const [reconcile, setReconcile] = useState('all');
  const [types, setTypes] = useState([]);
  const [groups, setGroups] = useState([]);
  const [filtersLoadedFor, setFiltersLoadedFor] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);
  const [localError, setLocalError] = useState('');
  const [success, setSuccess] = useState('');
  const preparedFrameworkRef = useRef('');

  const page = Number(pagination.current || 1);
  const pageSize = Number(pagination.pageSize || 25);
  const total = Number(pagination.total || accounts.length);

  useLayoutEffect(() => {
    if (routeData) {
      if (consumeRouteData()) {
        const selectedFrameworkId = String(routeData.frameworkId || '');
        hydrateFrameworks(routeData.frameworks);
        hydrateAccounts(routeData.accounts, routeData.accountTotal);
        setTypes(routeData.types);
        setGroups(routeData.groups);
        setFiltersLoadedFor(selectedFrameworkId);
        setFrameworkId(selectedFrameworkId);
        preparedFrameworkRef.current = selectedFrameworkId;
        setLocalError(routeData.accountingDataError || '');
      }
      return;
    }
    if (!frameworks.length) fetchFrameworks({ page_size: 500 }).catch(() => {});
  }, [fetchFrameworks, frameworks.length, routeData, consumeRouteData, hydrateFrameworks, hydrateAccounts]);

  useEffect(() => {
    if (!frameworks.length) return;
    const exists = frameworks.some((item) => String(item.id) === String(frameworkId));
    if (!exists) setFrameworkId(String(frameworks[0].id));
  }, [frameworkId, frameworks]);

  useEffect(() => {
    if (!frameworkId) return;
    writeFrameworkSelection(FRAMEWORK_SESSION_KEY, frameworkId, frameworks);
    if (preparedFrameworkRef.current === String(frameworkId)) {
      preparedFrameworkRef.current = '';
      return;
    }
    const timer = window.setTimeout(() => {
      const params = { framework: frameworkId, page, page_size: pageSize };
      if (search.trim()) params.search = search.trim();
      if (typeId) params.type = typeId;
      if (groupId) params.group = groupId;
      if (status !== 'all') params.active = status === 'active';
      if (reconcile !== 'all') params.reconcile = reconcile === 'yes';
      setLocalError('');
      fetchAccounts(params).catch((error) => {
        setLocalError(errorMessage(error, 'Impossible de charger les comptes comptables.'));
      });
    }, search ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [fetchAccounts, frameworkId, groupId, page, pageSize, reconcile, search, status, typeId]);

  const loadFilterOptions = useCallback(async () => {
    if (!frameworkId || filtersLoadedFor === String(frameworkId)) return;
    const [typeResult, groupResult] = await Promise.allSettled([
      fetchResourceRows('accounting.account-types', { params: { framework: frameworkId, page_size: 500 } }),
      fetchResourceRows('accounting.account-groups', { params: { framework: frameworkId, page_size: 500 } }),
    ]);
    setTypes(typeResult.status === 'fulfilled' ? typeResult.value : []);
    setGroups(groupResult.status === 'fulfilled' ? groupResult.value : []);
    setFiltersLoadedFor(String(frameworkId));
  }, [filtersLoadedFor, frameworkId]);

  const changeFramework = useCallback((value) => {
    setFrameworkId(value);
    setTypeId('');
    setGroupId('');
    setTypes([]);
    setGroups([]);
    setFiltersLoadedFor('');
    setPagination((previous) => ({ ...previous, current: 1 }));
  }, [setPagination]);

  const openAccount = useCallback((account) => {
    navigate(`/comptabilite/accounts/${account.id}`, { state: { accountRecord: account, frameworkId } });
  }, [frameworkId, navigate]);

  const selectedRows = useMemo(() => {
    const ids = new Set(selectedIds.map(String));
    return accounts.filter((account) => ids.has(String(account.id)));
  }, [accounts, selectedIds]);

  const exportAccounts = useCallback(() => {
    try {
      const csv = useAccountStore.getState().exportAccountsToCSV();
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `comptes_${frameworkId}_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setLocalError(errorMessage(error, "Impossible d'exporter les comptes."));
    }
  }, [frameworkId]);

  const deleteSelected = useCallback(async () => {
    if (!selectedRows.length) return;
    if (!window.confirm(`Supprimer ${selectedRows.length} compte(s) ?`)) return;
    try {
      await Promise.all(selectedRows.map((account) => deleteAccount(account.id)));
      setSelectedIds([]);
      setSuccess('Suppression effectuée avec succès.');
      const params = { framework: frameworkId, page, page_size: pageSize };
      await fetchAccounts(params);
    } catch (error) {
      setLocalError(errorMessage(error, 'Impossible de supprimer la sélection.'));
    }
  }, [deleteAccount, fetchAccounts, frameworkId, page, pageSize, selectedRows]);

  const baseColumns = useMemo(() => [
    {
      id: 'number', label: 'Numéro de compte', minWidth: 170, value: (row) => row.code || '',
      render: (_, row) => <span className="font-mono font-semibold text-purple-700">{row.code || '-'}</span>,
    },
    { id: 'name', label: 'Libellé', minWidth: 220, value: (row) => row.name || '-' },
    { id: 'commercial_name', label: 'Nom commercial', minWidth: 150, value: (row) => row.commercial_name || row.nom_commercial || '-' },
    { id: 'nature', label: 'Nature', minWidth: 150, value: (row) => row.type_name || relationLabel(row.type) },
    {
      id: 'class', label: 'Classe / Groupe', minWidth: 160,
      value: (row) => row.group_label || [row.group_code, row.group_name].filter(Boolean).join(' - ') || relationLabel(row.group),
    },
    { id: 'account_type', label: 'Type de compte', width: 115, value: (row) => row.account_type === 'detail' ? 'Détail' : row.account_type === 'total' ? 'Total' : row.account_type || '-' },
    { id: 'parent', label: 'Compte parent', minWidth: 170, value: (row) => row.parent_label || relationLabel(row.parent) },
    { id: 'company', label: 'Société', minWidth: 150, value: (row) => row.company_name || relationLabel(row.company) },
    { id: 'currency', label: 'Devise', width: 95, value: (row) => row.currency_code || relationLabel(row.currency) },
    {
      id: 'reconcile', label: 'Lettrable', width: 90, value: (row) => row.reconcile ? 'Oui' : 'Non',
      render: (_, row) => <Badge color={row.reconcile ? 'green' : 'slate'}>{row.reconcile ? 'Oui' : 'Non'}</Badge>,
    },
    { id: 'current_balance', label: 'Solde actuel', minWidth: 120, numeric: true, value: (row) => row.current_balance ?? '', render: (value) => <Monetary value={value} /> },
    {
      id: 'status', label: 'Statut', width: 90, value: (row) => row.active === false ? 'Inactif' : 'Actif',
      render: (_, row) => <Badge color={row.active === false ? 'slate' : 'green'}>{row.active === false ? 'Inactif' : 'Actif'}</Badge>,
    },
  ], []);
  const columns = useMemo(() => applyConfiguredListColumns(
    baseColumns,
    configuredList?.fields,
    { code: 'number', type: 'nature', group: 'class', active: 'status' },
  ), [baseColumns, configuredList]);
  const configuredColumnIds = useMemo(() => configuredList?.fields?.map((field) => ({
    code: 'number', type: 'nature', group: 'class', active: 'status',
  }[field.name] || field.name)).filter((id) => baseColumns.some((column) => column.id === id)), [baseColumns, configuredList]);

  useEffect(() => {
    if (configuredColumnIds?.length) setVisibleColumns(configuredColumnIds);
  }, [configuredColumnIds, configuredList?.view?.id]);

  const filterChips = useMemo(() => {
    const chips = [];
    const type = types.find((item) => String(item.id) === String(typeId));
    const group = groups.find((item) => String(item.id) === String(groupId));
    if (type) chips.push({ id: 'type', label: `Nature : ${optionLabel(type)}` });
    if (group) chips.push({ id: 'group', label: `Classe : ${optionLabel(group)}` });
    if (status !== 'all') chips.push({ id: 'status', label: status === 'active' ? 'Actifs' : 'Inactifs' });
    if (reconcile !== 'all') chips.push({ id: 'reconcile', label: reconcile === 'yes' ? 'Lettrables' : 'Non lettrables' });
    return chips;
  }, [groupId, groups, reconcile, status, typeId, types]);

  const clearFilters = useCallback(() => {
    setSearch('');
    setTypeId('');
    setGroupId('');
    setStatus('all');
    setReconcile('all');
    setPagination((previous) => ({ ...previous, current: 1 }));
  }, [setPagination]);

  const removeFilterChip = useCallback((chip) => {
    if (chip.id === 'type') setTypeId('');
    if (chip.id === 'group') setGroupId('');
    if (chip.id === 'status') setStatus('all');
    if (chip.id === 'reconcile') setReconcile('all');
    setPagination((previous) => ({ ...previous, current: 1 }));
  }, [setPagination]);

  const renderFilters = useCallback(({ close }) => (
    <FilterPanel>
      <FilterSection bordered={false}>
        <FilterField label="Référentiel comptable" span={2}>
          <FilterSelect value={frameworkId} onChange={(event) => changeFramework(event.target.value)}>
            {frameworks.map((item) => <option key={item.id} value={item.id}>{optionLabel(item)}</option>)}
          </FilterSelect>
        </FilterField>
      </FilterSection>
      <FilterGrid>
        <FilterField label="Nature">
          <FilterSelect value={typeId} onChange={(event) => setTypeId(event.target.value)}>
            <option value="">Toutes</option>
            {types.map((item) => <option key={item.id} value={item.id}>{optionLabel(item)}</option>)}
          </FilterSelect>
        </FilterField>
        <FilterField label="Classe / Groupe">
          <FilterSelect value={groupId} onChange={(event) => setGroupId(event.target.value)}>
            <option value="">Tous</option>
            {groups.map((item) => <option key={item.id} value={item.id}>{optionLabel(item)}</option>)}
          </FilterSelect>
        </FilterField>
        <FilterField label="Statut">
          <FilterSelect value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">Tous</option>
            <option value="active">Actifs</option>
            <option value="inactive">Inactifs</option>
          </FilterSelect>
        </FilterField>
        <FilterField label="Lettrage">
          <FilterSelect value={reconcile} onChange={(event) => setReconcile(event.target.value)}>
            <option value="all">Tous</option>
            <option value="yes">Lettrables</option>
            <option value="no">Non lettrables</option>
          </FilterSelect>
        </FilterField>
      </FilterGrid>
      {(typeId || groupId || status !== 'all' || reconcile !== 'all' || search.trim()) && (
        <FilterSection>
          <FilterClear onClick={() => { clearFilters(); close(); }} />
        </FilterSection>
      )}
    </FilterPanel>
  ), [changeFramework, clearFilters, frameworkId, frameworks, groupId, groups, reconcile, search, status, typeId, types]);

  const selectionActions = useMemo(() => [
    { id: 'view', label: 'Ouvrir', icon: <FiEye size={13} />, disabled: selectedRows.length !== 1, onClick: () => selectedRows[0] && openAccount(selectedRows[0]) },
    { id: 'export', label: 'Exporter', icon: <FiDownload size={13} />, onClick: exportAccounts },
    { id: 'delete', label: 'Supprimer', icon: <FiTrash2 size={13} />, variant: 'danger', onClick: deleteSelected },
  ], [deleteSelected, exportAccounts, openAccount, selectedRows]);

  return (
    <UnifiedIndexPage
      title="Comptes comptables"
      indexDefinition={accountsIndex}
      modelName="comptabilite.AccountAccount"
      pageHeader={{ summary: resolveIndexSummary(accountsIndex, {
        loaded: accounts.length,
        active: accounts.filter((account) => account.active !== false).length,
      }) }}
      memoryKey={MEMORY_KEY}
      rows={accounts}
      rowKey="id"
      columns={columns}
      loading={loading && !accounts.length}
      error={localError}
      onRetry={() => revalidator.revalidate()}
      success={success}
      messageDuration={15000}
      onDismissError={() => setLocalError('')}
      onDismissSuccess={() => setSuccess('')}
      emptyText={frameworkId ? 'Aucun compte comptable' : 'Sélectionnez un référentiel comptable'}
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPagination((previous) => ({ ...previous, current: 1 })); }}
      searchPlaceholder={accountsIndex.features.search.placeholder}
      filterChips={filterChips}
      onRemoveFilterChip={removeFilterChip}
      onClearFilters={clearFilters}
      renderFilters={renderFilters}
      onFiltersOpen={loadFilterOptions}
      primaryAction={{ label: 'Nouveau compte', icon: <FiPlus size={14} />, onClick: () => navigate('/comptabilite/accounts/new', { state: { frameworkId } }) }}
      trailingActions={[{ id: 'import', label: 'Importer', icon: <FiUpload size={13} />, onClick: () => navigate('/comptabilite/accounts/import', { state: { frameworkId } }) }]}
      selectedRowKeys={selectedIds}
      onSelectionChange={setSelectedIds}
      selectionActions={selectionActions}
      renderSelectionSummary={() => `${selectedIds.length} compte(s) sélectionné(s)`}
      onRowOpen={openAccount}
      serverSide
      page={page}
      onPageChange={(value) => setPagination((previous) => ({ ...previous, current: value }))}
      pageSize={pageSize}
      onPageSizeChange={(value) => setPagination((previous) => ({ ...previous, current: 1, pageSize: value }))}
      total={total}
      visibleColumnIds={visibleColumns}
      defaultVisibleColumnIds={configuredColumnIds?.length ? configuredColumnIds : DEFAULT_COLUMNS}
      onVisibleColumnsChange={setVisibleColumns}
      defaultSortColumn="number"
      defaultSortDirection="asc"
      footerText={`${total} compte(s)`}
    />
  );
}

export { AccountList };
