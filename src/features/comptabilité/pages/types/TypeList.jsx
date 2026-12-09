// src/features/comptabilite/pages/types/TypeList.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiEye, FiPlus, FiTrash2 } from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import Badge from '../../../../components/shared/Badge';
import {
  FilterField,
  FilterGrid,
  FilterPanel,
  FilterSection,
  FilterSelect,
} from '../../../../components/shared/FilterPanel';
import { useUi } from '../../../../context/UiContext';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import useFrameworkStore from '../../../../stores/comptabilite/frameworkStore';
import useTypeStore from '../../../../stores/comptabilite/typeStore';
import { accountTypesIndex } from '../../../../entities/accounting/referenceIndexes';
import { resolveIndexSummary } from '../../../../entities/standardReferenceIndex';
import { readFrameworkSelection, writeFrameworkSelection } from '../../../../services/businessCacheScope';
import { resolveResourceDataPlan } from '../../../../services/resolveDataPlan';

const FRAMEWORK_SESSION_KEY = 'type_list_selected_framework';
const MEMORY_KEY = 'comptabilite:types:index:v2';
const DEFAULT_COLUMNS = ['code', 'name', 'internal_group', 'parent', 'balance', 'reconciliation', 'closing', 'status'];
const CLOSING_LABELS = { none: 'Aucun', carry_forward: 'Report à nouveau' };

const frameworkLabel = (framework) => [framework?.code, framework?.name].filter(Boolean).join(' - ');
const errorMessage = (error, fallback) => error?.response?.data?.detail || error?.message || fallback;

