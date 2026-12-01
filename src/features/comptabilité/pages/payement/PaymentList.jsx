// src/features/comptabilite/pages/payement/PaymentList.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiCheck, FiEye, FiPlus, FiX } from 'react-icons/fi';
import { useLocation, useNavigate, useRouteLoaderData } from 'react-router-dom';

import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import { paymentsIndex } from '../../../../entities/accounting/lot2Indexes';
import {
  FilterClear,
  FilterOption,
  FilterOptions,
  FilterPanel,
  FilterSection,
} from '../../../../components/shared/FilterPanel';
import { useUi } from '../../../../context/UiContext';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import { formatDate } from '../../../../utils/format';
import StatusBadge from '../../../../components/StatusBadge';
import axiosInstance from '../../../../config/axiosInstance';
import {
  getActionErrorMessage,
  getActiveEntityId,
  normalizeApiList,
  normalizeText,
} from './paymentShared.jsx';

const API = { payments: 'compta/payments/' };
const MEMORY_KEY = 'comptabilite:payments:index:v3';
const CACHE_KEY = 'somane:payments:list-cache:v2';
const DEFAULT_COLUMNS = [
  'date', 'number', 'type', 'partner', 'journal',
  'method', 'reference', 'amount', 'state',
];
const PAYMENT_TYPES = {
  inbound: 'Encaissement',
  outbound: 'Décaissement',
  transfer: 'Transfert',
};
const STATES = {
  draft: 'Brouillon',
  posted: 'Validé',
  cancel: 'Annulé',
  cancelled: 'Annulé',
};

const readCache = () => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    return Array.isArray(parsed?.rows) ? parsed.rows : [];
  } catch {
    return [];
  }
};

const writeCache = (rows) => {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ rows, savedAt: Date.now() }));
  } catch {}
};

