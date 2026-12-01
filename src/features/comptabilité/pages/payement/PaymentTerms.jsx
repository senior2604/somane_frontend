import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiPlus, FiRefreshCw } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import { FilterClear, FilterOption, FilterOptions, FilterPanel, FilterSection } from '../../../../components/shared/FilterPanel';
import { paymentTermsIndex } from '../../../../entities/accounting/lot2Indexes';
import useRouteBootstrap from '../../../../hooks/useRouteBootstrap';
import axiosInstance from '../../../../config/axiosInstance';
import { getActiveEntityId, normalizeApiList, normalizeText } from './paymentShared.jsx';

const API_TERMS = 'compta/payment-terms/';
const MEMORY_KEY = 'comptabilite:conditions-paiement:index';
const FILTER_OPTIONS = [
  { id: 'active', label: 'Actives' },
  { id: 'inactive', label: 'Inactives' },
  { id: 'invoice', label: 'Sur facture' },
];

export default function PaymentTerms() {
  const navigate = useNavigate();
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['paymentTerms']);
  const routeCompanyMatches = routeData && String(routeData.companyId || '') === String(getActiveEntityId() || '');
  const [terms, setTerms] = useState(() => (routeCompanyMatches ? routeData.paymentTerms : []));
  const [loading, setLoading] = useState(() => !routeCompanyMatches);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const entityId = getActiveEntityId();
    const attempts = [
      { company: entityId || undefined, page_size: 1000, ordering: 'sequence,name' },
      { company_id: entityId || undefined, page_size: 1000, ordering: 'sequence,name' },
      { entity_id: entityId || undefined, page_size: 1000, ordering: 'sequence,name' },
      { page_size: 1000, ordering: 'sequence,name' },
    ];
    for (const params of attempts) {
      try {
        const response = await axiosInstance.get(API_TERMS, { params });
        setTerms(normalizeApiList(response.data));
        setLoading(false);
        return;
      } catch (requestError) {
        setError(requestError?.message || 'Impossible de charger les conditions de paiement.');
      }
    }
    setTerms([]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (routeCompanyMatches) {
      if (consumeRouteData()) {
        setTerms(routeData.paymentTerms);
        setLoading(false);
      }
      return;
    }
    loadData();
  }, [consumeRouteData, loadData, routeCompanyMatches, routeData]);

  const addFilter = useCallback((id) => {
    setFilters((current) => (current.includes(id) ? current : [...current, id]));
    setPage(1);
  }, []);
  const removeFilter = useCallback((id) => {
    setFilters((current) => current.filter((item) => item !== id));
    setPage(1);
  }, []);
  const clearFilters = useCallback(() => {
    setFilters([]);
    setPage(1);
  }, []);

  const filteredTerms = useMemo(() => {
    const query = normalizeText(search);
    return terms.filter((term) => {
      const searchable = normalizeText([term.name, term.display_name, term.note, term.example_preview].filter(Boolean).join(' '));
      if (query && !searchable.includes(query)) return false;
      return filters.every((filter) => {
        if (filter === 'active') return term.active !== false;
        if (filter === 'inactive') return term.active === false;
        if (filter === 'invoice') return Boolean(term.display_on_invoice);
        return true;
      });
    });
  }, [filters, search, terms]);

  const columns = useMemo(() => [
    { id: 'name', label: 'Condition', value: (term) => term.name || term.display_name || '-' },
    { id: 'sequence', label: 'Séq.', value: (term) => term.sequence ?? '-' },
    { id: 'invoice', label: 'Sur facture', value: (term) => (term.display_on_invoice ? 'Oui' : 'Non') },
    { id: 'preview', label: 'Aperçu', value: (term) => term.example_preview || term.note || '-' },
    { id: 'status', label: 'Statut', value: (term) => (term.active === false ? 'Inactif' : 'Actif') },
  ], []);

  const filterChips = useMemo(() => filters.map((id) => ({
    id,
    label: FILTER_OPTIONS.find((option) => option.id === id)?.label || id,
  })), [filters]);

  const renderFilters = useCallback(() => (
    <FilterPanel>
      <FilterSection title="Statut">
        <FilterOptions>
          {FILTER_OPTIONS.map((option) => (
            <FilterOption
              key={option.id}
              active={filters.includes(option.id)}
              onClick={() => (filters.includes(option.id) ? removeFilter(option.id) : addFilter(option.id))}
            >
              {option.label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>
      {filters.length > 0 && <FilterClear onClick={clearFilters} />}
    </FilterPanel>
  ), [addFilter, clearFilters, filters, removeFilter]);

  const summary = useMemo(() => [
    { id: 'total', label: 'Conditions', value: terms.length },
    { id: 'active', label: 'Actives', value: terms.filter((term) => term.active !== false).length },
    { id: 'inactive', label: 'Inactives', value: terms.filter((term) => term.active === false).length },
  ], [terms]);

  return (
    <UnifiedIndexPage
      indexDefinition={paymentTermsIndex}
      title="Conditions de paiement"
      modelName="comptabilite.AccountPaymentTerm"
      pageHeader={{ summary }}
      memoryKey={MEMORY_KEY}
      memoryState={{ filters }}
      onRestoreMemoryState={(state) => { if (Array.isArray(state?.filters)) setFilters(state.filters); }}
      favoriteState={{ filters }}
      onApplyFavoriteState={(state) => { if (Array.isArray(state?.filters)) setFilters(state.filters); }}
      rows={filteredTerms}
      rowKey="id"
      columns={columns}
      loading={loading}
      error={error}
      onDismissError={() => setError('')}
      emptyText="Aucune condition de paiement"
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPage(1); }}
      searchPlaceholder="Rechercher une condition de paiement..."
      filterChips={filterChips}
      onRemoveFilterChip={(chip) => removeFilter(chip.id)}
      onClearFilters={clearFilters}
      renderFilters={renderFilters}
      primaryAction={{ label: 'Nouvelle condition', icon: <FiPlus size={14} />, onClick: () => navigate('/comptabilite/conditions-paiement/create') }}
      trailingActions={[
        { id: 'payments', label: 'Paiements', onClick: () => navigate('/comptabilite/paiements') },
        { id: 'payment-methods', label: 'Méthodes de paiement', onClick: () => navigate('/comptabilite/methodes-paiement') },
        { id: 'refresh', label: 'Actualiser', icon: <FiRefreshCw size={13} />, onClick: loadData },
      ]}
      onRowOpen={(term) => navigate(`/comptabilite/conditions-paiement/${term.id}`)}
      page={page}
      onPageChange={setPage}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      pageSizeOptions={[15, 25, 50, 100]}
      defaultSortColumn="sequence"
      defaultSortDirection="asc"
      footerText={`${filteredTerms.length} condition(s)`}
    />
  );
}
