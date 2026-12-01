import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiEye, FiTrash2 } from 'react-icons/fi';
import { TbBuildingSkyscraper } from 'react-icons/tb';
import { apiClient } from '../../services/apiClient';
import { useUi } from '../../context/UiContext';
import { can } from '../../services/securityAccess';
import { getConfiguredModelView } from '../../services/metadataViews';
import MetadataFieldDisplay from '../../components/MetadataFieldDisplay';
import UnifiedIndexPage from '../../components/UnifiedIndexPage';
import { getEntityName, getVilleName, parseResponse } from './EntityShared';
import useRouteBootstrap from '../../hooks/useRouteBootstrap';
import {
  FilterClear,
  FilterField,
  FilterGrid,
  FilterPanel,
  FilterSelect,
} from '../../components/shared/FilterPanel';

const FALLBACK_LIST_FIELDS = [
  { name: 'raison_sociale', label: 'Raison sociale', type: 'char' },
  { name: 'activite', label: 'Activité', type: 'char' },
  { name: 'telephone', label: 'Téléphone', type: 'char' },
  { name: 'email', label: 'E-mail', type: 'char' },
  { name: 'statut', label: 'Active', type: 'boolean' },
];

function getEntityFieldValue(entity, fieldName) {
  if (fieldName === 'raison_sociale') return getEntityName(entity);
  if (fieldName === 'ville') return entity.ville_details || getVilleName(entity);
  if (fieldName === 'pays') return entity.pays_details || entity.pays;
  if (fieldName === 'subdivision' || fieldName === 'region') return entity.subdivision_details || entity.region_details || entity.subdivision || entity.region;
  if (fieldName === 'parent_id') return entity.parent_details || entity.parent_id;
  return entity[fieldName];
}

