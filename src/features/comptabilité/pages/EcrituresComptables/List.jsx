// src/features/comptabilité/pages/EcrituresComptables/List.jsx

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useRouteLoaderData } from 'react-router-dom';
import {
  FiCheck,
  FiPlus,
} from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import EntityCard from '../../../../components/entities/EntityCard';
import {
  FilterClear,
  FilterOption,
  FilterOptions,
  FilterPanel,
  FilterSection,
} from '../../../../components/shared/FilterPanel';
import { useEntity } from '../../../../context/EntityContext';
import { formatDate } from '../../../../utils/format';
import { apiClient } from '../../services';
import { entryLinesEntity } from '../../../../entities/accounting/entryLines.entity';
import { entryLinesIndex } from '../../../../entities/accounting/entryLines.index';
import { piecesPreviewAdapter } from '../../adapters/piecesPreviewAdapter';
import { exportRowsToCsv } from '../../../../utils/exportTableRows';

const API = { moveLines: 'compta/move-lines/' };
const MEMORY_KEY = 'comptabilite:ecritures:index:v1';
const ACCOUNT_MOVE_LINE_MODEL = 'comptabilite.AccountMoveLine';
const DEFAULT_COLUMNS = [
  'date', 'piece', 'journal', 'account', 'partner',
  'label', 'debit', 'credit', 'reconcile', 'state',
];
const ORDERING_FIELDS = {
  date: 'date',
  piece: 'move__name',
  journal: 'journal__code',
  account: 'account__code',
  partner: 'partner__nom',
  label: 'name',
  debit: 'debit',
  credit: 'credit',
  reconcile: 'reconciled',
  state: 'move__state',
};

const normalizeApiList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
};

const normalizeText = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

const formatAmount = (value, currency = 'XOF') => {
  const amount = Number(value || 0);
  const formatted = Number.isFinite(amount)
    ? Math.round(amount).toLocaleString('fr-FR')
    : '0';
  return `${formatted} ${currency || 'XOF'}`;
};

const getObjectId = (value) => (typeof value === 'object' ? value?.id : value);

const getMoveId = (line) => getObjectId(
  line?.move?.id
  || line?.move_id
  || line?.move
  || line?.move_detail?.id
  || line?.moveDetail?.id,
);

const getMoveName = (line) => (
  line?.move_name
  || line?.move?.name
  || line?.move_detail?.name
  || line?.moveDetail?.name
  || line?.piece_name
  || line?.pieceName
  || '—'
);

const getJournalCode = (line) => (
  line?.journal_code
  || line?.journal?.code
  || line?.journal_detail?.code
  || line?.move?.journal?.code
  || line?.move_detail?.journal?.code
  || '—'
);

const getJournalName = (line) => (
  line?.journal_name
  || line?.journal?.name
  || line?.journal_detail?.name
  || line?.move?.journal?.name
  || line?.move_detail?.journal?.name
  || ''
);

const getAccountId = (line) => getObjectId(
  line?.account?.id || line?.account_id || line?.account_detail?.id || line?.accountDetail?.id,
);

const getAccountCode = (line) => (
  line?.account_code
  || line?.account?.code
  || line?.account_detail?.code
  || line?.accountDetail?.code
  || '—'
);

const getAccountName = (line) => (
  line?.account_name
  || line?.account?.name
  || line?.account_detail?.name
  || line?.accountDetail?.name
  || ''
);

const getPartnerName = (line) => (
  line?.partner_name
  || line?.partner?.displayName
  || line?.partner?.raison_sociale
  || line?.partner?.nom
  || line?.partner?.name
  || line?.partner_detail?.displayName
  || line?.partner_detail?.nom
  || line?.partnerDetail?.name
  || '—'
);

const getLineState = (line) => (
  line?.move_state || line?.move?.state || line?.move_detail?.state || line?.state || ''
);

const getStateLabel = (state) => {
  const value = normalizeText(state);
  if (['posted', 'post', 'valid', 'valide', 'validated', 'comptabilise', 'comptabilisee'].includes(value)) return 'Comptabilisé';
  if (['cancel', 'cancelled', 'canceled', 'annule', 'annulee'].includes(value)) return 'Annulé';
  if (['deleted', 'delete', 'supprime', 'supprimee'].includes(value)) return 'Supprimé';
  if (['draft', 'brouillon'].includes(value)) return 'Brouillon';
  return state || '—';
};

