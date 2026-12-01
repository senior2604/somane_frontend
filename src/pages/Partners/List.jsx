// C:\python\django\somane_frontend\src\pages\Partners\List.jsx

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiEdit2,
  FiEye,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
} from 'react-icons/fi';

import { useEntity } from '../../context/EntityContext';
import { useUi } from '../../context/UiContext';
import { useLanguage } from '../../context/LanguageContext';
import { can } from '../../services/securityAccess';
import { getConfiguredModelView } from '../../services/metadataViews';
import MetadataFieldDisplay from '../../components/MetadataFieldDisplay';
import EntityListPage from '../../components/entities/EntityListPage';
import { partnersEntity } from '../../entities/partners/partners.entity';
import { partnersAdapter } from '../../entities/partners/partners.adapter';
import {
  FilterClear,
  FilterField,
  FilterGrid,
  FilterPanel,
  FilterSelect,
} from '../../components/shared/FilterPanel';
import {
  PARTNER_TYPES,
  getPartnerName,
} from './PartnerShared';
import useRouteBootstrap from '../../hooks/useRouteBootstrap';

export default function PartnersList() {
  const navigate = useNavigate();
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['partners']);
  const { activeEntity } = useEntity();
  const { security, configuration } = useUi();
  const { t } = useLanguage();

  const configuredList = useMemo(
    () =>
      getConfiguredModelView(configuration, 'core.Partenaire', 'list', {
        preferredViewKey: 'somane_ui.partners_list',
      }),
    [configuration],
  );

  const listFields = useMemo(() => {
    const fields = configuredList?.fields?.length
      ? configuredList.fields.filter((field) => !field.invisible)
      : [
          { name: 'nom', label: t('Partenaire'), type: 'char' },
          { name: 'type_partenaire', label: t('Type'), type: 'char' },
          { name: 'is_company', label: t('Société'), type: 'boolean' },
          { name: 'telephone', label: t('Téléphone'), type: 'char' },
          { name: 'email', label: t('E-mail'), type: 'char' },
          { name: 'statut', label: t('Actif'), type: 'boolean' },
        ];

    if (fields.some((field) => field.name === 'nom')) {
      return fields;
    }

    return [
      { name: 'nom', label: t('Partenaire'), type: 'char' },
      ...fields,
    ];
  }, [configuredList, t]);

  const getPartnerFieldValue = useCallback((partner, fieldName) => {
    if (fieldName === 'nom') {
      return getPartnerName(partner);
    }

    if (fieldName === 'pays') {
      return partner.pays_details || partner.pays;
    }

    if (fieldName === 'ville') {
      return (
        partner.ville_details ||
        partner.ville_legacy ||
        partner.ville
      );
    }

    return partner[fieldName];
  }, []);

  const canCreate = can(security, 'core.Partenaire', 'create');
  const canWrite = can(security, 'core.Partenaire', 'write');
  const canDelete = can(security, 'core.Partenaire', 'delete');

  const hasRouteData = Boolean(
    routeData && String(routeData.companyId || '') === String(activeEntity?.id || ''),
  );
  const [partners, setPartners] = useState(() => hasRouteData ? routeData.partners : []);
  const [loading, setLoading] = useState(() => !hasRouteData);
  const [error, setError] = useState(() => routeData?.partnersError || null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const fetchPartners = useCallback(async () => {
    if (!activeEntity?.id) {
      setPartners([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setPartners(await partnersAdapter.list({ entityId: activeEntity.id }));
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          t('Impossible de charger les partenaires'),
      );
    } finally {
      setLoading(false);
    }
  }, [activeEntity, t]);

  useEffect(() => {
    if (hasRouteData && consumeRouteData()) {
      setPartners(routeData.partners);
      setError(routeData.partnersError || null);
      setLoading(false);
      return undefined;
    }

    fetchPartners();
  }, [consumeRouteData, fetchPartners, hasRouteData, routeData]);

  const filteredPartners = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return partners.filter((partner) => {
      const text = [
        partner.nom,
        partner.raison_sociale,
        partner.name,
        partner.email,
        partner.telephone,
        partner.numero_fiscal,
        partner.registre_commerce,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchSearch = !needle || text.includes(needle);
      const matchType =
        !filterType || partner.type_partenaire === filterType;
      const matchStatus =
        !filterStatus ||
        String(Boolean(partner.statut)) === filterStatus;

      return matchSearch && matchType && matchStatus;
    });
  }, [partners, search, filterType, filterStatus]);

  const pageSummary = useMemo(() => ([
    { id: 'active-partners', label: t('Partenaires actifs'), value: filteredPartners.filter((partner) => Boolean(partner.statut)).length },
    { id: 'inactive-partners', label: t('Partenaires inactifs'), value: filteredPartners.filter((partner) => !partner.statut).length },
    {
      id: 'partner-types',
      label: t('Types représentés'),
      value: new Set(filteredPartners.map((partner) => String(partner.type_partenaire || '')).filter(Boolean)).size,
    },
  ]), [filteredPartners, t]);

  const filterChips = useMemo(() => {
    const chips = [];
    if (filterType) {
      const type = PARTNER_TYPES.find((item) => item.value === filterType);
      chips.push({ id: 'type', label: `${t('Type')} : ${t(type?.label || filterType)}` });
    }
    if (filterStatus) chips.push({ id: 'status', label: `${t('Statut')} : ${filterStatus === 'true' ? t('Actif') : t('Inactif')}` });
    return chips;
  }, [filterStatus, filterType, t]);

  const removeFilterChip = useCallback((chip) => {
    if (chip.id === 'type') setFilterType('');
    if (chip.id === 'status') setFilterStatus('');
  }, []);

  const deletePartner = useCallback(
    async (partner) => {
      if (!window.confirm(`${t('Supprimer')} "${getPartnerName(partner)}" ?`)) {
        return;
      }

      try {
        await partnersAdapter.remove(partner.id);
        await fetchPartners();
      } catch (err) {
        setError(
          err?.response?.data?.detail ||
            err?.message ||
            t('Suppression impossible'),
        );
      }
    },
    [fetchPartners, t],
  );

  const columns = useMemo(() => {
    const configuredColumns = listFields.map((field) => ({
      id: field.name,
      label:
        field.name === 'nom'
          ? t('Partenaire')
          : t(field.label || field.name),

      value: (partner) =>
        getPartnerFieldValue(partner, field.name),

      render: (value, partner) => {
        if (field.name === 'nom') {
          return (
            <div className="min-w-0">
              <div className="truncate font-medium text-gray-900">
                <MetadataFieldDisplay
                  value={value}
                  field={field}
                  record={partner}
                />
              </div>
              <div className="text-[10px] text-gray-500">
                ID : {partner.id}
              </div>
            </div>
          );
        }

        if (
          field.name === 'statut' ||
          field.name === 'is_company'
        ) {
          return (
            <span
              className={`inline-flex rounded px-2 py-0.5 ${
                Boolean(value)
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              <MetadataFieldDisplay
                value={Boolean(value)}
                field={field}
                record={partner}
              />
            </span>
          );
        }

        return (
          <MetadataFieldDisplay
            value={value}
            field={field}
            record={partner}
          />
        );
      },
    }));

    // Ajouter la colonne du compte utilisateur sans remplacer
    // les colonnes définies par les métadonnées.
    if (!configuredColumns.some((column) => column.id === 'compte_utilisateur')) {
      configuredColumns.push({
        id: 'compte_utilisateur',
        label: t('Compte utilisateur'),
        value: (partner) => partner.utilisateur_details,
        render: (_, partner) =>
          partner.utilisateur_details ? (
            <span className="inline-flex rounded border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-700">
              {t('Compte créé')}
            </span>
          ) : (
            <span className="inline-flex rounded border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-600">
              {t('Aucun compte')}
            </span>
          ),
      });
    }

    configuredColumns.push({
      id: 'actions',
      label: t('Actions'),
      sortable: false,
      render: (_, partner) => (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              navigate(`/partners/${partner.id}`);
            }}
            className="rounded p-1 text-blue-600 hover:bg-blue-50"
            title={t('Afficher')}
            aria-label={t('Afficher')}
          >
            <FiEye size={14} />
          </button>

          {canWrite && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                navigate(`/partners/${partner.id}?edit=1`);
              }}
              className="rounded p-1 text-violet-700 hover:bg-violet-50"
              title={t('Modifier')}
              aria-label={t('Modifier')}
            >
              <FiEdit2 size={14} />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                void deletePartner(partner);
              }}
              className="rounded p-1 text-red-600 hover:bg-red-50"
              title={t('Supprimer')}
              aria-label={t('Supprimer')}
            >
              <FiTrash2 size={14} />
            </button>
          )}
        </div>
      ),
    });

    return configuredColumns;
  }, [
    listFields,
    getPartnerFieldValue,
    canWrite,
    canDelete,
    deletePartner,
    navigate,
    t,
  ]);

  return (
    <EntityListPage
      entity={partnersEntity}
      t={t}
      onOpen={(partner) => navigate(`/partners/${partner.id}`)}
      title={t('Partenaires')}
      pageHeader={{ summary: pageSummary }}
      rows={filteredPartners}
      columns={columns}
      rowKey="id"
      loading={loading}
      error={error || ''}
      onDismissError={() => setError(null)}
      emptyText={t('Aucun partenaire trouvé')}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('Rechercher un partenaire…')}
      filterChips={filterChips}
      onRemoveFilterChip={removeFilterChip}
      renderFilters={({ close }) => (
        <FilterPanel>
          <FilterGrid>
            <FilterField label={t('Type')}>
              <FilterSelect value={filterType} onChange={(event) => setFilterType(event.target.value)}>
                <option value="">{t('Tous les types')}</option>
                {PARTNER_TYPES.map((type) => <option key={type.value} value={type.value}>{t(type.label)}</option>)}
              </FilterSelect>
            </FilterField>
            <FilterField label={t('Statut')}>
              <FilterSelect value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>
                <option value="">{t('Tous les statuts')}</option>
                <option value="true">{t('Actifs')}</option>
                <option value="false">{t('Inactifs')}</option>
              </FilterSelect>
            </FilterField>
          </FilterGrid>
          {filterChips.length > 0 && <FilterClear onClick={() => { setFilterType(''); setFilterStatus(''); close(); }}>{t('Effacer les filtres')}</FilterClear>}
        </FilterPanel>
      )}
      primaryAction={
        canCreate
          ? {
              label: t('Nouveau partenaire'),
              onClick: () => navigate('/partners/create'),
              icon: <FiPlus size={14} />,
            }
          : null
      }
      trailingActions={[{ id: 'refresh', label: t('Actualiser'), icon: <FiRefreshCw size={14} />, onClick: fetchPartners }]}
      onRowOpen={(partner) => navigate(`/partners/${partner.id}`)}
      pageSizeOptions={[15, 25, 50, 100]}
      defaultVisibleColumnIds={columns.map((column) => column.id)}
      showHistoryNavigation={false}
    />
  );
}
