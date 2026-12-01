// features/achats/pages/LignesBonCommandePage.jsx
import React, { useMemo, useState, useEffect } from 'react';
import { apiClient } from '../../../services/apiClient';
import { useUi } from '../../../context/UiContext';
import UnifiedIndexPage from '../../../components/UnifiedIndexPage';
import RowActions from '../../../components/shared/RowActions';
import {
  FilterClear,
  FilterField,
  FilterPanel,
  FilterSelect,
} from '../../../components/shared/FilterPanel';
import { displayValue, formatCurrency, formatDate } from '../../../utils/format';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../services/metadataViews';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiEye,
  FiRefreshCw,
  FiPackage,
  FiCalendar,
  FiXCircle
} from "react-icons/fi";
import SomaneSelect from '../../../components/SomaneSelect';

export default function LignesBonCommandePage() {
  const { configuration } = useUi();
  const configuredList = useMemo(() => getConfiguredModelView(configuration, 'achats.PurchaseOrderLine', 'list', {
    preferredViewKey: 'somane_ui.achats_purchase_order_line_tree',
  }), [configuration]);
  const [lignes, setLignes] = useState([]);
  const [bonsCommande, setBonsCommande] = useState([]);
  const [produits, setProduits] = useState([]);
  const [taxes, setTaxes] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedBon, setSelectedBon] = useState('all');
  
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
      
      const [lignesResponse, bonsResponse, produitsResponse, taxesResponse] = await Promise.all([
        apiClient.get('/achats/lignes-bon-commande/').catch(() => ({ data: [] })),
        apiClient.get('/achats/bons-commande/').catch(() => ({ data: [] })),
        apiClient.get('/produits/').catch(() => ({ data: [] })),
        apiClient.get('/taxes/').catch(() => ({ data: [] }))
      ]);

      setLignes(lignesResponse.data || []);
      setBonsCommande(bonsResponse.data || []);
      setProduits(produitsResponse.data || []);
      setTaxes(taxesResponse.data || []);

    } catch (error) {
      console.error('Erreur lors du chargement:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fonctions utilitaires
  const getReferenceName = (list, id) => {
    const item = list.find(item => item.id === id);
    return item ? item.name : 'N/A';
  };

  const getBonCommandeName = (id) => {
    const bon = bonsCommande.find(b => b.id === id);
    return bon ? bon.name : 'N/A';
  };

  const baseColumns = [
    { id: 'order', label: 'Bon Commande', minWidth: 140, value: (row) => row.order?.name || getBonCommandeName(row.order_id), render: (_, row) => <span className="font-medium text-gray-900">{row.order?.name || getBonCommandeName(row.order_id)}</span> },
    { id: 'product', label: 'Article', minWidth: 160, value: (row) => row.product?.name || getReferenceName(produits, row.product_id), render: (_, row) => <div className="flex items-center"><FiPackage className="mr-2 text-gray-400" size={16} /><span>{row.product?.name || getReferenceName(produits, row.product_id)}</span></div> },
    { id: 'name', label: 'Description', minWidth: 160, value: (row) => row.name, render: (_, row) => <span className="text-sm text-gray-600">{displayValue(row.name)}</span> },
    { id: 'product_qty', label: 'Quantité', width: 100, numeric: true, value: (row) => row.product_qty, render: (_, row) => <span className="font-medium">{row.product_qty || 0}</span> },
    { id: 'price_unit', label: 'Prix Unit.', width: 120, numeric: true, value: (row) => row.price_unit, render: (_, row) => formatCurrency(row.price_unit) },
    { id: 'taxes', label: 'Taxes', minWidth: 140, value: (row) => Array.isArray(row.taxes) ? row.taxes.map((tax) => tax.name).join(', ') : Array.isArray(row.taxes_id) ? row.taxes_id.map((id) => getReferenceName(taxes, id)).join(', ') : '', render: (_, row) => {
      if (Array.isArray(row.taxes)) return row.taxes.map((tax) => tax.name).join(', ') || '—';
      if (Array.isArray(row.taxes_id)) return row.taxes_id.map((id) => getReferenceName(taxes, id)).join(', ') || '—';
      return '—';
    } },
    { id: 'date_planned', label: 'Date Prévue', width: 130, value: (row) => row.date_planned, render: (_, row) => <div className="flex items-center"><FiCalendar className="mr-2 text-gray-400" size={16} /><span>{formatDate(row.date_planned, 'N/A')}</span></div> },
    { id: 'price_subtotal', label: 'Sous-total', width: 130, numeric: true, value: (row) => row.price_subtotal, render: (_, row) => <span className="font-semibold">{formatCurrency(row.price_subtotal)}</span> },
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
  const filteredData = lignes.filter(ligne => {
    const searchString = searchTerm.toLowerCase();
    const matchesSearch = 
      (getBonCommandeName(ligne.order_id)?.toLowerCase().includes(searchString)) ||
      (getReferenceName(produits, ligne.product_id)?.toLowerCase().includes(searchString)) ||
      (ligne.name?.toLowerCase().includes(searchString));
    
    const matchesBon = selectedBon === 'all' || ligne.order_id === parseInt(selectedBon);
    
    return matchesSearch && matchesBon;
  });

  const filterChips = selectedBon !== 'all'
    ? [{ id: 'bon', label: `Bon : ${getBonCommandeName(Number(selectedBon))}` }]
    : [];

  const removeFilterChip = (chip) => {
    if (chip.id === 'bon') {
      setSelectedBon('all');
      setCurrentPage(1);
    }
  };

  const renderFilters = () => (
    <FilterPanel>
      <FilterField label="Bon de commande">
        <FilterSelect
          value={selectedBon}
          onChange={(event) => { setSelectedBon(event.target.value); setCurrentPage(1); }}
        >
          <option value="all">Tous les bons</option>
          {bonsCommande.map(bon => (
            <option key={bon.id} value={bon.id}>{bon.name}</option>
          ))}
        </FilterSelect>
      </FilterField>
      {selectedBon !== 'all' && (
        <FilterClear onClick={() => { setSelectedBon('all'); setCurrentPage(1); }} />
      )}
    </FilterPanel>
  );

  // Gestion des formulaires
  const handleSubmit = async (formData) => {
    try {
      const endpoint = '/achats/lignes-bon-commande/';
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
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cette ligne ?')) {
      try {
        await apiClient.delete(`/achats/lignes-bon-commande/${id}/`);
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
        title="Lignes de Bon de Commande"
        modelName="achats.PurchaseOrderLine"
        description="Gestion des lignes de commandes"
        memoryKey="achats:lignes-bon-commande:index"
        rows={filteredData}
        rowKey="id"
        columns={columns}
        loading={loading}
        error={error}
        onDismissError={() => setError('')}
        emptyText="Aucune ligne de bon de commande"
        searchValue={searchTerm}
        onSearchChange={(value) => { setSearchTerm(value); setCurrentPage(1); }}
        searchPlaceholder="Rechercher par bon, produit, description..."
        primaryAction={{
          label: 'Nouvelle Ligne',
          icon: <FiPlus size={14} />,
          onClick: () => { setEditingItem(null); setShowForm(true); },
        }}
        trailingActions={[
          { id: 'refresh', label: 'Actualiser', icon: <FiRefreshCw size={13} />, onClick: fetchData },
        ]}
        filterChips={filterChips}
        onRemoveFilterChip={removeFilterChip}
        renderFilters={renderFilters}
        onRowOpen={(row) => { setSelectedItem(row); setShowDetailModal(true); }}
        selectable={false}
        page={currentPage}
        onPageChange={setCurrentPage}
        pageSize={itemsPerPage}
        onPageSizeChange={(value) => { setItemsPerPage(value); setCurrentPage(1); }}
        pageSizeOptions={[5, 10, 25, 50]}
        defaultSortColumn="date_planned"
        defaultSortDirection="desc"
        footerText={`${filteredData.length} ligne(s)`}
      />

      {/* Modal de formulaire */}
      {showForm && (
        <LigneBonCommandeFormModal
          item={editingItem}
          bonsCommande={bonsCommande}
          produits={produits}
          taxes={taxes}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            setEditingItem(null);
          }}
        />
      )}

      {/* Modal de détails */}
      {showDetailModal && selectedItem && (
        <LigneBonCommandeDetailModal
          item={selectedItem}
          bonsCommande={bonsCommande}
          produits={produits}
          taxes={taxes}
          onClose={() => setShowDetailModal(false)}
        />
      )}
    </div>
  );
}

// Modal de formulaire pour Ligne Bon de Commande
function LigneBonCommandeFormModal({ item, bonsCommande, produits, taxes, onSubmit, onClose }) {
  const [formData, setFormData] = useState(() => ({
    order_id: item?.order_id || '',
    product_id: item?.product_id || '',
    name: item?.name || '',
    product_qty: item?.product_qty || 0,
    price_unit: item?.price_unit || 0,
    taxes_id: item?.taxes_id || [],
    date_planned: item?.date_planned || new Date().toISOString().split('T')[0],
    price_subtotal: item?.price_subtotal || 0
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
            {item ? 'Modifier' : 'Nouvelle'} Ligne de Bon de Commande
          </h3>
          <button onClick={onClose} className="text-white hover:text-gray-200">
            <FiXCircle size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Bon de commande *
              </label>
              <SomaneSelect
                value={formData.order_id}
                onChange={(e) => setFormData({ ...formData, order_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner un bon de commande</option>
                {bonsCommande.map(bon => (
                  <option key={bon.id} value={bon.id}>{bon.name}</option>
                ))}
              </SomaneSelect>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Article *
              </label>
              <SomaneSelect
                value={formData.product_id}
                onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              >
                <option value="">Sélectionner un article</option>
                {produits.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </SomaneSelect>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quantité *
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.product_qty}
                onChange={(e) => setFormData({ ...formData, product_qty: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Prix unitaire *
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.price_unit}
                onChange={(e) => setFormData({ ...formData, price_unit: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Taxes
            </label>
            <select
              multiple
              value={formData.taxes_id}
              onChange={(e) => {
                const options = Array.from(e.target.selectedOptions, option => option.value);
                setFormData({ ...formData, taxes_id: options });
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
            >
              {taxes.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">Maintenez Ctrl pour sélectionner plusieurs taxes</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date prévue
              </label>
              <input
                type="date"
                value={formData.date_planned}
                onChange={(e) => setFormData({ ...formData, date_planned: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sous-total
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.price_subtotal}
                onChange={(e) => setFormData({ ...formData, price_subtotal: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500"
              />
            </div>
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

// Modal de détails pour Ligne Bon de Commande
function LigneBonCommandeDetailModal({ item, bonsCommande, produits, taxes, onClose }) {
  const getReferenceName = (list, id) => {
    const found = list.find(i => i.id === id);
    return found ? found.name : 'N/A';
  };

  const getBonCommandeName = (id) => {
    const bon = bonsCommande.find(b => b.id === id);
    return bon ? bon.name : 'N/A';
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
            Détails de la Ligne de Bon de Commande
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <FiXCircle size={24} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Bon de commande</label>
              <p className="text-lg font-semibold">{getBonCommandeName(item.order_id)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Article</label>
              <div className="flex items-center">
                <FiPackage className="text-gray-400 mr-2" size={16} />
                <p>{getReferenceName(produits, item.product_id)}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <p className="text-gray-600">{item.name || 'N/A'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Date prévue</label>
              <div className="flex items-center">
                <FiCalendar className="text-gray-400 mr-2" size={16} />
                <p>{formatDate(item.date_planned)}</p>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Quantité</label>
              <p className="text-2xl font-bold">{item.product_qty || 0}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Prix unitaire</label>
              <p className="text-lg font-semibold">{formatCurrency(item.price_unit)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Taxes</label>
              <p className="text-gray-600">
                {item.taxes_id && Array.isArray(item.taxes_id) 
                  ? item.taxes_id.map(id => getReferenceName(taxes, id)).join(', ')
                  : 'Aucune taxe'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Sous-total</label>
              <p className="text-2xl font-bold text-violet-700">{formatCurrency(item.price_subtotal)}</p>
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
