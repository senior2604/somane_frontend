import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { apiClient } from '../../services/apiClient';
import MetadataFieldDisplay from '../../components/MetadataFieldDisplay';
import { useUi } from '../../context/UiContext';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../services/metadataViews';
import RecordTraceabilityPanel from '../../components/RecordTraceabilityPanel';
import {
  FiRefreshCw, FiPlus, FiEdit2, FiTrash2, FiSearch, FiFilter, FiX,
  FiCheck, FiUsers, FiChevronLeft, FiChevronRight, FiDownload, FiUpload,
  FiEye, FiCheckCircle, FiXCircle, FiUserCheck, FiShield, FiFolder,
  FiKey, FiLock, FiUnlock, FiMoreVertical
} from "react-icons/fi";
import SomaneSelect from '../../components/SomaneSelect';
import useRouteBootstrap from '../../hooks/useRouteBootstrap';

export default function GroupsPage() {
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['groups']);
  const { configuration } = useUi();
  const configuredList = getConfiguredModelView(configuration, 'core.Groupe', 'list', { preferredViewKey: 'somane_ui.core_groupe_tree' });
  const [groupes, setGroupes] = useState(() => routeData?.groups || []);
  const [loading, setLoading] = useState(() => !routeData);
  const [error, setError] = useState(() => routeData?.coreDataError || null);
  const [showForm, setShowForm] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRows, setSelectedRows] = useState([]);

  useEffect(() => {
    if (consumeRouteData()) {
      setGroupes(routeData.groups);
      setError(routeData.coreDataError || null);
      setLoading(false);
      return;
    }
    fetchGroupes();
  }, [consumeRouteData, routeData]);

  const fetchGroupes = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await apiClient.get('/groupes/');

      let groupesData = [];
      if (Array.isArray(response)) {
        groupesData = response;
      } else if (response && Array.isArray(response.results)) {
        groupesData = response.results;
      } else if (response && Array.isArray(response.data)) {
        groupesData = response.data;
      } else {
        setError('Format de données inattendu');
        groupesData = [];
      }

      setGroupes(groupesData);
    } catch (err) {
      console.error('Erreur lors du chargement des groupes:', err);
      setError('Erreur lors du chargement des groupes');
    } finally {
      setLoading(false);
    }
  };

  // Filtrage et recherche
  const filteredGroupes = useMemo(() => {
    return groupes.filter(group =>
      group.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (group.description && group.description.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [groupes, searchTerm]);

  // Calculs pour la pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentGroupes = useMemo(() =>
    filteredGroupes.slice(indexOfFirstItem, indexOfLastItem)
  , [filteredGroupes, indexOfFirstItem, indexOfLastItem]);

  const totalPages = Math.ceil(filteredGroupes.length / itemsPerPage);

  // Changement de page
  const paginate = (pageNumber) => setCurrentPage(pageNumber);
  const nextPage = () => currentPage < totalPages && setCurrentPage(currentPage + 1);
  const prevPage = () => currentPage > 1 && setCurrentPage(currentPage - 1);

  // Gestion des sélections
  const toggleRowSelection = (id) => {
    setSelectedRows(prev =>
      prev.includes(id)
        ? prev.filter(rowId => rowId !== id)
        : [...prev, id]
    );
  };

  const selectAllRows = useCallback(() => {
    if (selectedRows.length === currentGroupes.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(currentGroupes.map(group => group.id));
    }
  }, [currentGroupes, selectedRows.length]);

  // Gestion des actions
  const handleNewGroup = () => {
    setEditingGroup(null);
    setShowForm(true);
  };

  const handleEdit = (group) => {
    setEditingGroup(group);
    setShowForm(true);
  };

  const handleDelete = async (group) => {
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer le groupe "${group.name}" ?`)) {
      try {
        await apiClient.delete(`/groupes/${group.id}/`);
        fetchGroupes();
      } catch (err) {
        setError('Erreur lors de la suppression');
        console.error('Error deleting group:', err);
      }
    }
  };

  const handleViewDetails = (group) => {
    setSelectedGroup(group);
    setShowDetailModal(true);
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingGroup(null);
    fetchGroupes();
  };

  const handleRetry = () => {
    fetchGroupes();
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setCurrentPage(1);
  };

  // Statistiques - SIMPLIFIÉES (seulement 3 cartes)
  const stats = useMemo(() => ({
    total: groupes.length,
    withPermissions: groupes.filter(g => g.modules_autorises && g.modules_autorises.length > 0).length,
    totalUsers: groupes.reduce((total, group) => total + (group.user_count || 0), 0),
  }), [groupes]);

  const columns = applyConfiguredListColumns([
    { id: 'name', label: 'Nom du groupe', value: (row) => row.name, render: (row) => <span className="font-semibold text-gray-900">{row.name}</span> },
    { id: 'description', label: 'Description', value: (row) => row.description, render: (row) => <span className="text-sm text-gray-600">{row.description || 'Aucune description'}</span> },
    { id: 'category_id', label: 'Catégorie', value: (row) => row.category?.name || row.category_id?.name || row.category_id || '', render: (row) => row.category?.name || row.category_id?.name || row.category_id || '—' },
    { id: 'entite', label: 'Entité', value: (row) => row.entite?.raison_sociale || row.entite || '', render: (row) => row.entite?.raison_sociale || row.entite || '—' },
  ], configuredList?.fields);
  const renderConfiguredCell = (column, row) => {
    const value = column.value ? column.value(row) : row[column.id];
    return column.metadataField?.widget
      ? <MetadataFieldDisplay value={value} field={column.metadataField} record={row} />
      : column.render ? column.render(row) : (value ?? '—');
  };

  if (loading) {
    return (
      <div className="p-4 bg-gradient-to-br from-gray-50 to-white min-h-screen">
        <div className="flex flex-col items-center justify-center h-96">
          <div className="relative">
            <div className="w-12 h-12 border-3 border-gray-200 rounded-full"></div>
            <div className="absolute top-0 left-0 w-12 h-12 border-3 border-violet-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
          <div className="mt-4">
            <div className="h-2 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 rounded-full w-32 animate-pulse"></div>
            <div className="h-2 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 rounded-full w-24 mt-2 animate-pulse mx-auto"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-gradient-to-br from-gray-50 to-white min-h-screen">
      {/* Header avec gradient - COMPACT */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-gradient-to-br from-violet-600 to-violet-500 rounded-lg shadow">
              <FiShield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Gestion des Groupes</h1>
              <p className="text-gray-600 text-xs mt-0.5">
                Gérez les groupes d'utilisateurs et leurs permissions
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRetry}
              className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-all duration-300 hover:shadow flex items-center gap-1.5 text-sm group"
            >
              <FiRefreshCw className={`${loading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500 text-sm'}`} />
              <span className="font-medium">Actualiser</span>
            </button>
            <button
              onClick={handleNewGroup}
              className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-violet-500 text-white hover:from-violet-700 hover:to-violet-600 transition-all duration-300 hover:shadow flex items-center gap-1.5 text-sm group shadow"
            >
              <FiPlus className="group-hover:rotate-90 transition-transform duration-300 text-sm" />
              <span className="font-semibold">Nouveau Groupe</span>
            </button>
          </div>
        </div>

        {/* Statistiques en ligne - SIMPLIFIÉES (3 cartes seulement) - COMPACT */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm hover:shadow transition-shadow duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Total des groupes</p>
                <p className="text-lg font-bold text-gray-900 mt-0.5">{stats.total}</p>
              </div>
              <div className="p-1.5 bg-violet-50 rounded">
                <FiUsers className="w-4 h-4 text-violet-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm hover:shadow transition-shadow duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Avec permissions</p>
                <p className="text-lg font-bold text-green-600 mt-0.5">{stats.withPermissions}</p>
              </div>
              <div className="p-1.5 bg-green-50 rounded">
                <FiCheckCircle className="w-4 h-4 text-green-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm hover:shadow transition-shadow duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Utilisateurs totaux</p>
                <p className="text-lg font-bold text-purple-600 mt-0.5">{stats.totalUsers}</p>
              </div>
              <div className="p-1.5 bg-purple-50 rounded">
                <FiUserCheck className="w-4 h-4 text-purple-600" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Message d'erreur */}
      {error && (
        <div className="mb-4">
          <div className="bg-gradient-to-r from-red-50 to-red-100 border-l-3 border-red-500 rounded-r-lg p-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-red-100 rounded">
                  <FiX className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-red-900 text-sm">{error}</p>
                  <p className="text-xs text-red-700 mt-0.5">Veuillez réessayer</p>
                </div>
              </div>
              <button
                onClick={handleRetry}
                className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs font-medium shadow-sm"
              >
                Réessayer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barre d'outils - Filtres et Recherche - COMPACT */}
      <div className="mb-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-900 text-sm">Filtres et Recherche</h3>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-600">
                {filteredGroupes.length} résultat(s)
              </span>
              {searchTerm && (
                <button
                  onClick={handleResetFilters}
                  className="px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors text-xs font-medium flex items-center gap-1"
                >
                  <FiX size={12} />
                  Effacer
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Recherche</label>
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-violet-600 to-violet-500 rounded-lg blur opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 z-10 text-sm" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent bg-white relative z-10 text-sm"
                    placeholder="Rechercher un groupe..."
                  />
                </div>
              </div>
            </div>
            <div className="flex items-end">
              <button
                onClick={handleResetFilters}
                className="w-full px-3 py-2 bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 rounded-lg hover:from-gray-200 hover:to-gray-100 transition-all duration-300 border border-gray-300 font-medium flex items-center justify-center gap-1.5 text-sm"
              >
                <FiX className="group-hover:rotate-90 transition-transform duration-300" />
                Réinitialiser tout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tableau Principal */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {/* En-tête du tableau avec actions - COMPACT */}
        <div className="px-4 py-3 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selectedRows.length === currentGroupes.length && currentGroupes.length > 0}
                  onChange={selectAllRows}
                  className="w-3.5 h-3.5 text-violet-600 rounded focus:ring-violet-500 border-gray-300"
                />
                <span className="text-xs text-gray-700">
                  {selectedRows.length} sélectionné(s)
                </span>
              </div>
              {selectedRows.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button className="px-2 py-1 bg-violet-50 text-violet-700 rounded text-xs font-medium hover:bg-violet-100 transition-colors">
                    <FiDownload size={12} />
                  </button>
                  <button className="px-2 py-1 bg-red-50 text-red-700 rounded text-xs font-medium hover:bg-red-100 transition-colors">
                    <FiTrash2 size={12} />
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button className="p-1.5 hover:bg-gray-100 rounded transition-colors text-gray-600">
                <FiDownload size={16} />
              </button>
              <button className="p-1.5 hover:bg-gray-100 rounded transition-colors text-gray-600">
                <FiUpload size={16} />
              </button>
              <SomaneSelect
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-gray-300 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent"
              >
                <option value={5}>5 lignes</option>
                <option value={10}>10 lignes</option>
                <option value={20}>20 lignes</option>
                <option value={50}>50 lignes</option>
              </SomaneSelect>
            </div>
          </div>
        </div>

        {/* Tableau SIMPLIFIÉ (5 colonnes) */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr className="bg-gradient-to-r from-gray-50 to-gray-100">
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={selectedRows.length === currentGroupes.length && currentGroupes.length > 0}
                      onChange={selectAllRows}
                      className="w-3.5 h-3.5 text-violet-600 rounded focus:ring-violet-500 border-gray-300"
                    />
                    ID
                  </div>
                </th>
                {columns.map((column) => <th key={column.id} scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">{column.label}</th>)}
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Modules</th>
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Utilisateurs</th>
</tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {currentGroupes.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 4} className="px-3 py-6 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mb-3">
                        <FiUsers className="w-8 h-8 text-gray-400" />
                      </div>
                      <h3 className="text-base font-semibold text-gray-900 mb-1.5">
                        {groupes.length === 0 ? 'Aucun groupe trouvé' : 'Aucun résultat pour votre recherche'}
                      </h3>
                      <p className="text-gray-600 mb-4 max-w-md text-sm">
                        {groupes.length === 0
                          ? 'Commencez par créer votre premier groupe'
                          : 'Essayez de modifier vos critères de recherche'}
                      </p>
                      {groupes.length === 0 && (
                        <button
                          onClick={handleNewGroup}
                          className="px-4 py-1.5 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded-lg hover:from-violet-700 hover:to-violet-600 transition-all duration-300 font-medium flex items-center gap-1.5 text-sm"
                        >
                          <FiPlus />
                          Créer mon premier groupe
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                currentGroupes.map((group) => (
                  <tr
                    key={group.id}
                    className={`hover:bg-gradient-to-r hover:from-gray-50 hover:to-white transition-all duration-200 ${
                      selectedRows.includes(group.id) ? 'bg-gradient-to-r from-violet-50 to-violet-25' : 'bg-white'
                    }`}
                  >
                    <td className="px-3 py-2 whitespace-nowrap border-r border-gray-200">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(group.id)}
                          onChange={() => toggleRowSelection(group.id)}
                          className="w-3.5 h-3.5 text-violet-600 rounded focus:ring-violet-500 border-gray-300"
                        />
                        <span className="px-1.5 py-0.5 bg-gray-100 text-gray-800 rounded text-xs font-medium font-mono">
                          #{group.id}
                        </span>
                      </div>
                    </td>
                    {columns.map((column) => (
                      <td key={column.id} className="px-3 py-2 border-r border-gray-200">
                        {renderConfiguredCell(column, group)}
                      </td>
                    ))}
<td className="px-3 py-2 border-r border-gray-200">
                      <div className="flex flex-wrap gap-1">
                        {group.modules_autorises && group.modules_autorises.length > 0 ? (
                          <>
                            <span className="inline-flex px-1.5 py-0.5 rounded text-xs bg-gradient-to-r from-violet-50 to-violet-100 text-violet-700 font-medium border border-violet-200">
                              {group.modules_autorises.length} module(s)
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-gray-500">Aucun module</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 border-r border-gray-200">
                      <span className="inline-flex px-2 py-1 rounded text-xs font-medium bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 border border-green-200">
                        {group.user_count || 0} utilisateur(s)
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleViewDetails(group)}
                          className="p-1.5 bg-gradient-to-r from-gray-50 to-gray-100 text-gray-700 rounded-lg hover:from-gray-100 hover:to-gray-200 transition-all duration-200 shadow-sm hover:shadow"
                          title="Voir détails"
                        >
                          <FiEye size={14} />
                        </button>
                        <button
                          onClick={() => handleEdit(group)}
                          className="p-1.5 bg-gradient-to-r from-violet-50 to-violet-100 text-violet-700 rounded-lg hover:from-violet-100 hover:to-violet-200 transition-all duration-200 shadow-sm hover:shadow"
                          title="Modifier"
                        >
                          <FiEdit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(group)}
                          className="p-1.5 bg-gradient-to-r from-red-50 to-red-100 text-red-700 rounded-lg hover:from-red-100 hover:to-red-200 transition-all duration-200 shadow-sm hover:shadow"
                          title="Supprimer"
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination - COMPACT */}
        {filteredGroupes.length > 0 && (
          <div className="px-4 py-3 border-t border-gray-200 bg-gradient-to-r from-gray-50 to-white">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-gray-700">
                    Page {currentPage} sur {totalPages}
                  </span>
                  <span className="text-gray-300">•</span>
                  <span className="text-xs text-gray-700">
                    {indexOfFirstItem + 1}-{Math.min(indexOfLastItem, filteredGroupes.length)} sur {filteredGroupes.length} groupes
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={prevPage}
                  disabled={currentPage === 1}
                  className={`p-1.5 rounded border transition-all duration-200 ${
                    currentPage === 1
                      ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400 hover:shadow-sm'
                  }`}
                  title="Page précédente"
                >
                  <FiChevronLeft size={14} />
                </button>

                {/* Numéros de page */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNumber;
                    if (totalPages <= 5) {
                      pageNumber = i + 1;
                    } else if (currentPage <= 3) {
                      pageNumber = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNumber = totalPages - 4 + i;
                    } else {
                      pageNumber = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNumber}
                        onClick={() => paginate(pageNumber)}
                        className={`min-w-[32px] h-8 rounded border text-xs font-medium transition-all duration-200 ${
                          currentPage === pageNumber
                            ? 'bg-gradient-to-r from-violet-600 to-violet-500 text-white border-violet-600 shadow'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400'
                        }`}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={nextPage}
                  disabled={currentPage === totalPages}
                  className={`p-1.5 rounded border transition-all duration-200 ${
                    currentPage === totalPages
                      ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400 hover:shadow-sm'
                  }`}
                  title="Page suivante"
                >
                  <FiChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Formulaire Modal */}
      {showForm && (
        <GroupFormModal
          group={editingGroup}
          onClose={() => {
            setShowForm(false);
            setEditingGroup(null);
          }}
          onSuccess={handleFormSuccess}
        />
      )}

      {/* Modal de détails */}
      {showDetailModal && selectedGroup && (
        <GroupDetailModal
          group={selectedGroup}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedGroup(null);
          }}
        />
      )}
    </div>
  );
}

// MODAL DE DÉTAILS POUR LES GROUPES
function GroupDetailModal({ group, onClose }) {
  const availableModules = [
    'Core/Noyau',
    'Achat',
    'Vente',
    'Comptabilité',
    'RH/Paie',
    'Stock',
    'Production',
    'Projet',
    'CRM',
    'Maintenance'
  ];

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-3 z-50 backdrop-blur-sm somane-overlay-backdrop">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl somane-modal-surface">
        {/* Header du modal */}
        <div className="sticky top-0 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded-t-lg p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-sm rounded">
                <FiShield className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold">Détails du groupe</h2>
                <p className="text-violet-100 text-xs mt-0.5">{group.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <RecordTraceabilityPanel model="groupe" recordId={group.id} />
              <button
                onClick={onClose}
                className="p-1 hover:bg-white/20 rounded transition-colors"
              >
                <FiX size={18} />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Informations Générales */}
          <div className="bg-gradient-to-br from-gray-50 to-white rounded-lg p-3 border border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-1.5">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              Informations Générales
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-0.5">ID</p>
                <p className="text-sm text-gray-900 font-medium font-mono">#{group.id}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-0.5">Nom du Groupe</p>
                <p className="text-sm text-gray-900 font-medium">{group.name}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-0.5">Utilisateurs</p>
                <p className="text-sm text-gray-900">{group.user_count || 0} membre(s)</p>
              </div>
              <div className="md:col-span-3">
                <p className="text-xs font-medium text-gray-500 mb-0.5">Description</p>
                <p className="text-sm text-gray-900">{group.description || 'Aucune description'}</p>
              </div>
            </div>
          </div>

          {/* Modules Autorisés */}
          <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-lg p-3 border border-violet-100">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-1.5">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              Modules Autorisés
            </h3>
            <div className="flex flex-wrap gap-2">
              {group.modules_autorises && group.modules_autorises.length > 0 ? (
                group.modules_autorises.map((module, idx) => (
                  <span key={idx} className="inline-flex px-3 py-1.5 rounded-lg text-sm bg-gradient-to-r from-violet-50 to-violet-100 text-violet-700 font-medium border border-violet-200">
                    {module}
                  </span>
                ))
              ) : (
                <p className="text-sm text-gray-500">Aucun module autorisé</p>
              )}
            </div>
          </div>

          {/* Modules non Autorisés */}
          {group.modules_autorises && group.modules_autorises.length > 0 && (
            <div className="bg-gradient-to-br from-gray-50 to-white rounded-lg p-3 border border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-1.5">
                <div className="w-1 h-4 bg-gradient-to-b from-gray-600 to-gray-400 rounded"></div>
                Modules Non Autorisés
              </h3>
              <div className="flex flex-wrap gap-2">
                {availableModules
                  .filter(module => !group.modules_autorises.includes(module))
                  .map((module, idx) => (
                    <span key={idx} className="inline-flex px-3 py-1.5 rounded-lg text-sm bg-gradient-to-r from-gray-50 to-gray-100 text-gray-600 font-medium border border-gray-200">
                      {module}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Bouton de fermeture */}
        <div className="p-3 border-t border-gray-200 bg-gradient-to-r from-gray-50 to-white">
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-1.5 bg-gradient-to-r from-gray-600 to-gray-500 text-white rounded hover:from-gray-700 hover:to-gray-600 transition-all duration-200 font-medium text-sm shadow-sm"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// COMPOSANT MODAL POUR LES GROUPES - FORMULAIRE COMPACT
function GroupFormModal({ group, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: group?.name || '',
    description: group?.description || '',
    modules_autorises: group?.modules_autorises || [],
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Liste des modules disponibles
  const availableModules = [
    'Core/Noyau',
    'Achat',
    'Vente',
    'Comptabilité',
    'RH/Paie',
    'Stock',
    'Production',
    'Projet',
    'CRM',
    'Maintenance'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!formData.name.trim()) {
      setError('Le nom du groupe est obligatoire');
      setLoading(false);
      return;
    }

    try {
      const url = group
        ? `/groupes/${group.id}/`
        : `/groupes/`;

      const method = group ? 'PUT' : 'POST';

      await apiClient.request(url, {
        method: method,
        body: JSON.stringify(formData),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      onSuccess();
    } catch (err) {
      console.error('Erreur sauvegarde groupe:', err);
      const errorMessage = err.message || 'Erreur lors de la sauvegarde';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const toggleModule = (module) => {
    const currentModules = formData.modules_autorises || [];
    const newModules = currentModules.includes(module)
      ? currentModules.filter(m => m !== module)
      : [...currentModules, module];

    handleChange('modules_autorises', newModules);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-3 z-50 backdrop-blur-sm somane-overlay-backdrop">
      <div className="bg-white rounded-lg w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-xl somane-modal-surface">
        {/* Header du modal avec gradient - COMPACT */}
        <div className="sticky top-0 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded-t-lg p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-sm rounded">
                <FiShield className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold">
                  {group ? 'Modifier le groupe' : 'Nouveau Groupe'}
                </h2>
                {!group && (
                  <p className="text-violet-100 text-xs mt-0.5">
                    Créez un nouveau groupe dans le système
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1 hover:bg-white/20 rounded transition-colors"
            >
              <FiX size={18} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-3 bg-gradient-to-r from-red-50 to-red-100 border-l-3 border-red-500 rounded-r-lg p-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-red-100 rounded">
                <FiX className="text-red-600" size={14} />
              </div>
              <span className="text-red-800 text-xs font-medium">{error}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Section 1: Informations Générales - COMPACT */}
          <div className="bg-gradient-to-br from-gray-50 to-white rounded-lg p-3 border border-gray-200">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              <h3 className="text-sm font-semibold text-gray-900">Informations Générales</h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Nom du Groupe <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <FiFolder className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent bg-white text-sm"
                    placeholder="Ex: Administrateurs, Managers, Opérateurs..."
                  />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent text-sm"
                  placeholder="Description du groupe et de ses permissions..."
                />
              </div>
            </div>
          </div>

          {/* Section 2: Modules Autorisés - COMPACT */}
          <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-lg p-3 border border-violet-100">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              <h3 className="text-sm font-semibold text-gray-900">Modules Autorisés</h3>
            </div>
            <p className="text-xs text-gray-600 mb-3">
              Sélectionnez les modules auxquels ce groupe aura accès
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {availableModules.map(module => (
                <label
                  key={module}
                  className={`flex items-center gap-2 p-3 rounded-lg border transition-all duration-200 cursor-pointer text-sm ${
                    formData.modules_autorises.includes(module)
                      ? 'bg-white border-violet-400'
                      : 'bg-white border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.modules_autorises.includes(module)}
                    onChange={() => toggleModule(module)}
                    className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500"
                  />
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">{module}</div>
                  </div>
                  {formData.modules_autorises.includes(module) && (
                    <div className="p-1 bg-gradient-to-r from-violet-100 to-violet-200 rounded">
                      <FiCheck className="w-3 h-3 text-violet-600" />
                    </div>
                  )}
                </label>
              ))}
            </div>

            <div className="mt-3 text-xs text-gray-600">
              <div className="flex items-center gap-1.5">
                <FiCheckCircle className="w-3 h-3 text-green-600" />
                <span>{formData.modules_autorises.length} module(s) sélectionné(s)</span>
              </div>
            </div>
          </div>

          {/* Aperçu */}
          <div className="bg-gradient-to-br from-violet-50 to-white rounded-lg p-3 border border-violet-100">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              <h3 className="text-sm font-semibold text-gray-900">Aperçu du groupe</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-lg p-2 border border-gray-200">
                <div className="text-xs font-medium text-gray-500 mb-1">Nom du groupe</div>
                <div className="text-sm font-medium text-gray-900">{formData.name || 'Non défini'}</div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-gray-200">
                <div className="text-xs font-medium text-gray-500 mb-1">Modules</div>
                <div className="text-sm font-medium text-gray-900">
                  {formData.modules_autorises.length > 0
                    ? `${formData.modules_autorises.length} module(s)`
                    : 'Aucun module'}
                </div>
              </div>
              {formData.modules_autorises.length > 0 && (
                <div className="col-span-2 bg-white rounded-lg p-2 border border-gray-200">
                  <div className="text-xs font-medium text-gray-500 mb-1">Modules sélectionnés</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {formData.modules_autorises.slice(0, 5).map((module, idx) => (
                      <span key={idx} className="inline-flex px-2 py-0.5 rounded text-xs bg-gradient-to-r from-violet-50 to-violet-100 text-violet-700 font-medium border border-violet-200">
                        {module}
                      </span>
                    ))}
                    {formData.modules_autorises.length > 5 && (
                      <span className="inline-flex px-2 py-0.5 rounded text-xs bg-gradient-to-r from-gray-50 to-gray-100 text-gray-600 font-medium border border-gray-200">
                        +{formData.modules_autorises.length - 5} de plus
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Boutons d'action - COMPACT */}
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-200 font-medium text-sm hover:shadow-sm"
              disabled={loading}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded-lg hover:from-violet-700 hover:to-violet-600 disabled:opacity-50 transition-all duration-200 font-medium flex items-center space-x-1.5 shadow hover:shadow-md text-sm"
            >
              {loading ? (
                <>
                  <FiRefreshCw className="animate-spin" size={14} />
                  <span>Sauvegarde...</span>
                </>
              ) : (
                <>
                  <FiCheck size={14} />
                  <span>{group ? 'Mettre à jour' : 'Créer le groupe'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
