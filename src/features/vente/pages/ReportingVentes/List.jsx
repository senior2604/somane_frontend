import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FiDownload, FiRefreshCw } from 'react-icons/fi';
import { apiClient } from '../../../../services/apiClient';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import StatusBadge from '../../../../components/StatusBadge';
import {
  FilterField,
  FilterGrid,
  FilterPanel,
} from '../../../../components/shared/FilterPanel';
import { formatCurrency, formatDate, parseDate } from '../../../../utils/format';

const MEMORY_KEY = 'vente:reporting:index';

const normalizeList = (payload) => {
  const value = payload?.data ?? payload;
  if (Array.isArray(value)) return value;
  return value?.results || [];
};

export default function ReportingVentesList() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await apiClient.get('/ventes/reporting-ventes/');
      setData(normalizeList(response));
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || 'Impossible de charger le reporting des ventes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredData = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    const start = startDate ? parseDate(startDate) : null;
    const end = endDate ? parseDate(endDate) : null;
    const endOfDay = end ? new Date(end.getTime() + 86399999) : null;

    return data.filter((item) => {
      if (query) {
        const content = [item.name, item.period, item.type, item.status]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase('fr');
        if (!content.includes(query)) return false;
      }

      if (!start && !endOfDay) return true;

      const date = parseDate(item.date || item.period);
      // Une valeur non datable ne doit pas disparaître à cause d'un filtre.
      if (!date) return true;
      if (start && date < start) return false;
      if (endOfDay && date > endOfDay) return false;
      return true;
    });
  }, [data, endDate, search, startDate]);

  const filterChips = useMemo(() => {
    const chips = [];
    if (startDate) chips.push({ id: 'startDate', label: `À partir du ${formatDate(startDate)}` });
    if (endDate) chips.push({ id: 'endDate', label: `Jusqu'au ${formatDate(endDate)}` });
    return chips;
  }, [endDate, startDate]);

  const removeFilterChip = useCallback((chip) => {
    if (chip.id === 'startDate') setStartDate('');
    if (chip.id === 'endDate') setEndDate('');
    setPage(1);
  }, []);

  const renderFilters = useCallback(() => (
    <FilterPanel>
      <FilterGrid>
        <FilterField label="Date de début">
          <input
            type="date"
            value={startDate}
            onChange={(event) => { setStartDate(event.target.value); setPage(1); }}
            className="h-9 w-full rounded border border-gray-300 bg-white px-2 outline-none focus:border-purple-500"
          />
        </FilterField>
        <FilterField label="Date de fin">
          <input
            type="date"
            value={endDate}
            onChange={(event) => { setEndDate(event.target.value); setPage(1); }}
            className="h-9 w-full rounded border border-gray-300 bg-white px-2 outline-none focus:border-purple-500"
          />
        </FilterField>
      </FilterGrid>
    </FilterPanel>
  ), [endDate, startDate]);

  const handleExport = useCallback(() => {
    const csvContent = [
      ['Période', 'Type', 'Montant', 'Statut'],
      ...filteredData.map((item) => [
        item.period || '',
        item.type || '',
        item.amount || '',
        item.status || '',
      ]),
    ].map((row) => row.join(',')).join('\n');

    const link = document.createElement('a');
    link.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csvContent)}`;
    link.download = `reporting-ventes-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  }, [filteredData]);

  const columns = useMemo(() => [
    { id: 'period', label: 'Période', minWidth: 150, value: (row) => row.period || '' },
    { id: 'type', label: 'Type', minWidth: 150, value: (row) => row.type || '' },
    {
      id: 'amount',
      label: 'Montant',
      width: 150,
      numeric: true,
      value: (row) => row.amount || 0,
      render: (value) => <span className="font-medium">{formatCurrency(value)}</span>,
    },
    {
      id: 'status',
      label: 'Statut',
      width: 120,
      value: (row) => row.status || '',
      render: (value) => value ? <StatusBadge status={value} /> : '—',
    },
  ], []);

  return (
    <UnifiedIndexPage
      title="Reporting Ventes"
      modelName="ventes.SaleReporting"
      description="Analyse et statistiques des ventes"
      memoryKey={MEMORY_KEY}
      rows={filteredData}
      rowKey={(row, index) => row.id ?? `${row.period || 'ligne'}-${index}`}
      columns={columns}
      loading={loading}
      error={error}
      onDismissError={() => setError('')}
      emptyText="Aucune donnée disponible"
      searchValue={search}
      onSearchChange={(value) => { setSearch(value); setPage(1); }}
      searchPlaceholder="Rechercher une période, un type, un statut..."
      filterChips={filterChips}
      onRemoveFilterChip={removeFilterChip}
      renderFilters={renderFilters}
      trailingActions={[
        { id: 'refresh', label: 'Actualiser', icon: <FiRefreshCw size={13} />, onClick: fetchData },
        { id: 'export', label: 'Exporter', icon: <FiDownload size={13} />, onClick: handleExport },
      ]}
      selectable={false}
      page={page}
      onPageChange={setPage}
      pageSize={pageSize}
      onPageSizeChange={(value) => { setPageSize(value); setPage(1); }}
      pageSizeOptions={[25, 50, 100, 200]}
      footerText={`${filteredData.length} ligne(s)`}
    />
  );
}
