// features/achats/pages/BonsCommandePage.jsx
import React, { useMemo, useState, useEffect } from 'react';
import { apiClient } from '../../../services/apiClient';
import { useUi } from '../../../context/UiContext';
import UnifiedIndexPage from '../../../components/UnifiedIndexPage';
import MetadataFieldInput from '../../../components/MetadataFieldInput';
import StatusBadge from '../../../components/StatusBadge';
import RowActions from '../../../components/shared/RowActions';
import { formatCurrency, formatDate, displayValue } from '../../../utils/format';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../services/metadataViews';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiEye,
  FiRefreshCw,
  FiUser,
  FiCalendar,
  FiXCircle
} from "react-icons/fi";
import SomaneSelect from '../../../components/SomaneSelect';

export default function BonsCommandePage() {
  const { configuration } = useUi();
  const [bonsCommande, setBonsCommande] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [devises, setDevises] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [utilisateurs, setUtilisateurs] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  // États pour formulaire/modal
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, 'achats.PurchaseOrder', 'list', {
      preferredViewKey: 'somane_ui.achats_purchase_order_tree',
    }),
    [configuration],
  );
  const configuredForm = useMemo(
    () => getConfiguredModelView(configuration, 'achats.PurchaseOrder', 'form', {
      preferredViewKey: 'somane_ui.achats_purchase_order_form',
    }),
    [configuration],
  );

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Charger les données principales
      const [bonsResponse, fournisseursResponse, devisesResponse, societesResponse, utilisateursResponse] = await Promise.all([
        apiClient.get('/achats/bons-commande/').catch(() => ({ data: [] })),
        apiClient.get('/fournisseurs/').catch(() => ({ data: [] })),
        apiClient.get('/devises/').catch(() => ({ data: [] })),
        apiClient.get('/societes/').catch(() => ({ data: [] })),
        apiClient.get('/utilisateurs/').catch(() => ({ data: [] }))
      ]);

      const list = (payload) => (Array.isArray(payload) ? payload : payload?.results || payload?.data || []);

      setBonsCommande(list(bonsResponse.data));
      setFournisseurs(list(fournisseursResponse.data));
      setDevises(list(devisesResponse.data));
      setSocietes(list(societesResponse.data));
      setUtilisateurs(list(utilisateursResponse.data));

    } catch (requestError) {
      console.error('Erreur lors du chargement:', requestError);
      setError('Impossible de charger les bons de commande.');
    } finally {
      setLoading(false);
    }
  };

  // Fonctions utilitaires
  const getReferenceName = (list, id) => {
    const item = list.find(item => item.id === id);
    return item ? item.name : 'N/A';
  };

  const baseColumns = [
    { id: 'name', label: 'N° Commande', minWidth: 130, value: (row) => row.name, render: (_, row) => <span className="font-medium text-gray-900">{row.name || 'N/A'}</span> },
    { id: 'partner', label: 'Fournisseur', minWidth: 160, value: (row) => row.partner?.name || row.partner?.nom || getReferenceName(fournisseurs, row.partner_id), render: (_, row) => <div className="flex items-center"><FiUser className="mr-2 text-gray-400" size={16} /><span>{row.partner?.name || row.partner?.nom || getReferenceName(fournisseurs, row.partner_id)}</span></div> },
    { id: 'date_order', label: 'Date Commande', width: 130, value: (row) => row.date_order, render: (_, row) => <div className="flex items-center"><FiCalendar className="mr-2 text-gray-400" size={16} /><span>{formatDate(row.date_order, 'N/A')}</span></div> },
    { id: 'currency', label: 'Devise', width: 95, value: (row) => row.currency?.name || row.currency?.code || getReferenceName(devises, row.currency_id), render: (_, row) => row.currency?.name || row.currency?.code || getReferenceName(devises, row.currency_id) },
    { id: 'company', label: 'Société', minWidth: 150, value: (row) => row.company?.name || row.company?.raison_sociale || getReferenceName(societes, row.company_id), render: (_, row) => row.company?.name || row.company?.raison_sociale || getReferenceName(societes, row.company_id) },
    { id: 'state', label: 'Statut', width: 110, value: (row) => row.state, render: (_, row) => <StatusBadge status={row.state} /> },
    { id: 'amount_untaxed', label: 'Montant HT', width: 120, numeric: true, value: (row) => row.amount_untaxed, render: (_, row) => formatCurrency(row.amount_untaxed) },
    { id: 'amount_tax', label: 'Taxes', width: 110, numeric: true, value: (row) => row.amount_tax, render: (_, row) => formatCurrency(row.amount_tax) },
    { id: 'amount_total', label: 'Montant TTC', width: 120, numeric: true, value: (row) => row.amount_total, render: (_, row) => <span className="font-semibold">{formatCurrency(row.amount_total)}</span> },
    { id: 'user', label: 'Responsable', minWidth: 130, value: (row) => row.user?.username || row.user?.name || getReferenceName(utilisateurs, row.user_id), render: (_, row) => row.user?.username || row.user?.name || getReferenceName(utilisateurs, row.user_id) },
    { id: 'notes', label: 'Notes', minWidth: 140, value: (row) => row.notes, render: (_, row) => displayValue(row.notes) },
    {
      id: 'actions',
      label: 'Actions',
      width: 108,
      sortable: false,
      value: () => '',
      render: (_, row) => (
        <RowActions
          actions={[
            { id: 'view', label: 'Voir détails', icon: <FiEye />, tone: 'info', onClick: () => { setSelectedItem(row); setShowDetailModal(true); } },
            { id: 'edit', label: 'Modifier', icon: <FiEdit2 />, onClick: () => { setEditingItem(row); setShowForm(true); } },
            { id: 'delete', label: 'Supprimer', icon: <FiTrash2 />, tone: 'danger', onClick: () => handleDelete(row.id) },
          ]}
        />
      ),
    },
  ];
  const columns = applyConfiguredListColumns(baseColumns, configuredList?.fields);

  // Filtrage et pagination
  const filteredData = bonsCommande.filter(bon => {
    const searchString = searchTerm.toLowerCase();
    return (
      (bon.name && bon.name.toLowerCase().includes(searchString)) ||
      ((bon.partner?.name || getReferenceName(fournisseurs, bon.partner_id))?.toLowerCase().includes(searchString)) ||
      (bon.state && bon.state.toLowerCase().includes(searchString))
    );
  });

  // Gestion des formulaires
  const handleSubmit = async (formData) => {
    try {
      const endpoint = '/achats/bons-commande/';
      if (editingItem) {
        await apiClient.put(`${endpoint}${editingItem.id}/`, formData);
      } else {
        await apiClient.post(endpoint, formData);
      }
      fetchData();
      setShowForm(false);
      setEditingItem(null);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce bon de commande ?')) {
      try {
        await apiClient.delete(`/achats/bons-commande/${id}/`);
        fetchData();
      } catch (error) {
        console.error('Erreur lors de la suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  return (
    <div className="space-y-6">
      <UnifiedIndexPage
        title="Bons de Commande"
        modelName="achats.PurchaseOrder"
        description="Gestion des bons de commande fournisseurs"
        memoryKey="achats:bons-commande:index"
        rows={filteredData}
        rowKey="id"
        columns={columns}
        loading={loading}
        error={error}
        onDismissError={() => setError('')}
        emptyText="Aucun bon de commande"
        searchValue={searchTerm}
        onSearchChange={(value) => { setSearchTerm(value); setCurrentPage(1); }}
        searchPlaceholder="Rechercher par numéro, fournisseur, statut..."
        primaryAction={{
          label: 'Nouveau Bon',
          icon: <FiPlus size={14} />,
          onClick: () => { setEditingItem(null); setShowForm(true); },
        }}
        trailingActions={[
          { id: 'refresh', label: 'Actualiser', icon: <FiRefreshCw size={13} />, onClick: fetchData },
        ]}
        onRowOpen={(row) => { setSelectedItem(row); setShowDetailModal(true); }}
        selectable={false}
        page={currentPage}
        onPageChange={setCurrentPage}
        pageSize={itemsPerPage}
        onPageSizeChange={(value) => { setItemsPerPage(value); setCurrentPage(1); }}
        pageSizeOptions={[5, 10, 25, 50]}
        defaultSortColumn="date_order"
        defaultSortDirection="desc"
        footerText={`${filteredData.length} bon(s) de commande`}
      />

      {/* Modal de formulaire */}
      {showForm && (
        <BonCommandeFormModal
          item={editingItem}
          configuredForm={configuredForm}
          fournisseurs={fournisseurs}
          devises={devises}
          societes={societes}
          utilisateurs={utilisateurs}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            setEditingItem(null);
          }}
        />
      )}

      {/* Modal de détails */}
      {showDetailModal && selectedItem && (
        <BonCommandeDetailModal
          item={selectedItem}
          fournisseurs={fournisseurs}
          devises={devises}
          societes={societes}
          utilisateurs={utilisateurs}
          onClose={() => setShowDetailModal(false)}
        />
      )}
    </div>
  );
}