const getStateClass = (state) => {
  const value = normalizeText(state);
  if (['posted', 'post', 'valid', 'valide', 'validated', 'comptabilise', 'comptabilisee'].includes(value)) return 'bg-emerald-100 text-emerald-700';
  if (['cancel', 'cancelled', 'canceled', 'annule', 'annulee'].includes(value)) return 'bg-red-100 text-red-700';
  if (['deleted', 'delete', 'supprime', 'supprimee'].includes(value)) return 'bg-slate-200 text-slate-700';
  return 'bg-amber-100 text-amber-700';
};

const getReconcileLabel = (line) => {
  if (line?.reconciled || line?.full_reconcile_id || line?.full_reconcile_name || line?.full_reconcile) return 'Lettré';
  if ((line?.matched_credit_ids || []).length || (line?.matched_debit_ids || []).length) return 'Partiel';
  return 'Non lettré';
};

const getReconcileClass = (line) => {
  const value = getReconcileLabel(line);
  if (value === 'Lettré') return 'bg-emerald-100 text-emerald-700';
  if (value === 'Partiel') return 'bg-amber-100 text-amber-700';
  return 'bg-slate-100 text-slate-600';
};

const getLineId = (line) => line?.id || `${getMoveId(line) || 'move'}-${getAccountId(line) || 'account'}-${line?.date || ''}-${line?.name || ''}`;

const getSearchText = (line) => [
  line?.date, getMoveName(line), getJournalCode(line), getJournalName(line),
  getAccountCode(line), getAccountName(line), getPartnerName(line), line?.name,
  getReconcileLabel(line), getStateLabel(getLineState(line)),
].filter(Boolean).join(' ');

const getErrorMessage = (error, fallback) => {
  const data = error?.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (typeof data === 'string' && data.trim()) return data;
  return error?.message || fallback;
};

