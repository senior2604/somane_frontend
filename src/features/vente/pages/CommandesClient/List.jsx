import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiRefreshCw } from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import StatusBadge from '../../../../components/StatusBadge';
import {
  FilterClear,
  FilterOption,
  FilterOptions,
  FilterPanel,
  FilterSection,
} from '../../../../components/shared/FilterPanel';
import { useEntity } from '../../../../context/EntityContext';
import { useUi } from '../../../../context/UiContext';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import { formatDate } from '../../../../utils/format';
import { commandesService, equipesService, referentielsService, formatAmount } from '../../services';

const MODEL_NAME = 'ventes.SalesOrder';
const MEMORY_KEY = 'ventes:commandes-client:index:v2';

const STATE_LABELS = {
  draft: 'Devis',
  sent: 'Envoyé',
  sale: 'Confirmé',
  done: 'Terminé',
  cancel: 'Annulé',
};
const INVOICE_LABELS = {
  no: 'Non facturé',
  to_invoice: 'À facturer',
  invoiced: 'Facturé',
};
const DELIVERY_LABELS = {
  no: 'Non livré',
  partial: 'Partiel',
  full: 'Livré',
};
const DEFAULT_COLUMNS = [
  'date_order', 'name', 'client', 'client_order_ref', 'team',
  'amount_untaxed', 'amount_total', 'state', 'invoice_status', 'delivery_status',
];

const filterValue = (order, field) => {
  switch (field) {
    case 'date_order': return order.date_order || '';
    case 'name': return order.name || '';
    case 'client': return order.partner_detail?.displayName || '';
    case 'client_order_ref': return order.client_order_ref || '';
    case 'team': return order.team_detail?.name || order.team_name || '';
    case 'state': return order.state || '';
    case 'invoice_status': return order.invoice_status || '';
    case 'delivery_status': return order.delivery_status || '';
    default: return '';
  }
};

const formatFilterLabel = ({ field, value }) => {
  const labels = {
    state: STATE_LABELS,
    invoice_status: INVOICE_LABELS,
    delivery_status: DELIVERY_LABELS,
  }[field];
  const fieldLabels = {
    state: 'État',
    invoice_status: 'Facturation',
    delivery_status: 'Livraison',
    client: 'Client',
  };
  return `${fieldLabels[field] || field} : ${labels?.[value] || value}`;
};

function ClientCell({ partner }) {
  if (!partner) return '—';
  return (
    <div className="min-w-0 leading-tight">
      <div className="truncate font-medium">{partner.displayName || partner.name || 'Client'}</div>
      {partner.email && <div className="truncate text-xs text-[var(--somane-text-muted)]">{partner.email}</div>}
    </div>
  );
}

