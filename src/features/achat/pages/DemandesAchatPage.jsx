// features/achats/pages/DemandesAchatPage.jsx
import React, { useMemo, useState, useEffect } from 'react';
import { apiClient } from '../../../services/apiClient';
import { useUi } from '../../../context/UiContext';
import UnifiedIndexPage from '../../../components/UnifiedIndexPage';
import StatusBadge from '../../../components/StatusBadge';
import RowActions from '../../../components/shared/RowActions';
import { displayValue, formatDate } from '../../../utils/format';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../services/metadataViews';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiEye,
  FiRefreshCw,
  FiUser,
  FiBriefcase,
  FiCalendar,
  FiXCircle
} from "react-icons/fi";
import SomaneSelect from '../../../components/SomaneSelect';

export default function DemandesAchatPage() {
  const { configuration } = useUi();
  const configuredList = useMemo(() => getConfiguredModelView(configuration, 'achats.PurchaseRequisition', 'list', {
    preferredViewKey: 'somane_ui.achats_purchase_requisition_tree',
  }), [configuration]);
  const [demandes, setDemandes] = useState([]);
  const [utilisateurs, setUtilisateurs] = useState([]);
  const [departements, setDepartements] = useState([]);
  const [societes, setSocietes] = useState([]);
  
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

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      
      const [demandesResponse, utilisateursResponse, departementsResponse, societesResponse] = await Promise.all([
        apiClient.get('/achats/demandes-achat/').catch(() => ({ data: [] })),
        apiClient.get('/utilisateurs/').catch(() => ({ data: [] })),
        apiClient.get('/departements/').catch(() => ({ data: [] })),
        apiClient.get('/societes/').catch(() => ({ data: [] }))
      ]);

      const list = (payload) => (Array.isArray(payload) ? payload : payload?.results || payload?.data || []);

      setDemandes(list(demandesResponse.data));
      setUtilisateurs(list(utilisateursResponse.data));
      setDepartements(list(departementsResponse.data));
      setSocietes(list(societesResponse.data));

    } catch (requestError) {
      console.error('Erreur lors du chargement:', requestError);
      setError('Impossible de charger les demandes d\'achat.');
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
    { id: 'name', label: 'N° Demande', minWidth: 130, value: (row) => row.name, render: (_, row) => <span className="font-medium text-gray-900">{row.name || 'N/A'}</span> },
    { id: 'user', label: 'Demandeur', minWidth: 150, value: (row) => row.user?.username || row.user?.name || getReferenceName(utilisateurs, row.user_id), render: (_, row) => <div className="flex items-center"><FiUser className="mr-2 text-gray-400" size={16} /><span>{row.user?.username || row.user?.name || getReferenceName(utilisateurs, row.user_id)}</span></div> },
    { id: 'department', label: 'Département', minWidth: 150, value: (row) => row.department?.name || getReferenceName(departements, row.department_id), render: (_, row) => <div className="flex items-center"><FiBriefcase className="mr-2 text-gray-400" size={16} /><span>{row.department?.name || getReferenceName(departements, row.department_id)}</span></div> },
    { id: 'company', label: 'Société', minWidth: 150, value: (row) => row.company?.name || row.company?.raison_sociale || getReferenceName(societes, row.company_id), render: (_, row) => row.company?.name || row.company?.raison_sociale || getReferenceName(societes, row.company_id) },
    { id: 'date_start', label: 'Date Début', width: 130, value: (row) => row.date_start, render: (_, row) => <div className="flex items-center"><FiCalendar className="mr-2 text-gray-400" size={16} /><span>{formatDate(row.date_start, 'N/A')}</span></div> },
    { id: 'state', label: 'Statut', width: 110, value: (row) => row.state, render: (_, row) => <StatusBadge status={row.state} /> },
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
  const columns = applyConfiguredListColumns(baseColumns, configuredList?.fields, {
    user: 'user', department: 'department', company: 'company',
  });

  // Filtrage et pagination
  const filteredData = demandes.filter(demande => {
    const searchString = searchTerm.toLowerCase();
    return (
      (demande.name && demande.name.toLowerCase().includes(searchString)) ||
      (getReferenceName(utilisateurs, demande.user_id)?.toLowerCase().includes(searchString)) ||
      (demande.state && demande.state.toLowerCase().includes(searchString))
    );
  });

  // Gestion des formulaires
  const handleSubmit = async (formData) => {
    try {
      const endpoint = '/achats/demandes-achat/';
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
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cette demande d\'achat ?')) {
      try {
        await apiClient.delete(`/achats/demandes-achat/${id}/`);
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
        title="Demandes d'Achat"
        modelName="achats.PurchaseRequisition"
        description="Gestion des demandes d'achat internes"
        memoryKey="achats:demandes-achat:index"
        rows={filteredData}
        rowKey="id"
        columns={columns}
        loading={loading}
        error={error}
        onDismissError={() => setError('')}
        emptyText="Aucune demande d'achat"
        searchValue={searchTerm}
        onSearchChange={(value) => { setSearchTerm(value); setCurrentPage(1); }}
        searchPlaceholder="Rechercher par numéro, demandeur, statut..."
        primaryAction={{
          label: 'Nouvelle Demande',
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
        defaultSortColumn="date_start"
        defaultSortDirection="desc"
        footerText={`${filteredData.length} demande(s) d'achat`}
      />

      {/* Modal de formulaire */}
      {showForm && (
        <DemandeAchatFormModal
          item={editingItem}
          utilisateurs={utilisateurs}
          departements={departements}
          societes={societes}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            setEditingItem(null);
          }}
        />
      )}

      {/* Modal de détails */}
      {showDetailModal && selectedItem && (
        <DemandeAchatDetailModal
          item={selectedItem}
          utilisateurs={utilisateurs}
          departements={departements}
          societes={societes}
          onClose={() => setShowDetailModal(false)}
        />
      )}
    </div>
  );
}

// Modal de formulaire pour Demande d'Achat
function DemandeAchatFormModal({ item, utilisateurs, departements, societes, onSubmit, onClose }) {
  const [formData, setFormData] = useState(() => ({
    name: item?.name || '',
    user_id: item?.user_id || '',
    department_id: item?.department_id || '',
    company_id: item?.company_id || '',
    date_start: item?.date_start || new Date().toISOString().split('T')[0],
    state: item?.state || 'brouillon'
  }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 somane-overlay-backdrop">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto somane-modal-surface">
        <div className="flex justify-between items-center bg-violet-600 text-white p-4 rounded-t-lg">
          <h3 className="text-lg font-semibold">
            {item ? 'Modifier' : 'Nouvelle'} Demande d'Achat
          </h3>
          <button onClick={onClose} className="text-white hover:text-gray-200">
            <FiXCircle size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Numéro demande *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Demandeur *
              </label>
              <SomaneSelect
                value={formData.user_id}
                onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner un demandeur</option>
                {utilisateurs.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </SomaneSelect>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Département *
              </label>
              <SomaneSelect
                value={formData.department_id}
                onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner un département</option>
                {departements.map(d => (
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
                Date début *
              </label>
              <input
                type="date"
                value={formData.date_start}
                onChange={(e) => setFormData({ ...formData, date_start: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>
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
              <option value="brouillon">Brouillon</option>
              <option value="en_cours">En cours</option>
              <option value="valide">Validé</option>
              <option value="annule">Annulé</option>
            </SomaneSelect>
          </div>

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

// Modal de détails pour Demande d'Achat
function DemandeAchatDetailModal({ item, utilisateurs, departements, societes, onClose }) {
  const getReferenceName = (list, id) => {
    const found = list.find(i => i.id === id);
    return found ? found.name : 'N/A';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 somane-overlay-backdrop">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto somane-modal-surface">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold flex items-center">
            <FiEye className="mr-2 text-violet-600" />
            Détails de la Demande d'Achat
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <FiXCircle size={24} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Numéro demande</label>
              <p className="text-lg font-semibold">{item.name || 'N/A'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Demandeur</label>
              <div className="flex items-center">
                <FiUser className="text-gray-400 mr-2" size={16} />
                <p>{getReferenceName(utilisateurs, item.user_id)}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Département</label>
              <div className="flex items-center">
                <FiBriefcase className="text-gray-400 mr-2" size={16} />
                <p>{getReferenceName(departements, item.department_id)}</p>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Société</label>
              <p>{getReferenceName(societes, item.company_id)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Date début</label>
              <div className="flex items-center">
                <FiCalendar className="text-gray-400 mr-2" size={16} />
                <p>{formatDate(item.date_start)}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Statut</label>
              <p className="inline-flex px-2 py-1 text-sm font-semibold rounded-full bg-blue-100 text-blue-800">
                {item.state || 'N/A'}
              </p>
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