export default function EcrituresComptablesList() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeData = useRouteLoaderData('app-root');
  const { activeEntity } = useEntity();
  const moveIdFilter = useMemo(
    () => new URLSearchParams(location.search).get('move_id'),
    [location.search],
  );
  const hasPreparedRouteData = routeData?.pathname === location.pathname
    && String(routeData.companyId || '') === String(activeEntity?.id || '')
    && String(routeData.moveIdFilter || '') === String(moveIdFilter || '')
    && (Array.isArray(routeData.entryLines) || routeData.entryError);
  const routeDataKey = hasPreparedRouteData
    ? `${routeData.pathname}:${routeData.moveIdFilter || ''}`
    : null;

  const [lines, setLines] = useState(() => hasPreparedRouteData ? routeData.entryLines || [] : []);
  const [loading, setLoading] = useState(() => !hasPreparedRouteData);
  const [error, setError] = useState(() => hasPreparedRouteData ? routeData.entryError || '' : '');
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(entryLinesIndex.features.pagination.defaultPageSize);
  const [total, setTotal] = useState(() => hasPreparedRouteData ? Number(routeData.entryTotal || 0) : 0);
  const [visibleColumnIds, setVisibleColumnIds] = useState(DEFAULT_COLUMNS);
  const [sortColumn, setSortColumn] = useState(entryLinesIndex.features.sorting.defaultField);
  const [sortDirection, setSortDirection] = useState(entryLinesIndex.features.sorting.defaultDirection);
  const requestIdRef = useRef(0);
  const consumedRouteDataKeyRef = useRef(null);

  const loadLines = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError('');
    try {
      const entityId = activeEntity?.id;
      const stateFilter = activeFilters.find((filter) => filter.field === 'state')?.value;
      const response = await apiClient.get(API.moveLines, {
        params: {
          company: entityId || undefined,
          company_id: entityId || undefined,
          move_id: moveIdFilter || undefined,
          page,
          page_size: pageSize,
          search: search.trim() || undefined,
          move__state: stateFilter || undefined,
          ordering: sortColumn
            ? `${sortDirection === 'desc' ? '-' : ''}${ORDERING_FIELDS[sortColumn] || 'date'}`
            : undefined,
        },
      });
      if (requestId !== requestIdRef.current) return;
      const payload = response?.data ?? response;
      const nextLines = normalizeApiList(payload);
      setLines(nextLines);
      setTotal(Number(payload?.count ?? payload?.total ?? nextLines.length));
      setSelectedIds([]);
    } catch (requestError) {
      if (requestId !== requestIdRef.current) return;
      setLines([]);
      setTotal(0);
      setError(getErrorMessage(requestError, entryLinesIndex.features.states.error));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [activeEntity?.id, activeFilters, moveIdFilter, page, pageSize, search, sortColumn, sortDirection]);

  useEffect(() => {
    if (hasPreparedRouteData && consumedRouteDataKeyRef.current !== routeDataKey) {
      consumedRouteDataKeyRef.current = routeDataKey;
      setLines(routeData.entryLines || []);
      setTotal(Number(routeData.entryTotal || 0));
      setError(routeData.entryError || '');
      setLoading(false);
      return undefined;
    }

    const delay = search.trim() ? 250 : 0;
    const timer = window.setTimeout(() => { void loadLines(); }, delay);
    return () => window.clearTimeout(timer);
  }, [hasPreparedRouteData, loadLines, location.pathname, moveIdFilter, routeData, routeDataKey, search]);

  useEffect(() => { setPage(1); }, [search, activeFilters, moveIdFilter, pageSize]);

  const clearMoveFilter = useCallback(() => {
    const params = new URLSearchParams(location.search);
    params.delete('move_id');
    params.delete('piece_id');

    const nextState = { ...(location.state || {}) };
    delete nextState.move_id;
    delete nextState.moveId;
    delete nextState.piece_id;
    delete nextState.pieceId;
    delete nextState.pieceName;

    navigate(
      {
        pathname: location.pathname,
        search: params.toString() ? `?${params.toString()}` : '',
      },
      { replace: true, state: nextState },
    );
  }, [location.pathname, location.search, location.state, navigate]);

  const toggleFilter = useCallback((field, value, label) => {
    setActiveFilters((current) => {
      const existing = current.some((item) => item.field === field && item.value === value);
      return existing
        ? current.filter((item) => item.field !== field || item.value !== value)
        : [...current, { id: `${field}:${value}`, field, value, label }];
    });
  }, []);

  const removeFilter = useCallback((filterOrId) => {
    const filterId = typeof filterOrId === 'object' ? filterOrId?.id : filterOrId;
    if (filterId === 'move') {
      clearMoveFilter();
      return;
    }
    setActiveFilters((current) => current.filter((item) => item.id !== filterId));
  }, [clearMoveFilter]);

  const filteredLines = useMemo(() => lines.filter((line) => {
    if (moveIdFilter && String(getMoveId(line)) !== String(moveIdFilter)) return false;
    if (search.trim() && !normalizeText(getSearchText(line)).includes(normalizeText(search))) return false;
    return activeFilters.every((filter) => {
      if (filter.field === 'state') return normalizeText(getLineState(line)) === filter.value;
      if (filter.field === 'reconcile') return normalizeText(getReconcileLabel(line)) === filter.value;
      return true;
    });
  }), [activeFilters, lines, moveIdFilter, search]);

  const columns = useMemo(() => [
    { id: 'date', label: 'Date comptable', width: 132, minWidth: 110, value: (line) => line?.date || '', render: (_, line) => <span>{formatDate(line?.date)}</span> },
    {
      id: 'piece', label: 'N° Pièce', width: 155, minWidth: 120, value: getMoveName,
      render: (_, line) => {
        const moveId = getMoveId(line);
        return moveId ? <button type="button" className="font-medium text-teal-700 hover:text-purple-700 hover:underline" onClick={(event) => { event.stopPropagation(); navigate(`/comptabilite/pieces/${moveId}`); }}>{getMoveName(line)}</button> : '—';
      },
    },
    { id: 'journal', label: 'Journal', width: 110, minWidth: 90, value: (line) => `${getJournalCode(line)} ${getJournalName(line)}`, render: (_, line) => <div className="min-w-0" title={`${getJournalCode(line)} - ${getJournalName(line)}`}><div className="truncate font-medium">{getJournalCode(line)}</div>{getJournalName(line) && <div className="truncate text-[11px] text-gray-500">{getJournalName(line)}</div>}</div> },
    {
      id: 'account', label: 'Compte', width: 190, minWidth: 145, value: (line) => `${getAccountCode(line)} ${getAccountName(line)}`,
      render: (_, line) => {
        const accountId = getAccountId(line);
        return <div className="min-w-0" title={`${getAccountCode(line)} - ${getAccountName(line)}`}><button type="button" disabled={!accountId} onClick={(event) => { event.stopPropagation(); if (accountId) navigate(`/comptabilite/accounts/${accountId}`); }} className="block truncate font-semibold text-teal-700 hover:text-purple-700 hover:underline disabled:text-gray-700 disabled:no-underline">{getAccountCode(line)}</button>{getAccountName(line) && <div className="truncate text-[11px] text-gray-500">{getAccountName(line)}</div>}</div>;
      },
    },
    { id: 'partner', label: 'Partenaire', width: 170, minWidth: 120, value: getPartnerName, render: (value) => <span className="block truncate" title={value}>{value}</span> },
    { id: 'label', label: 'Libellé', width: 235, minWidth: 140, value: (line) => line?.name || '', render: (value) => <span className="block truncate" title={value}>{value || '—'}</span> },
    { id: 'debit', label: 'Débit', width: 145, minWidth: 120, align: 'right', value: (line) => Number(line?.debit || 0), render: (value, line) => <span className="whitespace-nowrap">{formatAmount(value, line?.currency_code || line?.currency?.name)}</span> },
    { id: 'credit', label: 'Crédit', width: 145, minWidth: 120, align: 'right', value: (line) => Number(line?.credit || 0), render: (value, line) => <span className="whitespace-nowrap">{formatAmount(value, line?.currency_code || line?.currency?.name)}</span> },
    { id: 'reconcile', label: 'Lettrage', width: 115, minWidth: 95, value: getReconcileLabel, render: (_, line) => <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${getReconcileClass(line)}`}>{getReconcileLabel(line)}</span> },
    { id: 'state', label: 'État', width: 120, minWidth: 95, value: (line) => getStateLabel(getLineState(line)), render: (_, line) => <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${getStateClass(getLineState(line))}`}>{getStateLabel(getLineState(line))}</span> },
  ], [navigate]);

  const filteredMoveName = useMemo(() => {
    if (!moveIdFilter) return '';
    const line = lines.find((item) => String(getMoveId(item)) === String(moveIdFilter));
    return line ? getMoveName(line) : '';
  }, [lines, moveIdFilter]);

  const filterChips = useMemo(() => [
    ...(moveIdFilter ? [{
      id: 'move',
      label: `Pièce : ${filteredMoveName || moveIdFilter}`,
      className: 'bg-purple-100 text-purple-700',
    }] : []),
    ...activeFilters.map((filter) => ({
      id: filter.id,
      label: filter.label,
      field: filter.field,
      value: filter.value,
    })),
  ], [activeFilters, filteredMoveName, moveIdFilter]);

  const clearAllFilters = useCallback(() => {
    setSearch('');
    setActiveFilters([]);
    clearMoveFilter();
  }, [clearMoveFilter]);

  const renderFilters = useCallback(({ close }) => (
    <FilterPanel>
      <FilterSection title={entryLinesIndex.features.filters.items.find((filter) => filter.key === 'state')?.label} bordered={false}>
        <FilterOptions>
          {[
            ['draft', 'Brouillon'],
            ['posted', 'Comptabilisé'],
            ['cancel', 'Annulé'],
            ['deleted', 'Supprimé'],
          ].map(([value, label]) => (
            <FilterOption
              key={value}
              active={activeFilters.some((filter) => filter.field === 'state' && filter.value === value)}
              onClick={() => toggleFilter('state', value, label)}
            >
              {label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>

      <FilterSection title={entryLinesIndex.features.filters.items.find((filter) => filter.key === 'reconcile')?.label}>
        <FilterOptions>
          {[
            ['non lettre', 'Non lettré'],
            ['partiel', 'Partiel'],
            ['lettre', 'Lettré'],
          ].map(([value, label]) => (
            <FilterOption
              key={value}
              active={activeFilters.some((filter) => filter.field === 'reconcile' && filter.value === value)}
              onClick={() => toggleFilter('reconcile', value, label)}
            >
              {label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>

      {(activeFilters.length > 0 || moveIdFilter || search.trim()) && (
        <FilterSection>
          <FilterClear onClick={() => { clearAllFilters(); close(); }} />
        </FilterSection>
      )}
    </FilterPanel>
  ), [activeFilters, clearAllFilters, moveIdFilter, search, toggleFilter]);

  const rowPreview = useMemo(() => ({
    delay: entryLinesIndex.features.hoverPreview.delay,
    width: entryLinesIndex.features.hoverPreview.width,
    maxHeight: entryLinesIndex.features.hoverPreview.maxHeight,
    label: entryLinesIndex.features.hoverPreview.label,
    load: (line, { signal } = {}) => piecesPreviewAdapter.getAccountLines(
      { id: getMoveId(line) },
      activeEntity?.id,
      { signal, excludeLineId: line?.id },
    ),
    render: ({ data }) => <EntityCard entity={entryLinesEntity} record={data || { account_lines: [] }} />,
  }), [activeEntity?.id]);

  const selectionActions = useMemo(() => entryLinesIndex.features.bulkActions.actions.map(({ key }) => ({
    id: key,
    label: 'Exporter la sélection',
    onClick: ({ selectedRows }) => exportRowsToCsv(selectedRows, columns, 'ecritures-comptables-selection'),
  })), [columns]);

  const summaryValues = {
    'entry-count': filteredLines.length,
    'entry-debit': formatAmount(filteredLines.reduce((sum, line) => sum + Number(line?.debit || 0), 0)),
    'entry-credit': formatAmount(filteredLines.reduce((sum, line) => sum + Number(line?.credit || 0), 0)),
  };

  return <UnifiedIndexPage
    title="Écritures comptables"
    modelName={ACCOUNT_MOVE_LINE_MODEL}
    pageHeader={{ summary: entryLinesIndex.features.summary.items.map((item) => ({ ...item, value: summaryValues[item.id] })) }}
    memoryKey={MEMORY_KEY}
    rows={filteredLines}
    columns={columns}
    rowKey={getLineId}
    loading={loading}
    error={error}
    onDismissError={() => setError('')}
    emptyText={moveIdFilter ? 'Aucune écriture comptable pour cette pièce' : entryLinesIndex.features.states.empty}
    loadingText={entryLinesIndex.features.states.loading}
    searchValue={search}
    onSearchChange={setSearch}
    searchPlaceholder={entryLinesIndex.features.search.placeholder}
    filterChips={filterChips}
    onRemoveFilterChip={removeFilter}
    onClearFilters={clearAllFilters}
    renderFilters={renderFilters}
    groupByOptions={entryLinesIndex.features.grouping.fields.map(({ key, label }) => ({ id: key, label }))}
    primaryAction={{ label: 'Nouvelle pièce', icon: <FiPlus size={14} />, onClick: () => navigate('/comptabilite/pieces/create') }}
    selectedRowKeys={selectedIds}
    onSelectionChange={setSelectedIds}
    selectionActions={selectionActions}
    renderSelectionSummary={(selectedRows) => <span><FiCheck className="mr-1 inline" size={13} />{selectedRows.length} sélectionnée(s)</span>}
    onRowOpen={(line) => { const moveId = getMoveId(line); if (moveId) navigate(`/comptabilite/pieces/${moveId}`); }}
    page={page}
    onPageChange={setPage}
    pageSize={pageSize}
    onPageSizeChange={(nextPageSize) => { setPage(1); setPageSize(nextPageSize); }}
    pageSizeOptions={entryLinesIndex.features.pagination.pageSizeOptions}
    total={total}
    serverSide
    visibleColumnIds={visibleColumnIds}
    onVisibleColumnsChange={setVisibleColumnIds}
    defaultVisibleColumnIds={DEFAULT_COLUMNS}
    defaultSortColumn={entryLinesIndex.features.sorting.defaultField}
    defaultSortDirection={entryLinesIndex.features.sorting.defaultDirection}
    viewModes={entryLinesIndex.features.views.modes}
    defaultViewMode={entryLinesIndex.features.views.defaultMode}
    sortColumn={sortColumn}
    sortDirection={sortDirection}
    onSortChange={(columnId, direction) => {
      setPage(1);
      setSortColumn(columnId);
      setSortDirection(direction);
    }}
    footerText={`${total} écriture(s)`}
    rowPreview={rowPreview}
  />;
}
