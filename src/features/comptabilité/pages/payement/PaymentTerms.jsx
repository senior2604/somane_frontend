import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FiPlus, FiRefreshCw } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import { FilterClear, FilterOption, FilterOptions, FilterPanel, FilterSection } from '../../../../components/shared/FilterPanel';
import { paymentTermsIndex } from '../../../../entities/accounting/lot2Indexes';
import { getActiveEntityId, normalizeText } from './paymentShared.jsx';
import { resolveResourceDataPlan } from '../../../../services/resolveDataPlan';

const API_TERMS = 'compta/payment-terms/';
const MEMORY_KEY = 'comptabilite:conditions-paiement:index';
const FILTER_OPTIONS = [
  { id: 'active', label: 'Actives' },
  { id: 'inactive', label: 'Inactives' },
  { id: 'invoice', label: 'Sur facture' },
];

export default function PaymentTerms() {
  const navigate = useNavigate();
  const entityId = getActiveEntityId();
  const dataParams = useMemo(() => ({
    company: entityId || undefined,
    company_id: entityId || undefined,
    page_size: 1000,
    ordering: 'sequence,name',
  }), [entityId]);
  const termsQuery = useQuery(resolveResourceDataPlan('accounting.payment-terms', { entityId, params: dataParams }));
  const terms = termsQuery.data?.rows || [];
  const loading = termsQuery.isLoading || (termsQuery.isFetching && !terms.length);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadData = useCallback(async () => {
    setError('');
    const result = await termsQuery.refetch();
    if (result.error) setError(result.error.message || 'Impossible de charger les conditions de paiement.');
  }, [termsQuery]);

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
      error={error || termsQuery.error?.message || ''}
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