// Modal de formulaire pour Bon de Commande
function BonCommandeFormModal({ item, configuredForm, fournisseurs, devises, societes, utilisateurs, onSubmit, onClose }) {
  const [formData, setFormData] = useState(() => ({
    name: item?.name || '',
    partner_id: item?.partner?.id || item?.partner_id || '',
    date_order: item?.date_order || '',
    currency_id: item?.currency?.id || item?.currency_id || '',
    company_id: item?.company?.id || item?.company_id || '',
    state: item?.state || 'draft',
    amount_total: item?.amount_total || 0,
    amount_untaxed: item?.amount_untaxed || 0,
    amount_tax: item?.amount_tax || 0,
    user_id: item?.user?.id || item?.user || item?.user_id || '',
    notes: item?.notes || '',
  }));

  const setValue = (name, value) => setFormData((current) => ({ ...current, [name]: value }));

  const renderConfiguredField = (field) => {
    const keyByModelField = { partner: 'partner_id', currency: 'currency_id', company: 'company_id', user: 'user_id' };
    const valueKey = keyByModelField[field.name] || field.name;
    const value = formData[valueKey] ?? '';
    const controlClass = 'w-full rounded border border-gray-300 px-3 py-2 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500';
    let control;

    if (field.name === 'partner' || field.name === 'currency' || field.name === 'company' || field.name === 'user') {
      const options = field.name === 'partner' ? fournisseurs
        : field.name === 'currency' ? devises
          : field.name === 'company' ? societes : utilisateurs;
      control = <select value={value} required={field.required} disabled={field.readonly} onChange={(event) => setValue(valueKey, event.target.value)} className={controlClass}>
        <option value="">Sélectionner…</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.name || option.nom || option.raison_sociale || option.username}</option>)}
      </select>;
    } else if (field.name === 'state') {
      control = <select value={value} required={field.required} disabled={field.readonly} onChange={(event) => setValue(valueKey, event.target.value)} className={controlClass}>
        <option value="draft">Demande de prix</option>
        <option value="sent">Envoyé</option>
        <option value="confirmed">Confirmé</option>
        <option value="done">Terminé</option>
        <option value="cancel">Annulé</option>
      </select>;
    } else if (field.name === 'date_order') {
      control = <input type="date" value={String(value).slice(0, 10)} readOnly disabled className={`${controlClass} bg-gray-50`} />;
    } else {
      const isComputedAmount = ['amount_total', 'amount_untaxed', 'amount_tax'].includes(field.name);
      control = <MetadataFieldInput
        field={field}
        value={value}
        onChange={(event) => setValue(valueKey, event.target.value)}
        disabled={field.readonly || isComputedAmount}
        className={`${controlClass} ${field.readonly || isComputedAmount ? 'bg-gray-50' : ''}`}
      />;
    }

    if (!control) return null;
    return <label key={field.name} className="block min-w-0 text-sm text-gray-700">
      <span className="mb-1 block font-medium">{field.label}{field.required ? ' *' : ''}</span>
      {control}
      {field.help && <span className="mt-1 block text-xs text-gray-500">{field.help}</span>}
    </label>;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: formData.name,
      state: formData.state,
      notes: formData.notes,
      user: formData.user_id,
      ...(item ? {
        partner_id: formData.partner_id,
        currency_id: formData.currency_id,
        company_id: formData.company_id,
      } : {
        partner: formData.partner_id,
        currency: formData.currency_id,
        company: formData.company_id,
      }),
    };
    onSubmit(payload);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 somane-overlay-backdrop">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto somane-modal-surface">
        <div className="flex justify-between items-center bg-violet-600 text-white p-4 rounded-t-lg">
          <h3 className="text-lg font-semibold">
            {item ? 'Modifier' : 'Nouveau'} Bon de Commande
          </h3>
          <button onClick={onClose} className="text-white hover:text-gray-200">
            <FiXCircle size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {configuredForm?.groups?.length ? configuredForm.groups.map((group) => (
            <section key={group.title} className="rounded border border-gray-200 p-4">
              <h4 className="mb-3 text-sm font-semibold text-gray-800">{group.title}</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                {group.fields.map(renderConfiguredField)}
              </div>
            </section>
          )) : <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Numéro commande *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fournisseur *
              </label>
              <SomaneSelect
                value={formData.partner_id}
                onChange={(e) => setFormData({ ...formData, partner_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner un fournisseur</option>
                {fournisseurs.map(f => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </SomaneSelect>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date commande *
              </label>
              <input
                type="date"
                value={formData.date_order}
                onChange={(e) => setFormData({ ...formData, date_order: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Devise *
              </label>
              <SomaneSelect
                value={formData.currency_id}
                onChange={(e) => setFormData({ ...formData, currency_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner une devise</option>
                {devises.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </SomaneSelect>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Société *
              </label>
              <SomaneSelect
                value={formData.company_id}
                onChange={(e) => setFormData({ ...formData, company_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner une société</option>
                {societes.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </SomaneSelect>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Statut *
              </label>
              <SomaneSelect
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="demande_prix">Demande de prix</option>
                <option value="envoyer">Envoyé</option>
                <option value="confirmer">Confirmé</option>
                <option value="brouillon">Brouillon</option>
              </SomaneSelect>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant HT
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.amount_untaxed}
                onChange={(e) => setFormData({ ...formData, amount_untaxed: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Taxes
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.amount_tax}
                onChange={(e) => setFormData({ ...formData, amount_tax: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Total TTC
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.amount_total}
                onChange={(e) => setFormData({ ...formData, amount_total: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Acheteur *
            </label>
            <SomaneSelect
              value={formData.user_id}
              onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              required
            >
              <option value="">Sélectionner un acheteur</option>
              {utilisateurs.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </SomaneSelect>
          </div>
          </>}

          <div className="flex justify-end space-x-3 pt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="bg-violet-600 text-white px-4 py-2 rounded-lg hover:bg-violet-700"
            >
              {item ? 'Modifier' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Modal de détails pour Bon de Commande
function BonCommandeDetailModal({ item, fournisseurs, devises, societes, utilisateurs, onClose }) {
  const getReferenceName = (list, id) => {
    const found = list.find(i => i.id === id);
    return found ? found.name : 'N/A';
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF'
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-FR');
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 somane-overlay-backdrop">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto somane-modal-surface">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold flex items-center">
            <FiEye className="mr-2 text-violet-600" />
            Détails du Bon de Commande
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <FiXCircle size={24} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Numéro commande</label>
              <p className="text-lg font-semibold">{item.name || 'N/A'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Fournisseur</label>
              <div className="flex items-center">
                <FiUser className="text-gray-400 mr-2" size={16} />
                <p>{getReferenceName(fournisseurs, item.partner_id)}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Date commande</label>
              <div className="flex items-center">
                <FiCalendar className="text-gray-400 mr-2" size={16} />
                <p>{formatDate(item.date_order)}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Devise</label>
              <p>{getReferenceName(devises, item.currency_id)}</p>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Société</label>
              <p>{getReferenceName(societes, item.company_id)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Statut</label>
              <p className="inline-flex px-2 py-1 text-sm font-semibold rounded-full bg-blue-100 text-blue-800">
                {item.state || 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Acheteur</label>
              <p>{getReferenceName(utilisateurs, item.user_id)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Montants</label>
              <div className="space-y-1">
                <p className="text-sm">HT: {formatCurrency(item.amount_untaxed)}</p>
                <p className="text-sm">Taxes: {formatCurrency(item.amount_tax)}</p>
                <p className="font-bold text-lg">Total TTC: {formatCurrency(item.amount_total)}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