export default function TypeList() {
  const navigate = useNavigate();
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'comptabilite.AccountAccountType', 'list', {
      preferredViewKey: 'somane_ui.accounting_accountaccounttype_tree',
    }),
    [configuration],
  );
  const { deleteType } = useTypeStore();
  const frameworksQuery = useQuery(resolveResourceDataPlan('accounting.frameworks', {
    params: { page_size: 500, ordering: 'code' },
  }));
  const frameworks = frameworksQuery.data?.rows || [];

  const [frameworkId, setFrameworkId] = useState(() => readFrameworkSelection(FRAMEWORK_SESSION_KEY));
  const activeFrameworkId = frameworks.some((item) => String(item.id) === String(frameworkId))
    ? String(frameworkId)
    : String(frameworks[0]?.id || '');
  const typesQuery = useQuery(resolveResourceDataPlan('accounting.account-types', {
    params: { framework: activeFrameworkId, page_size: 500 },
  }));
  const types = activeFrameworkId ? typesQuery.data?.rows || [] : [];
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [balance, setBalance] = useState('all');
  const [reconciliation, setReconciliation] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [localError, setLocalError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!frameworks.length) return;
    if (String(frameworkId) !== activeFrameworkId) setFrameworkId(activeFrameworkId);
    writeFrameworkSelection(FRAMEWORK_SESSION_KEY, activeFrameworkId, frameworks);
  }, [activeFrameworkId, frameworkId, frameworks]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    return types.filter((type) => {
      if (status !== 'all' && Boolean(type.active) !== (status === 'active')) return false;
      if (balance !== 'all' && type.default_balance_type !== balance) return false;
      if (reconciliation !== 'all' && Boolean(type.allow_reconciliation) !== (reconciliation === 'yes')) return false;
      if (!query) return true;
      return [
        type.code,
        type.name,
        type.internal_group_name,
        type.parent_name,
        type.default_balance_type,
        CLOSING_LABELS[type.closing_behavior],
      ].filter(Boolean).join(' ').toLocaleLowerCase('fr').includes(query);
    });
  }, [balance, reconciliation, search, status, types]);

  const selectedRows = useMemo(() => {
    const selected = new Set(selectedIds.map(String));
    return types.filter((type) => selected.has(String(type.id)));
  }, [selectedIds, types]);

  const openType = useCallback((type) => {
    navigate(`/comptabilite/types/${type.id}`, { state: { typeRecord: type, frameworkId: activeFrameworkId } });
  }, [activeFrameworkId, navigate]);

  const editType = useCallback((type) => {
    navigate(`/comptabilite/types/${type.id}/edit`, { state: { typeRecord: type, frameworkId: activeFrameworkId } });
  }, [activeFrameworkId, navigate]);

  const deleteSelected = useCallback(async () => {
    if (!selectedRows.length) return;
    if (!window.confirm(`Supprimer ${selectedRows.length} nature(s) de comptes ?`)) return;
    try {
      await Promise.all(selectedRows.map((type) => deleteType(type.id)));
      setSelectedIds([]);
      setSuccess('Suppression effectuée avec succès.');
    } catch (requestError) {
      setLocalError(errorMessage(requestError, 'Impossible de supprimer la sélection.'));
    }
  }, [deleteType, selectedRows]);

  const baseColumns = useMemo(() => [
    {
      id: 'code', label: 'Code', width: 100, value: (row) => row.code || '',
      render: (_, row) => <span className="font-mono font-semibold text-purple-700">{row.code || '-'}</span>,
    },
    {
      id: 'name', label: 'Nom', minWidth: 190, value: (row) => row.name || '',
      render: (_, row) => <span className="font-medium text-gray-900">{row.name || '-'}</span>,
    },
    {
      id: 'internal_group', label: 'Groupe / Classe', minWidth: 150,
      value: (row) => row.internal_group_name || row.internal_group || '-',
      render: (value) => value && value !== '-' ? <Badge color="purple">{value}</Badge> : '-',
    },
    { id: 'parent', label: 'Nature parente', minWidth: 150, value: (row) => row.parent_name || row.parent?.name || '-' },
    {
      id: 'balance', label: 'Solde par défaut', width: 120, value: (row) => row.default_balance_type || '',
      render: (value) => value === 'debit'
        ? <Badge color="blue">Débit</Badge>
        : value === 'credit' ? <Badge color="green">Crédit</Badge> : '-',
    },
    {
      id: 'reconciliation', label: 'Lettrage', width: 90,
      value: (row) => (row.allow_reconciliation ? 'Oui' : 'Non'),
      render: (_, row) => <Badge color={row.allow_reconciliation ? 'green' : 'slate'}>{row.allow_reconciliation ? 'Oui' : 'Non'}</Badge>,
    },
    {
      id: 'closing', label: 'Clôture', minWidth: 130,
      value: (row) => CLOSING_LABELS[row.closing_behavior] || row.closing_behavior || '-',
    },
    {
      id: 'status', label: 'Statut', width: 90, value: (row) => (row.active ? 'Actif' : 'Inactif'),
      render: (_, row) => <Badge color={row.active ? 'green' : 'slate'}>{row.active ? 'Actif' : 'Inactif'}</Badge>,
    },
  ], []);

  const columns = useMemo(() => applyConfiguredListColumns(
    baseColumns,
    configuredList?.fields,
    {
      default_balance_type: 'balance',
      allow_reconciliation: 'reconciliation',
      closing_behavior: 'closing',
      active: 'status',
    },
  ), [baseColumns, configuredList]);
  const configuredColumnIds = useMemo(() => configuredList?.fields?.map((field) => ({
    default_balance_type: 'balance',
    allow_reconciliation: 'reconciliation',
    closing_behavior: 'closing',
    active: 'status',
  }[field.name] || field.name)).filter((id) => baseColumns.some((column) => column.id === id)), [baseColumns, configuredList]);

  useEffect(() => {
    if (configuredColumnIds?.length) setVisibleColumns(configuredColumnIds);
  }, [configuredColumnIds, configuredList?.view?.id]);

  const filterChips = useMemo(() => {
    const chips = [];
    const framework = frameworks.find((item) => String(item.id) === activeFrameworkId);
    if (framework) chips.push({ id: 'framework', label: frameworkLabel(framework) });
    if (status !== 'all') chips.push({ id: 'status', label: status === 'active' ? 'Actifs' : 'Inactifs' });
    if (balance !== 'all') chips.push({ id: 'balance', label: balance === 'debit' ? 'Solde débiteur' : 'Solde créditeur' });
    if (reconciliation !== 'all') chips.push({ id: 'reconciliation', label: reconciliation === 'yes' ? 'Lettrables' : 'Non lettrables' });
    return chips;
  }, [activeFrameworkId, balance, frameworks, reconciliation, status]);

  const removeFilterChip = useCallback((chip) => {
    if (chip.id === 'status') setStatus('all');
    if (chip.id === 'balance') setBalance('all');
    if (chip.id === 'reconciliation') setReconciliation('all');
    setPage(1);
  }, []);

  const renderFilters = useCallback(() => (
    <FilterPanel>
      <FilterSection bordered={false}>
        <FilterField label="Référentiel comptable" span={2}>
          <FilterSelect
            value={activeFrameworkId}
            onChange={(event) => { setFrameworkId(event.target.value); setPage(1); }}
          >
            {frameworks.map((framework) => (
              <option key={framework.id} value={framework.id}>{frameworkLabel(framework)}</option>
            ))}
          </FilterSelect>
        </FilterField>
      </FilterSection>
      <FilterGrid>
        <FilterField label="Statut">
          <FilterSelect value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="all">Tous</option>
            <option value="active">Actifs</option>
            <option value="inactive">Inactifs</option>
          </FilterSelect>
        </FilterField>
        <FilterField label="Solde par défaut">
          <FilterSelect value={balance} onChange={(event) => { setBalance(event.target.value); setPage(1); }}>
            <option value="all">Tous</option>
            <option value="debit">Débit</option>
            <option value="credit">Crédit</option>
          </FilterSelect>
        </FilterField>
        <FilterField label="Lettrage" span={2}>
          <FilterSelect value={reconciliation} onChange={(event) => { setReconciliation(event.target.value); setPage(1); }}>
            <option value="all">Tous</option>
            <option value="yes">Lettrables</option>
            <option value="no">Non lettrables</option>
          </FilterSelect>
        </FilterField>
      </FilterGrid>
    </FilterPanel>
  ), [activeFrameworkId, balance, frameworks, reconciliation, status]);

  const selectionActions = useMemo(() => [
    { id: 'view', label: 'Voir', icon: <FiEye size={13} />, disabled: selectedRows.length !== 1, onClick: () => selectedRows[0] && openType(selectedRows[0]) },
    { id: 'edit', label: 'Modifier', icon: <FiEdit2 size={13} />, disabled: selectedRows.length !== 1, onClick: () => selectedRows[0] && editType(selectedRows[0]) },
    { id: 'delete', label: 'Supprimer', icon: <FiTrash2 size={13} />, variant: 'danger', onClick: deleteSelected },
  ], [deleteSelected, editType, openType, selectedRows]);

  return (
    <UnifiedIndexPage
      title="Types / Natures de comptes"
      indexDefinition={accountTypesIndex}
      modelName="comptabilite.AccountAccountType"
      pageHeader={{ summary: resolveIndexSummary(accountTypesIndex, {
        total: types.length,
        active: types.filter((type) => type.active !== false).length,
        inactive: types.filter((type) => type.active === false).length,
      }) }}
      memoryKey={MEMORY_KEY}
      rows={filteredRows}
      rowKey="id"
      columns={columns}
      loading={(frameworksQuery.isLoading || typesQuery.isLoading) && !types.length}
      error={localError || (frameworksQuery.error || typesQuery.error ? errorMessage(frameworksQuery.error || typesQuery.error, 'Impossible de charger les natures de comptes.') : '')}
      success={success}
      messageDuration={15000}
      onDismissError={() => setLocalError('')}
      onDismissSuccess={() => setSuccess('')}
      emptyText={activeFrameworkId ? 'Aucune nature de compte' : 'Sélectionnez un référentiel comptable'}
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPage(1); }}
      searchPlaceholder={accountTypesIndex.features.search.placeholder}
      filterChips={filterChips}
      onRemoveFilterChip={removeFilterChip}
      renderFilters={renderFilters}
      primaryAction={{ label: 'Nouvelle nature', icon: <FiPlus size={14} />, onClick: () => navigate('/comptabilite/types/new', { state: { frameworkId: activeFrameworkId } }) }}
      selectedRowKeys={selectedIds}
      onSelectionChange={setSelectedIds}
      selectionActions={selectionActions}
      renderSelectionSummary={() => `${selectedIds.length} nature(s) sélectionnée(s)`}
      onRowOpen={openType}
      page={page}
      onPageChange={setPage}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      visibleColumnIds={visibleColumns}
      defaultVisibleColumnIds={DEFAULT_COLUMNS}
      onVisibleColumnsChange={setVisibleColumns}
      defaultSortColumn="code"
      defaultSortDirection="asc"
      footerText={`${filteredRows.length} nature(s)`}
    />
  );
}

export { TypeList };