const paymentNumber = (payment) => (
  payment.name && payment.name !== '/' ? payment.name : 'Brouillon'
);
const partnerLabel = (payment) => (
  payment.partner_name
  || payment.partner_id_label
  || payment.partner?.nom
  || payment.partner?.name
  || '-'
);
const journalLabel = (payment) => (
  payment.journal_name
  || payment.journal_id_label
  || payment.journal?.name
  || payment.journal?.code
  || '-'
);
const methodLabel = (payment) => (
  payment.payment_method_name
  || payment.payment_method_id_label
  || payment.payment_method?.name
  || '-'
);
const currencyCode = (payment) => (
  payment.currency_code
  || payment.currency?.code
  || payment.currency_id_label?.split(' - ')[0]
  || 'XOF'
);
const formatAmount = (payment) => (
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(payment.amount || 0))} ${currencyCode(payment)}`
);

const StateBadge = ({ state }) => {
  const normalized = ['cancelled', 'canceled'].includes(state) ? 'cancel' : (state || 'draft');
  return <StatusBadge status={normalized} label={STATES[normalized] || normalized} />;
};

export default function PaymentList() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeData = useRouteLoaderData('app-root');
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'comptabilite.AccountPayment', 'list', {
      preferredViewKey: 'somane_ui.accounting_accountpayment_tree',
    }),
    [configuration],
  );
  const entityId = getActiveEntityId();
  const initialRoutePayments = routeData?.pathname === location.pathname
    && String(routeData.companyId || '') === String(entityId || '')
    && Array.isArray(routeData.paymentRows)
    ? routeData.paymentRows
    : null;
  const [payments, setPayments] = useState(() => initialRoutePayments || readCache());
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadPayments = useCallback(async ({ silent = false } = {}) => {
    if (!silent && !payments.length) setLoading(true);
    setError('');
    try {
      const response = await axiosInstance.get(API.payments, {
        params: {
          company: entityId || undefined,
          company_id: entityId || undefined,
          page_size: 1000,
          ordering: '-payment_date,-id',
        },
      });
      const rows = normalizeApiList(response.data);
      setPayments(rows);
      writeCache(rows);
    } catch (requestError) {
      setError(getActionErrorMessage(requestError, 'Impossible de charger les paiements.'));
    } finally {
      setLoading(false);
    }
  }, [entityId, payments.length]);

  useEffect(() => {
    if (routeData?.pathname === location.pathname && String(routeData.companyId || '') === String(entityId || '')) {
      if (Array.isArray(routeData.paymentRows)) {
        setPayments(routeData.paymentRows);
        writeCache(routeData.paymentRows);
        setLoading(false);
      }
      if (routeData.paymentError) setError(routeData.paymentError);
      return;
    }

    const returned = location.state?.createdRecord || location.state?.updatedRecord;
    if (returned?.id) {
      setPayments((current) => {
        const exists = current.some((row) => String(row.id) === String(returned.id));
        const rows = exists
          ? current.map((row) => String(row.id) === String(returned.id) ? returned : row)
          : [returned, ...current];
        writeCache(rows);
        return rows;
      });
    }
    loadPayments({ silent: payments.length > 0 });
  }, [entityId, loadPayments, location.pathname, location.state, payments.length, routeData]);

  const filteredRows = useMemo(() => {
    const query = normalizeText(search);
    return payments.filter((payment) => {
      if (typeFilter !== 'all' && payment.payment_type !== typeFilter) return false;
      if (stateFilter !== 'all') {
        const state = ['cancelled', 'canceled'].includes(payment.state)
          ? 'cancel'
          : (payment.state || 'draft');
        if (state !== stateFilter) return false;
      }
      if (!query) return true;
      return normalizeText([
        paymentNumber(payment),
        PAYMENT_TYPES[payment.payment_type],
        partnerLabel(payment),
        journalLabel(payment),
        methodLabel(payment),
        payment.reference,
        payment.ref,
        payment.amount,
        currencyCode(payment),
        STATES[payment.state],
      ].filter(Boolean).join(' ')).includes(query);
    });
  }, [payments, search, stateFilter, typeFilter]);

  const pageSummary = useMemo(() => {
    const countState = (states) => filteredRows.filter((payment) => (
      states.includes(['cancelled', 'canceled'].includes(payment.state) ? 'cancel' : (payment.state || 'draft'))
    )).length;
    return [
      { id: 'validated', label: 'Paiements validés', value: countState(['posted']) },
      { id: 'draft', label: 'Brouillons', value: countState(['draft']) },
      { id: 'cancelled', label: 'Annulés', value: countState(['cancel']) },
    ];
  }, [filteredRows]);

  const selectedRows = useMemo(() => {
    const ids = new Set(selectedIds.map(String));
    return payments.filter((payment) => ids.has(String(payment.id)));
  }, [payments, selectedIds]);

  const openPayment = useCallback((payment) => {
    navigate(`/comptabilite/paiements/${payment.id}`, {
      state: { paymentRecord: payment },
    });
  }, [navigate]);

  const runAction = useCallback(async (action) => {
    if (!selectedRows.length || actionLoading) return;
    const verb = action === 'validate' ? 'valider' : 'annuler';
    if (!window.confirm(`Voulez-vous ${verb} ${selectedRows.length} paiement(s) ?`)) return;
    setActionLoading(true);
    setError('');
    try {
      await Promise.all(selectedRows.map((payment) => (
        axiosInstance.post(`${API.payments}${payment.id}/${action}/`)
      )));
      setSelectedIds([]);
      setSuccess('Action effectuée avec succès.');
      await loadPayments({ silent: true });
    } catch (requestError) {
      setError(getActionErrorMessage(requestError, "Impossible d'exécuter cette action."));
    } finally {
      setActionLoading(false);
    }
  }, [actionLoading, loadPayments, selectedRows]);

  const baseColumns = useMemo(() => [
    {
      id: 'date', label: 'Date', width: 105,
      value: (row) => row.payment_date,
      render: (value) => formatDate(value, '-'),
    },
    {
      id: 'number', label: 'N° Paiement', minWidth: 145,
      value: paymentNumber,
      render: (value) => <span className="font-semibold text-teal-700">{value}</span>,
    },
    {
      id: 'type', label: 'Type', minWidth: 120,
      value: (row) => PAYMENT_TYPES[row.payment_type] || row.payment_type || '-',
    },
    { id: 'partner', label: 'Partenaire', minWidth: 170, value: partnerLabel },
    { id: 'journal', label: 'Journal', minWidth: 130, value: journalLabel },
    { id: 'method', label: 'Méthode', minWidth: 150, value: methodLabel },
    {
      id: 'reference', label: 'Référence', minWidth: 135,
      value: (row) => row.reference || row.ref || '-',
    },
    {
      id: 'amount', label: 'Montant', minWidth: 145, numeric: true,
      value: (row) => Number(row.amount || 0),
      render: (_, row) => <span className="font-semibold tabular-nums">{formatAmount(row)}</span>,
    },
    {
      id: 'state', label: 'État', width: 105,
      value: (row) => STATES[row.state] || row.state,
      render: (_, row) => <StateBadge state={row.state} />,
    },
  ], []);
  const columns = useMemo(() => applyConfiguredListColumns(
    baseColumns,
    configuredList?.fields,
    {
      payment_date: 'date', name: 'number', payment_type: 'type',
      partner: 'partner', journal: 'journal', payment_method_id: 'method',
      reference: 'reference', amount: 'amount', state: 'state',
    },
  ), [baseColumns, configuredList]);
  const configuredColumnIds = useMemo(() => configuredList?.fields?.map((field) => ({
    payment_date: 'date', name: 'number', payment_type: 'type',
    partner: 'partner', journal: 'journal', payment_method_id: 'method',
    reference: 'reference', amount: 'amount', state: 'state',
  }[field.name] || field.name)).filter((id) => baseColumns.some((column) => column.id === id)), [baseColumns, configuredList]);

  useEffect(() => {
    if (configuredColumnIds?.length) setVisibleColumns(configuredColumnIds);
  }, [configuredColumnIds, configuredList?.view?.id]);

  const filterChips = useMemo(() => {
    const chips = [];
    if (typeFilter !== 'all') chips.push({ id: 'type', label: PAYMENT_TYPES[typeFilter] });
    if (stateFilter !== 'all') chips.push({ id: 'state', label: STATES[stateFilter] });
    return chips;
  }, [stateFilter, typeFilter]);

  const clearFilters = useCallback(() => {
    setTypeFilter('all');
    setStateFilter('all');
    setSearch('');
    setPage(1);
  }, []);

  const renderFilters = useCallback(({ close }) => (
    <FilterPanel>
      <FilterSection title="Type de paiement" bordered={false}>
        <FilterOptions>
          <FilterOption active={typeFilter === 'all'} onClick={() => { setTypeFilter('all'); setPage(1); }}>
            Tous
          </FilterOption>
          {Object.entries(PAYMENT_TYPES).map(([value, label]) => (
            <FilterOption
              key={value}
              active={typeFilter === value}
              onClick={() => { setTypeFilter(value); setPage(1); }}
            >
              {label}s
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>
      <FilterSection title="État">
        <FilterOptions>
          <FilterOption active={stateFilter === 'all'} onClick={() => { setStateFilter('all'); setPage(1); }}>
            Tous
          </FilterOption>
          {[
            ['draft', 'Brouillon'],
            ['posted', 'Validé'],
            ['cancel', 'Annulé'],
          ].map(([value, label]) => (
            <FilterOption
              key={value}
              active={stateFilter === value}
              onClick={() => { setStateFilter(value); setPage(1); }}
            >
              {label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>
      {(typeFilter !== 'all' || stateFilter !== 'all' || search.trim()) && (
        <FilterSection>
          <FilterClear onClick={() => { clearFilters(); close(); }} />
        </FilterSection>
      )}
    </FilterPanel>
  ), [clearFilters, search, stateFilter, typeFilter]);

  const selectionActions = useMemo(() => [
    {
      id: 'view', label: 'Ouvrir', icon: <FiEye size={13} />,
      disabled: selectedRows.length !== 1,
      onClick: () => selectedRows[0] && openPayment(selectedRows[0]),
    },
    {
      id: 'validate', label: 'Valider', icon: <FiCheck size={13} />, variant: 'success',
      disabled: actionLoading || !selectedRows.some((row) => !row.state || row.state === 'draft'),
      onClick: () => runAction('validate'),
    },
    {
      id: 'cancel', label: 'Annuler', icon: <FiX size={13} />, variant: 'danger',
      disabled: actionLoading || !selectedRows.some((row) => row.state === 'posted'),
      onClick: () => runAction('cancel'),
    },
  ], [actionLoading, openPayment, runAction, selectedRows]);

  return (
    <UnifiedIndexPage
      indexDefinition={paymentsIndex}
      title="Paiements"
      modelName="comptabilite.AccountPayment"
      pageHeader={{ summary: pageSummary }}
      memoryKey={MEMORY_KEY}
      favoriteState={{ typeFilter, stateFilter }}
      onApplyFavoriteState={(state) => {
        if (state?.typeFilter) setTypeFilter(state.typeFilter);
        if (state?.stateFilter) setStateFilter(state.stateFilter);
        setPage(1);
      }}
      rows={filteredRows}
      rowKey="id"
      columns={columns}
      loading={loading && !payments.length}
      error={error}
      success={success}
      messageDuration={15000}
      onDismissError={() => setError('')}
      onDismissSuccess={() => setSuccess('')}
      emptyText="Aucun paiement"
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPage(1); }}
      searchPlaceholder="Rechercher un paiement..."
      filterChips={filterChips}
      onRemoveFilterChip={(chip) => {
        if (chip.id === 'type') setTypeFilter('all');
        if (chip.id === 'state') setStateFilter('all');
        setPage(1);
      }}
      onClearFilters={clearFilters}
      renderFilters={renderFilters}
      primaryAction={{
        label: 'Nouveau paiement',
        icon: <FiPlus size={14} />,
        onClick: () => navigate('/comptabilite/paiements/create'),
      }}
      selectedRowKeys={selectedIds}
      onSelectionChange={setSelectedIds}
      selectionActions={selectionActions}
      renderSelectionSummary={() => `${selectedIds.length} paiement(s) sélectionné(s)`}
      onRowOpen={openPayment}
      page={page}
      onPageChange={setPage}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      pageSizeOptions={[15, 25, 50, 100]}
      visibleColumnIds={visibleColumns}
      defaultVisibleColumnIds={DEFAULT_COLUMNS}
      onVisibleColumnsChange={setVisibleColumns}
      defaultSortColumn="date"
      defaultSortDirection="desc"
      footerText={`${filteredRows.length} paiement(s)`}
    />
  );
}