export default function EntitiesList() {
  const navigate = useNavigate();
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['entities', 'countries']);
  const { security, configuration } = useUi();
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'core.Entite', 'list'),
    [configuration],
  );
  const listFields = configuredList?.fields?.length ? configuredList.fields : FALLBACK_LIST_FIELDS;
  const canCreate = can(security, 'core.Entite', 'create');
  const canWrite = can(security, 'core.Entite', 'write');
  const canDelete = can(security, 'core.Entite', 'delete');
  const hasRouteData = Boolean(routeData);
  const [entities, setEntities] = useState(() => hasRouteData ? routeData.entities : []);
  const [pays, setPays] = useState(() => hasRouteData ? routeData.countries || [] : []);
  const [loading, setLoading] = useState(() => !hasRouteData);
  const [error, setError] = useState(() => routeData?.entitiesError || null);
  const [search, setSearch] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const fetchEntities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [entitiesRes, paysRes] = await Promise.all([
        apiClient.get('/entites/'),
        apiClient.get('/pays/'),
      ]);
      setEntities(parseResponse(entitiesRes));
      setPays(parseResponse(paysRes));
    } catch (err) {
      setError(err?.response?.data?.detail || err?.message || 'Impossible de charger les entites');
      setEntities([]);
      setPays([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (consumeRouteData()) {
      setEntities(routeData.entities);
      setPays(routeData.countries || []);
      setError(routeData.entitiesError || null);
      setLoading(false);
      return undefined;
    }

    fetchEntities();
  }, [consumeRouteData, fetchEntities, routeData]);

  const filteredEntities = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return entities.filter((entity) => {
      const text = [
        getEntityName(entity),
        entity.sigle,
        entity.forme_juridique,
        entity.activite,
        entity.email,
        entity.telephone,
        entity.numero_fiscal,
        entity.registre_commerce,
        getVilleName(entity),
        entity.pays_details?.nom,
        entity.pays_details?.name,
      ].filter(Boolean).join(' ').toLowerCase();

      const matchSearch = !needle || text.includes(needle);
      const matchCountry = !filterCountry || String(entity.pays_details?.id ?? entity.pays ?? '') === String(filterCountry);
      const matchStatus = !filterStatus || String(Boolean(entity.statut)) === filterStatus;

      return matchSearch && matchCountry && matchStatus;
    });
  }, [entities, search, filterCountry, filterStatus]);

  const pageSummary = useMemo(() => ([
    { id: 'active-entities', label: 'Entités actives', value: filteredEntities.filter((entity) => Boolean(entity.statut)).length },
    { id: 'inactive-entities', label: 'Entités inactives', value: filteredEntities.filter((entity) => !entity.statut).length },
    {
      id: 'countries',
      label: 'Pays représentés',
      value: new Set(filteredEntities.map((entity) => String(entity.pays_id || entity.pays || entity.country_id || '')).filter(Boolean)).size,
    },
  ]), [filteredEntities]);

  const filterChips = useMemo(() => {
    const chips = [];
    if (filterCountry) {
      const country = pays.find((item) => String(item.id) === String(filterCountry));
      chips.push({ id: 'country', label: `Pays : ${country?.nom || country?.name || filterCountry}` });
    }
    if (filterStatus) chips.push({ id: 'status', label: `Statut : ${filterStatus === 'true' ? 'Active' : 'Inactive'}` });
    return chips;
  }, [filterCountry, filterStatus, pays]);

  const removeFilterChip = useCallback((chip) => {
    if (chip.id === 'country') setFilterCountry('');
    if (chip.id === 'status') setFilterStatus('');
  }, []);

  const deleteEntity = useCallback(async (entity) => {
    if (!canDelete || !window.confirm(`Supprimer "${getEntityName(entity)}" ?`)) return;
    try {
      await apiClient.delete(`/entites/${entity.id}/`);
      await fetchEntities();
    } catch (err) {
      setError(err?.response?.data?.detail || err?.message || 'Suppression impossible');
    }
  }, [canDelete, fetchEntities]);

  const columns = useMemo(() => [
    ...listFields.map((field) => ({
      id: field.name,
      label: field.label,
      className: field.name === 'raison_sociale' ? 'somane-list-table__cell--entity-logo' : undefined,
      value: (entity) => getEntityFieldValue(entity, field.name),
      render: (value, entity) => field.name === 'raison_sociale' ? (
        <div className="flex min-w-0 items-center gap-2">
          {entity.logo ? <img src={entity.logo} alt={`Logo ${getEntityName(entity)}`} className="h-7 w-7 shrink-0 rounded-full border border-gray-300 object-cover" /> : <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-violet-200 bg-violet-50"><TbBuildingSkyscraper size={15} className="text-violet-700" /></span>}
          <span className="min-w-0"><span className="block max-w-[220px] truncate font-medium text-gray-900"><MetadataFieldDisplay value={value} field={field} record={entity} /></span><span className="block text-[10px] text-gray-500">ID : {entity.id}{entity.sigle ? ` · ${entity.sigle}` : ''}</span></span>
        </div>
      ) : <MetadataFieldDisplay value={value} field={field} record={entity} />,
    })),
    {
      id: 'actions', label: 'Actions', sortable: false,
      render: (_, entity) => <div className="flex items-center justify-center gap-1">
        <button type="button" onClick={(event) => { event.stopPropagation(); navigate(`/entities/${entity.id}`); }} className="rounded p-1 text-blue-600 hover:bg-blue-50" title="Afficher" aria-label="Afficher"><FiEye size={14} /></button>
        {canWrite && <button type="button" onClick={(event) => { event.stopPropagation(); navigate(`/entities/${entity.id}?edit=1`); }} className="rounded p-1 text-violet-700 hover:bg-violet-50" title="Modifier" aria-label="Modifier"><FiEdit2 size={14} /></button>}
        {canDelete && <button type="button" onClick={(event) => { event.stopPropagation(); void deleteEntity(entity); }} className="rounded p-1 text-red-600 hover:bg-red-50" title="Supprimer" aria-label="Supprimer"><FiTrash2 size={14} /></button>}
      </div>,
    },
  ], [listFields, canWrite, canDelete, deleteEntity, navigate]);

  return (
    <UnifiedIndexPage
      title="Entités"
      modelName="core.Entite"
      pageHeader={{ summary: pageSummary }}
      rows={filteredEntities}
      columns={columns}
      rowKey="id"
      loading={loading}
      error={error || ''}
      onDismissError={() => setError(null)}
      emptyText="Aucune entité trouvée"
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Rechercher une entité…"
      filterChips={filterChips}
      onRemoveFilterChip={removeFilterChip}
      renderFilters={({ close }) => <FilterPanel>
        <FilterGrid>
          <FilterField label="Pays">
            <FilterSelect value={filterCountry} onChange={(event) => setFilterCountry(event.target.value)}>
              <option value="">Tous les pays</option>
              {pays.map((country) => <option key={country.id} value={country.id}>{country.emoji ? `${country.emoji} ` : ''}{country.nom || country.name}</option>)}
            </FilterSelect>
          </FilterField>
          <FilterField label="Statut">
            <FilterSelect value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>
              <option value="">Tous les statuts</option>
              <option value="true">Actives</option>
              <option value="false">Inactives</option>
            </FilterSelect>
          </FilterField>
        </FilterGrid>
        {filterChips.length > 0 && <FilterClear onClick={() => { setFilterCountry(''); setFilterStatus(''); close(); }} />}
      </FilterPanel>}
      primaryAction={canCreate ? { label: 'Nouvelle entité', onClick: () => navigate('/entities/create') } : null}
      trailingActions={[{ id: 'refresh', label: 'Actualiser', variant: 'default', onClick: fetchEntities }]}
      onRowOpen={(entity) => navigate(`/entities/${entity.id}`)}
      pageSizeOptions={[15, 25, 50, 100]}
      defaultVisibleColumnIds={columns.map((column) => column.id)}
      showHistoryNavigation={false}
    />  );
}