export default function CommandesClientList() {
  const navigate = useNavigate();
  const { activeEntity } = useEntity();
  const { configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, MODEL_NAME, 'list', {
      preferredViewKey: 'somane_ui.sales_order_tree',
    }),
    [configuration],
  );

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [activeRowId, setActiveRowId] = useState(null);
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState([]);
  const [partnersMap, setPartnersMap] = useState({});
  const [teamsMap, setTeamsMap] = useState({});
  const [currenciesMap, setCurrenciesMap] = useState({});
  const [referentialsLoaded, setReferentialsLoaded] = useState(false);
  const [partnerList, setPartnerList] = useState([]);

  useEffect(() => {
    if (!activeEntity) {
      setError('Veuillez sélectionner une entité pour voir les commandes.');
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    const loadReferentials = async () => {
      try {
        const [partners, teams, currencies] = await Promise.all([
          referentielsService.getPartners(activeEntity.id),
          equipesService.getAll(activeEntity.id),
          referentielsService.getCurrencies?.() || [],
        ]);
        if (cancelled) return;
        const nextPartners = {};
        const partnerNames = [];
        (Array.isArray(partners) ? partners : []).forEach((partner) => {
          const name = partner.raison_sociale || partner.nom || partner.name || 'Client';
          nextPartners[partner.id] = { ...partner, displayName: name };
          partnerNames.push(name);
        });
        setPartnersMap(nextPartners);
        setPartnerList([...new Set(partnerNames)].sort((a, b) => a.localeCompare(b, 'fr')));
        setTeamsMap(Object.fromEntries((Array.isArray(teams) ? teams : []).map((team) => [team.id, team])));
        setCurrenciesMap(Object.fromEntries((Array.isArray(currencies) ? currencies : []).map((currency) => [currency.id, currency])));
      } catch (loadError) {
        console.error('Erreur de chargement des référentiels de vente :', loadError);
      } finally {
        if (!cancelled) setReferentialsLoaded(true);
      }
    };

    setReferentialsLoaded(false);
    loadReferentials();
    return () => { cancelled = true; };
  }, [activeEntity]);

  const loadData = useCallback(async () => {
    if (!activeEntity || !referentialsLoaded) return;
    setLoading(true);
    setError('');
    try {
      const response = await commandesService.getAll(activeEntity.id);
      const records = Array.isArray(response) ? response : response?.results || [];
      setOrders(records.map((order) => ({
        ...order,
        partner_detail: order.partner_id ? partnersMap[order.partner_id] : null,
        team_detail: order.team_id ? teamsMap[order.team_id] : null,
        currency_detail: order.currency_id ? currenciesMap[order.currency_id] : null,
      })));
      setSelectedOrderIds([]);
      setActiveRowId(null);
    } catch (loadError) {
      console.error('Erreur de chargement des commandes :', loadError);
      setError('Impossible de charger les commandes clients.');
    } finally {
      setLoading(false);
    }
  }, [activeEntity, currenciesMap, partnersMap, referentialsLoaded, teamsMap]);

  useEffect(() => {
    if (referentialsLoaded && activeEntity) loadData();
  }, [activeEntity, loadData, referentialsLoaded]);

  const filteredOrders = useMemo(() => {
    const filtersByField = new Map();
    activeFilters.forEach((filter) => {
      const values = filtersByField.get(filter.field) || [];
      values.push(filter.value);
      filtersByField.set(filter.field, values);
    });
    const query = search.trim().toLocaleLowerCase('fr');

    return orders.filter((order) => {
      const matchesFilters = [...filtersByField.entries()].every(([field, values]) => (
        values.some((value) => String(filterValue(order, field)).toLocaleLowerCase('fr').includes(String(value).toLocaleLowerCase('fr')))
      ));
      if (!matchesFilters) return false;
      if (!query) return true;
      const searchable = [
        order.name,
        order.client_order_ref,
        order.partner_detail?.displayName,
        order.team_detail?.name,
        order.state,
        order.invoice_status,
        order.delivery_status,
      ].filter(Boolean).join(' ').toLocaleLowerCase('fr');
      return searchable.includes(query);
    });
  }, [activeFilters, orders, search]);

  const getCurrencyCode = useCallback((order) => (
    order.currency_detail?.code
    || currenciesMap[order.currency_id]?.code
    || 'XOF'
  ), [currenciesMap]);

  const columns = useMemo(() => {
    const baseColumns = [
      { id: 'date_order', fieldName: 'date_order', label: 'Date', width: 115, minWidth: 100, sortType: 'date', value: (order) => order.date_order || '', render: (value) => formatDate(value) },
      { id: 'name', fieldName: 'name', label: 'N° Commande', width: 145, minWidth: 120, value: (order) => order.name || '—' },
      { id: 'client', fieldName: 'partner_id', label: 'Client', width: 190, minWidth: 140, value: (order) => order.partner_detail, render: (partner) => <ClientCell partner={partner} /> },
      { id: 'client_order_ref', fieldName: 'client_order_ref', label: 'Réf. client', width: 125, minWidth: 100, value: (order) => order.client_order_ref || '—' },
      { id: 'team', fieldName: 'team_id', label: 'Équipe', width: 130, minWidth: 100, value: (order) => order.team_detail?.name || order.team_name || '—' },
      { id: 'amount_untaxed', fieldName: 'amount_untaxed', label: 'HT', width: 130, minWidth: 110, numeric: true, value: (order) => Number(order.amount_untaxed) || 0, render: (amount, order) => <>{formatAmount(amount)} <span className="text-[var(--somane-text-muted)]">{getCurrencyCode(order)}</span></> },
      { id: 'amount_total', fieldName: 'amount_total', label: 'TTC', width: 140, minWidth: 115, numeric: true, value: (order) => Number(order.amount_total) || 0, render: (amount, order) => <><strong>{formatAmount(amount)}</strong> <span className="text-[var(--somane-text-muted)]">{getCurrencyCode(order)}</span></> },
      { id: 'state', fieldName: 'state', label: 'État', width: 120, minWidth: 105, value: (order) => order.state || '', render: (state) => <StatusBadge status={state} label={STATE_LABELS[state] || state || 'Inconnu'} /> },
      { id: 'invoice_status', fieldName: 'invoice_status', label: 'Facturation', width: 130, minWidth: 110, value: (order) => order.invoice_status || '', render: (status) => <StatusBadge status={status} label={INVOICE_LABELS[status] || status || '—'} /> },
      { id: 'delivery_status', fieldName: 'delivery_status', label: 'Livraison', width: 120, minWidth: 100, value: (order) => order.delivery_status || '', render: (status) => <StatusBadge status={status} label={DELIVERY_LABELS[status] || status || '—'} /> },
    ];
    return applyConfiguredListColumns(baseColumns, configuredList?.fields, {
      partner_id: 'client',
      team_id: 'team',
    });
  }, [configuredList?.fields, getCurrencyCode]);

  const toggleFilter = useCallback((field, value) => {
    setActiveFilters((current) => {
      const existing = current.find((filter) => filter.field === field && filter.value === value);
      if (existing) return current.filter((filter) => filter !== existing);
      return [...current, { id: `${field}-${value}-${Date.now()}`, field, value }];
    });
  }, []);

  const filterChips = useMemo(() => activeFilters.map((filter) => ({
    id: filter.id,
    label: formatFilterLabel(filter),
  })), [activeFilters]);

  const removeFilterChip = useCallback((chip) => {
    setActiveFilters((current) => current.filter((filter) => filter.id !== chip.id));
  }, []);

  const renderFilters = useCallback(({ close }) => {
    const stateOptions = Object.entries(STATE_LABELS);
    const invoiceOptions = Object.entries(INVOICE_LABELS);
    const deliveryOptions = Object.entries(DELIVERY_LABELS);
    return (
      <FilterPanel>
        <FilterSection title="État" bordered={false}>
          <FilterOptions>
            {stateOptions.map(([value, label]) => (
              <FilterOption key={value} active={activeFilters.some((filter) => filter.field === 'state' && filter.value === value)} onClick={() => toggleFilter('state', value)}>{label}</FilterOption>
            ))}
          </FilterOptions>
        </FilterSection>
        <FilterSection title="Facturation">
          <FilterOptions>
            {invoiceOptions.map(([value, label]) => (
              <FilterOption key={value} active={activeFilters.some((filter) => filter.field === 'invoice_status' && filter.value === value)} onClick={() => toggleFilter('invoice_status', value)}>{label}</FilterOption>
            ))}
          </FilterOptions>
        </FilterSection>
        <FilterSection title="Livraison">
          <FilterOptions>
            {deliveryOptions.map(([value, label]) => (
              <FilterOption key={value} active={activeFilters.some((filter) => filter.field === 'delivery_status' && filter.value === value)} onClick={() => toggleFilter('delivery_status', value)}>{label}</FilterOption>
            ))}
          </FilterOptions>
        </FilterSection>
        {partnerList.length > 0 && (
          <FilterSection title="Client">
            <FilterOptions scroll>
              {partnerList.map((partner) => (
                <FilterOption key={partner} active={activeFilters.some((filter) => filter.field === 'client' && filter.value === partner)} onClick={() => toggleFilter('client', partner)}>{partner}</FilterOption>
              ))}
            </FilterOptions>
          </FilterSection>
        )}
        {activeFilters.length > 0 && (
          <FilterSection>
            <FilterClear onClick={() => { setActiveFilters([]); setSearch(''); close(); }} />
          </FilterSection>
        )}
      </FilterPanel>
    );
  }, [activeFilters, partnerList, toggleFilter]);

  const handleBulkConfirm = useCallback(async () => {
    if (!selectedOrderIds.length) return;
    if (!window.confirm(`Confirmer ${selectedOrderIds.length} commande(s) ?`)) return;
    try {
      await Promise.all(selectedOrderIds.map((id) => commandesService.confirm(id, activeEntity?.id)));
      await loadData();
    } catch (actionError) {
      window.alert(`Erreur : ${actionError.response?.data?.error || actionError.message}`);
    }
  }, [activeEntity, loadData, selectedOrderIds]);

  const handleBulkCancel = useCallback(async () => {
    if (!selectedOrderIds.length) return;
    if (!window.confirm(`Annuler ${selectedOrderIds.length} commande(s) ?`)) return;
    try {
      await Promise.all(selectedOrderIds.map((id) => commandesService.cancel(id, activeEntity?.id)));
      await loadData();
    } catch (actionError) {
      window.alert(`Erreur : ${actionError.response?.data?.error || actionError.message}`);
    }
  }, [activeEntity, loadData, selectedOrderIds]);

  const handleDelete = useCallback(async () => {
    if (!selectedOrderIds.length) return;
    if (!window.confirm(`Supprimer ${selectedOrderIds.length} commande(s) ?`)) return;
    try {
      await Promise.all(selectedOrderIds.map((id) => commandesService.delete(id, activeEntity?.id)));
      await loadData();
    } catch (actionError) {
      window.alert(`Erreur : ${actionError.response?.data?.error || actionError.message}`);
    }
  }, [activeEntity, loadData, selectedOrderIds]);

  return (
    <UnifiedIndexPage
      title="Commandes clients"
      modelName={MODEL_NAME}
      memoryKey={MEMORY_KEY}
      rows={filteredOrders}
      rowKey="id"
      columns={columns}
      loading={loading}
      error={error}
      onDismissError={() => setError('')}
      emptyText={activeFilters.length || search ? 'Aucune commande ne correspond aux filtres.' : 'Aucune commande client.'}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Rechercher une commande, un client, une référence..."
      filterChips={filterChips}
      onRemoveFilterChip={removeFilterChip}
      renderFilters={renderFilters}
      primaryAction={{
        label: 'Nouvelle commande',
        icon: <FiPlus size={14} />,
        onClick: () => navigate('/vente/commandes/create'),
      }}
      trailingActions={[
        { id: 'refresh', label: 'Actualiser', icon: <FiRefreshCw size={14} />, onClick: loadData },
      ]}
      selectedRowKeys={selectedOrderIds}
      onSelectionChange={setSelectedOrderIds}
      selectionActions={[
        { id: 'confirm', label: 'Confirmer', onClick: handleBulkConfirm },
        { id: 'cancel', label: 'Annuler les commandes', variant: 'secondary', onClick: handleBulkCancel },
        { id: 'delete', label: 'Supprimer', variant: 'danger', onClick: handleDelete },
      ]}
      renderSelectionSummary={(rows) => <span>{rows.length} commande(s) sélectionnée(s)</span>}
      defaultVisibleColumnIds={DEFAULT_COLUMNS}
      defaultSortColumn="date_order"
      defaultSortDirection="desc"
      defaultPageSize={15}
      pageSizeOptions={[10, 15, 25, 50]}
      onRowClick={(order) => setActiveRowId(order.id)}
      onRowDoubleClick={(order) => navigate(`/vente/commandes/${order.id}`)}
      getRowClassName={(order) => (activeRowId === order.id ? 'is-selected' : '')}
      footerText={`${filteredOrders.length} commande(s)`}
    />
  );
}
