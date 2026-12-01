import React, { useState, useEffect, useRef, useMemo } from 'react';
import { apiClient } from '../../services/apiClient';
import RecordTraceabilityPanel from '../../components/RecordTraceabilityPanel';
import { useUi } from '../../context/UiContext';
import { can } from '../../services/securityAccess';
import { 
  FiRefreshCw, 
  FiPlus, 
  FiEdit2, 
  FiTrash2, 
  FiSearch, 
  FiFilter, 
  FiX, 
  FiCheck, 
  FiUser, 
  FiBriefcase,
  FiCheckCircle,
  FiXCircle,
  FiStar,
  FiUsers,
  FiChevronLeft, 
  FiChevronRight,
  FiChevronDown ,
  FiDownload,
  FiUpload,
  FiCalendar,
  FiToggleLeft,
  FiToggleRight,
  FiGlobe,
  FiEye,
  FiInfo,
  FiExternalLink,
  FiImage
} from "react-icons/fi";
import SomaneSelect from '../../components/SomaneSelect';
import useRouteBootstrap from '../../hooks/useRouteBootstrap';

export default function UtilisateurEntitePage() {
  const { data: routeData, consume: consumeRouteData } = useRouteBootstrap(['affiliations', 'users', 'entities']);
  const { security } = useUi();
  const canCreate = can(security, 'core.UtilisateurEntite', 'create');
  const canWrite = can(security, 'core.UtilisateurEntite', 'write');
  const canDelete = can(security, 'core.UtilisateurEntite', 'delete');
  const [affiliations, setAffiliations] = useState(() => routeData?.affiliations || []);
  const [utilisateurs, setUtilisateurs] = useState(() => routeData?.users || []);
  const [entites, setEntites] = useState(() => routeData?.entities || []);
  const [loading, setLoading] = useState(() => !routeData);
  const [error, setError] = useState(() => routeData?.coreDataError || null);
  const [showForm, setShowForm] = useState(false);
  const [editingAffiliation, setEditingAffiliation] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedAffiliation, setSelectedAffiliation] = useState(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEntite, setFilterEntite] = useState('');
  const [filterActif, setFilterActif] = useState('');
  const [selectedRows, setSelectedRows] = useState([]);

  // Chargement initial - COMME DANS ENTITÉS
  useEffect(() => {
    if (consumeRouteData()) {
      setAffiliations(routeData.affiliations);
      setUtilisateurs(routeData.users);
      setEntites(routeData.entities);
      setError(routeData.coreDataError || null);
      setLoading(false);
      return;
    }
    fetchAllData();
  }, [consumeRouteData, routeData]);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [affiliationsRes, utilisateursRes, entitesRes] = await Promise.all([
        apiClient.get('/utilisateurentites/'),
        apiClient.get('/users/'),
        apiClient.get('/entites/')
      ]);
      
      const extractData = (response) => {
        if (Array.isArray(response)) return response;
        if (response && Array.isArray(response.results)) return response.results;
        if (response && Array.isArray(response.data)) return response.data;
        return [];
      };
      
      setAffiliations(extractData(affiliationsRes));
      setUtilisateurs(extractData(utilisateursRes));
      setEntites(extractData(entitesRes));
      
    } catch (err) {
      console.error('Erreur lors du chargement des données:', err);
      setError('Erreur lors du chargement des données');
      setAffiliations([]);
      setUtilisateurs([]);
      setEntites([]);
    } finally {
      setLoading(false);
    }
  };

  // Filtrage et recherche - COMME DANS ENTITÉS
  const filteredAffiliations = useMemo(() => {
    return affiliations.filter(affiliation => {
      const matchesSearch = 
        (affiliation.utilisateur_details?.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (affiliation.utilisateur_details?.username || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (affiliation.entite_details?.raison_sociale || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesEntite = !filterEntite || 
        (affiliation.entite && affiliation.entite.id && affiliation.entite.id.toString() === filterEntite);
      
      const matchesActif = filterActif === '' || 
        affiliation.actif.toString() === filterActif;
      
      return matchesSearch && matchesEntite && matchesActif;
    });
  }, [affiliations, searchTerm, filterEntite, filterActif]);

  // Calculs pour la pagination - COMME DANS ENTITÉS
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentAffiliations = useMemo(() => 
    Array.isArray(filteredAffiliations) 
      ? filteredAffiliations.slice(indexOfFirstItem, indexOfLastItem) 
      : []
  , [filteredAffiliations, indexOfFirstItem, indexOfLastItem]);
  
  const totalPages = Math.ceil((Array.isArray(filteredAffiliations) ? filteredAffiliations.length : 0) / itemsPerPage);

  // Pagination - COMME DANS ENTITÉS
  const paginate = (pageNumber) => setCurrentPage(pageNumber);
  const nextPage = () => currentPage < totalPages && setCurrentPage(currentPage + 1);
  const prevPage = () => currentPage > 1 && setCurrentPage(currentPage - 1);

  // Gestion des sélections - COMME DANS ENTITÉS
  const toggleRowSelection = (id) => {
    setSelectedRows(prev => 
      prev.includes(id) 
        ? prev.filter(rowId => rowId !== id)
        : [...prev, id]
    );
  };

  const selectAllRows = () => {
    if (selectedRows.length === currentAffiliations.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(currentAffiliations.map(affiliation => affiliation.id));
    }
  };

  // Gestion des actions - COMME DANS ENTITÉS
  const handleNewAffiliation = () => {
    if (!canCreate) return;
    setEditingAffiliation(null);
    setShowForm(true);
  };

  const handleEdit = (affiliation) => {
    if (!canWrite) return;
    setEditingAffiliation(affiliation);
    setShowForm(true);
  };

  const handleDelete = async (affiliation) => {
    if (!canDelete) return;
    const utilisateurNom = affiliation.utilisateur?.email || affiliation.utilisateur?.username || 'Utilisateur';
    const entiteNom = affiliation.entite?.raison_sociale || 'Entité';
    
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer l'affiliation "${utilisateurNom} @ ${entiteNom}" ? Cette action est irréversible.`)) {
      try {
        await apiClient.delete(`/utilisateurentites/${affiliation.id}/`);
        fetchAllData();
      } catch (err) {
        setError('Erreur lors de la suppression');
        console.error('Error deleting affiliation:', err);
      }
    }
  };

  const handleToggleActif = async (affiliation) => {
    if (!canWrite) return;
    try {
      await apiClient.patch(`/utilisateurentites/${affiliation.id}/`, {
        actif: !affiliation.actif
      });
      fetchAllData();
    } catch (err) {
      setError('Erreur lors de la modification');
      console.error('Error toggling actif:', err);
    }
  };

  const handleSetDefault = async (affiliation) => {
    if (!canWrite) return;
    try {
      // Désactiver toutes les entités par défaut pour cet utilisateur
      const autresAffiliations = affiliations.filter(
        aff => aff.utilisateur.id === affiliation.utilisateur.id && aff.id !== affiliation.id
      );
      
      for (const aff of autresAffiliations) {
        await apiClient.patch(`/utilisateurentites/${aff.id}/`, {
          est_defaut: false
        });
      }
      
      // Définir celle-ci comme défaut
      await apiClient.patch(`/utilisateurentites/${affiliation.id}/`, {
        est_defaut: true
      });
      
      fetchAllData();
    } catch (err) {
      setError('Erreur lors de la modification');
      console.error('Error setting default:', err);
    }
  };

  const handleViewDetails = (affiliation) => {
    setSelectedAffiliation(affiliation);
    setShowDetailModal(true);
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingAffiliation(null);
    fetchAllData();
  };

  const handleRetry = () => {
    fetchAllData();
  };

  const resetFilters = () => {
    setSearchTerm('');
    setFilterEntite('');
    setFilterActif('');
    setCurrentPage(1);
  };

  // Statistiques - COMME DANS ENTITÉS (4 cartes)
  const stats = useMemo(() => ({
    total: affiliations.length,
    actives: affiliations.filter(a => a.actif).length,
    inactives: affiliations.filter(a => !a.actif).length,
    defaut: affiliations.filter(a => a.est_defaut).length,
  }), [affiliations]);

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
      {/* HEADER COMPACT COMME DANS ENTITÉS */}
      <div className="mb-6">
        {/* Ligne supérieure avec titre */}
       

        {/* Barre de recherche au centre COMME DANS ENTITÉS */}
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="relative flex items-center">
            <div className="relative flex-1">
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-24 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent text-sm w-80"
                placeholder="Rechercher une affiliation..."
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-20 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                >
                  <FiX size={14} />
                </button>
              )}
              
              {/* Bouton de filtre avec dropdown */}
              <div className="absolute right-1 top-1/2 transform -translate-y-1/2">
                <button
                  onClick={() => {}}
                  className="flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  <FiChevronDown size={12} />
                  <span>Filtre</span>
                </button>
              </div>
            </div>
            
            <button 
              onClick={handleRetry}
              className="ml-3 px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-all duration-300 flex items-center gap-1.5 text-sm"
            >
              <FiRefreshCw className={`${loading ? 'animate-spin' : ''}`} size={14} />
              <span>Actualiser</span>
            </button>
            
            {canCreate && (
              <button
                onClick={handleNewAffiliation}
                className="ml-2 px-3 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-violet-500 text-white hover:from-violet-700 hover:to-violet-600 transition-all duration-300 flex items-center gap-1.5 text-sm shadow"
              >
                <FiPlus size={14} />
                <span>Nouvelle Affiliation</span>
              </button>
            )}
          </div>
        </div>

        {/* Statistiques en ligne compactes COMME DANS ENTITÉS */}
        {/* Statistiques en ligne compactes - FORMAT IDENTIQUE AUX ENTITÉS ET PARTENAIRES */}
<div className="grid grid-cols-4 gap-2 mb-3">
  <div className="bg-white rounded-lg p-2 border border-gray-200 shadow-sm">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-600">Total:</span>
        <span className="text-sm font-bold text-violet-600">{stats.total}</span>
      </div>
      <div className="p-1 bg-violet-50 rounded">
        <FiUsers className="w-3 h-3 text-violet-600" />
      </div>
    </div>
  </div>
  <div className="bg-white rounded-lg p-2 border border-gray-200 shadow-sm">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-600">Actives:</span>
        <span className="text-sm font-bold text-green-600">{stats.actives}</span>
      </div>
      <div className="p-1 bg-green-50 rounded">
        <FiCheckCircle className="w-3 h-3 text-green-600" />
      </div>
    </div>
  </div>
  <div className="bg-white rounded-lg p-2 border border-gray-200 shadow-sm">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-600">Inactives:</span>
        <span className="text-sm font-bold text-red-600">{stats.inactives}</span>
      </div>
      <div className="p-1 bg-red-50 rounded">
        <FiXCircle className="w-3 h-3 text-red-600" />
      </div>
    </div>
  </div>
  <div className="bg-white rounded-lg p-2 border border-gray-200 shadow-sm">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-600">Par défaut:</span>
        <span className="text-sm font-bold text-purple-600">{stats.defaut}</span>
      </div>
      <div className="p-1 bg-purple-50 rounded">
        <FiStar className="w-3 h-3 text-purple-600" />
      </div>
    </div>
  </div>
</div>
        {/* Onglets */}
        <div className="flex border-b border-gray-200 mb-3">
          <button
            onClick={() => {
              setCurrentPage(1);
              setSelectedRows([]);
              resetFilters();
            }}
            className="px-4 py-1.5 text-xs font-medium border-b-2 border-violet-600 text-violet-600 transition-colors"
          >
            Toutes les affiliations
          </button>
        </div>
      </div>

      {/* Message d'erreur compact COMME DANS ENTITÉS */}
      {error && (
        <div className="mb-4">
          <div className="bg-gradient-to-r from-red-50 to-red-100 border-l-3 border-red-500 rounded-r-lg p-2 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1 bg-red-100 rounded">
                  <FiX className="w-3 h-3 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-red-900 text-xs">{error}</p>
                </div>
              </div>
              <button
                onClick={handleRetry}
                className="px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition-colors text-xs font-medium"
              >
                Réessayer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tableau Principal COMME DANS ENTITÉS */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {/* En-tête du tableau avec actions compact */}
        <div className="px-3 py-2 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selectedRows.length === currentAffiliations.length && currentAffiliations.length > 0}
                  onChange={selectAllRows}
                  className="w-3 h-3 text-violet-600 rounded focus:ring-violet-500 border-gray-300"
                />
                <span className="text-xs text-gray-700">
                  {selectedRows.length} sélectionné(s)
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button className="p-1 hover:bg-gray-100 rounded transition-colors text-gray-600">
                <FiDownload size={14} />
              </button>
              <button className="p-1 hover:bg-gray-100 rounded transition-colors text-gray-600">
                <FiUpload size={14} />
              </button>
              <SomaneSelect
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-gray-300 rounded px-1.5 py-0.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent"
              >
                <option value={5}>5 lignes</option>
                <option value={10}>10 lignes</option>
                <option value={20}>20 lignes</option>
                <option value={50}>50 lignes</option>
              </SomaneSelect>
            </div>
          </div>
        </div>

        {/* Tableau */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr className="bg-gradient-to-r from-gray-50 to-gray-100">
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">
                  <div className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={selectedRows.length === currentAffiliations.length && currentAffiliations.length > 0}
                      onChange={selectAllRows}
                      className="w-3 h-3 text-violet-600 rounded focus:ring-violet-500 border-gray-300"
                    />
                    ID
                  </div>
                </th>
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">
                  Utilisateur
                </th>
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">
                  Entité
                </th>
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">
                  Statut
                </th>
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">
                  Défaut
                </th>
                <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            
            <tbody className="divide-y divide-gray-200">
              {currentAffiliations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-12 h-12 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mb-2">
                        <FiUsers className="w-6 h-6 text-gray-400" />
                      </div>
                      <h3 className="text-sm font-semibold text-gray-900 mb-1">
                        {affiliations.length === 0 ? 'Aucune affiliation trouvée' : 'Aucun résultat'}
                      </h3>
                      <p className="text-gray-600 text-xs mb-3 max-w-md">
                        {affiliations.length === 0 
                          ? 'Commencez par créer votre première affiliation' 
                          : 'Essayez de modifier vos critères de recherche'}
                      </p>
                      {affiliations.length === 0 && canCreate && (
                        <button 
                          onClick={handleNewAffiliation}
                          className="px-3 py-1 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded hover:from-violet-700 hover:to-violet-600 transition-all duration-300 font-medium flex items-center gap-1 text-xs"
                        >
                          <FiPlus size={12} />
                          Créer affiliation
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                currentAffiliations.map((affiliation) => (
                  <tr 
                    key={affiliation.id}
                    className={`hover:bg-gradient-to-r hover:from-gray-50 hover:to-white transition-all duration-200 ${
                      selectedRows.includes(affiliation.id) ? 'bg-gradient-to-r from-violet-50 to-violet-25' : 'bg-white'
                    }`}
                  >
                    {/* ID avec checkbox */}
                    <td className="px-3 py-2 whitespace-nowrap border-r border-gray-200">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(affiliation.id)}
                          onChange={() => toggleRowSelection(affiliation.id)}
                          className="w-3 h-3 text-violet-600 rounded focus:ring-violet-500 border-gray-300"
                        />
                        <span className="px-1 py-0.5 bg-gray-100 text-gray-800 rounded text-xs font-medium font-mono">
                          #{affiliation.id}
                        </span>
                      </div>
                    </td>
                    
                    {/* Utilisateur */}
                    <td className="px-3 py-2 border-r border-gray-200">
                      <div>
                        <div className="text-xs font-semibold text-gray-900 truncate max-w-[150px]">
                          {affiliation.utilisateur_details?.email || '-'}
                        </div>
                        <div className="text-xs text-gray-500">
                          @{affiliation.utilisateur_details?.username || '-'}
                        </div>
                      </div>
                    </td>
                    
                    {/* Entité */}
                    <td className="px-3 py-2 border-r border-gray-200">
                      <div className="text-xs font-medium text-gray-900 truncate max-w-[150px]">
                        {affiliation.entite_details?.raison_sociale || '-'}
                      </div>
                      <div className="text-xs text-gray-500 truncate max-w-[150px]">
                        {affiliation.entite_details?.telephone || '-'}
                      </div>
                    </td>
                    
                    {/* Statut */}
                    <td className="px-3 py-2 border-r border-gray-200">
                      <div className="flex items-center">
                        <div className={`px-1.5 py-0.5 rounded flex items-center gap-1 ${
                          affiliation.actif
                            ? 'bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 border border-green-200' 
                            : 'bg-gradient-to-r from-red-50 to-pink-50 text-red-700 border border-red-200'
                        }`}>
                          {affiliation.actif ? (
                            <>
                              <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                              <span className="text-xs font-medium">Actif</span>
                            </>
                          ) : (
                            <>
                              <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                              <span className="text-xs font-medium">Inactif</span>
                            </>
                          )}
                        </div>
                      </div>
                    </td>
                    
                    {/* Défaut */}
                    <td className="px-3 py-2 border-r border-gray-200">
                      <div className="flex items-center justify-center">
                        {affiliation.est_defaut ? (
                          <div className="px-1.5 py-0.5 bg-gradient-to-r from-purple-50 to-purple-100 text-purple-700 rounded border border-purple-200 flex items-center gap-1">
                            <FiStar className="w-2.5 h-2.5" />
                            <span className="text-xs font-medium">Défaut</span>
                          </div>
                        ) : (
                          <span className="text-gray-400 text-xs">-</span>
                        )}
                      </div>
                    </td>
                    
                    {/* Actions */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleViewDetails(affiliation)}
                          className="p-1 bg-gradient-to-r from-gray-50 to-gray-100 text-gray-700 rounded hover:from-gray-100 hover:to-gray-200 transition-all duration-200 shadow-sm hover:shadow"
                          title="Voir détails"
                        >
                          <FiEye size={12} />
                        </button>
                        {canWrite && (
                          <button
                            onClick={() => handleToggleActif(affiliation)}
                            className={`p-1 rounded transition-all duration-200 shadow-sm hover:shadow ${
                              affiliation.actif
                                ? 'bg-gradient-to-r from-orange-50 to-orange-100 text-orange-700 hover:from-orange-100 hover:to-orange-200'
                                : 'bg-gradient-to-r from-green-50 to-green-100 text-green-700 hover:from-green-100 hover:to-green-200'
                            }`}
                            title={affiliation.actif ? 'Désactiver' : 'Activer'}
                          >
                            {affiliation.actif ? (
                              <FiToggleRight size={12} />
                            ) : (
                              <FiToggleLeft size={12} />
                            )}
                          </button>
                        )}
                        {canWrite && !affiliation.est_defaut && (
                          <button
                            onClick={() => handleSetDefault(affiliation)}
                            className="p-1 bg-gradient-to-r from-purple-50 to-purple-100 text-purple-700 rounded hover:from-purple-100 hover:to-purple-200 transition-all duration-200 shadow-sm hover:shadow"
                            title="Définir comme défaut"
                          >
                            <FiStar size={12} />
                          </button>
                        )}
                        {canWrite && (
                          <button
                            onClick={() => handleEdit(affiliation)}
                            className="p-1 bg-gradient-to-r from-violet-50 to-violet-100 text-violet-700 rounded hover:from-violet-100 hover:to-violet-200 transition-all duration-200 shadow-sm hover:shadow"
                            title="Modifier"
                          >
                            <FiEdit2 size={12} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(affiliation)}
                            className="p-1 bg-gradient-to-r from-red-50 to-red-100 text-red-700 rounded hover:from-red-100 hover:to-red-200 transition-all duration-200 shadow-sm hover:shadow"
                            title="Supprimer"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination compact COMME DANS ENTITÉS */}
        {currentAffiliations.length > 0 && (
          <div className="px-3 py-2 border-t border-gray-200 bg-gradient-to-r from-gray-50 to-white">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <span className="text-xs text-gray-700">
                    Page {currentPage} sur {totalPages}
                  </span>
                  <span className="text-gray-300">•</span>
                  <span className="text-xs text-gray-700">
                    {indexOfFirstItem + 1}-{Math.min(indexOfLastItem, filteredAffiliations.length)} sur {filteredAffiliations.length} affiliations
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={prevPage}
                  disabled={currentPage === 1}
                  className={`p-1 rounded border transition-all duration-200 ${
                    currentPage === 1
                      ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400 hover:shadow-sm'
                  }`}
                  title="Page précédente"
                >
                  <FiChevronLeft size={12} />
                </button>

                {/* Numéros de page */}
                <div className="flex items-center gap-0.5">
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
                        className={`min-w-[28px] h-7 rounded border text-xs font-medium transition-all duration-200 ${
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
                  className={`p-1 rounded border transition-all duration-200 ${
                    currentPage === totalPages
                      ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400 hover:shadow-sm'
                  }`}
                  title="Page suivante"
                >
                  <FiChevronRight size={12} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modaux */}
      {showForm && (
        <UtilisateurEntiteFormModal
          affiliation={editingAffiliation}
          utilisateurs={utilisateurs}
          entites={entites}
          onClose={() => {
            setShowForm(false);
            setEditingAffiliation(null);
          }}
          onSuccess={handleFormSuccess}
        />
      )}

      {showDetailModal && selectedAffiliation && (
        <UtilisateurEntiteDetailModal
          affiliation={selectedAffiliation}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedAffiliation(null);
          }}
        />
      )}
    </div>
  );
}

// MODAL DE DÉTAILS AFFILIATION - STYLE COMME ENTITÉS
function UtilisateurEntiteDetailModal({ affiliation, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-3 z-50 backdrop-blur-sm somane-overlay-backdrop">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl somane-modal-surface">
        {/* Header du modal */}
        <div className="sticky top-0 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded-t-lg p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-sm rounded">
                <FiUsers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold">Détails de l'Affiliation</h2>
                <p className="text-violet-100 text-xs mt-0.5">
                  {affiliation.utilisateur_details?.email} @ {affiliation.entite_details?.raison_sociale}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <RecordTraceabilityPanel model="utilisateurentite" recordId={affiliation.id} />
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
          {/* En-tête avec badges */}
          <div className="flex flex-col md:flex-row items-center md:items-start gap-4 mb-6">
            <div className="w-32 h-32 bg-gradient-to-br from-violet-100 to-violet-200 rounded-lg flex items-center justify-center overflow-hidden border-2 border-violet-300">
              <FiUsers className="w-16 h-16 text-violet-600" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h1 className="text-xl font-bold text-gray-900">
                {affiliation.utilisateur_details?.email} @ {affiliation.entite_details?.raison_sociale}
              </h1>
              <div className="flex flex-wrap gap-2 mt-3 justify-center md:justify-start">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                  affiliation.actif
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {affiliation.actif ? 'Active' : 'Inactive'}
                </span>
                {affiliation.est_defaut && (
                  <span className="inline-flex items-center px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-medium">
                    <FiStar className="w-3 h-3 mr-1" />
                    Entité par défaut
                  </span>
                )}
                <span className="inline-flex items-center px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                  <FiCalendar className="w-3 h-3 mr-1" />
                  {new Date(affiliation.date_creation).toLocaleDateString('fr-FR')}
                </span>
              </div>
            </div>
          </div>

          {/* Informations Générales */}
          <div className="bg-gradient-to-br from-gray-50 to-white rounded-lg p-4 border border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-1.5">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              Informations Générales
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Identifiant</p>
                <p className="text-sm text-gray-900 font-mono font-medium">#{affiliation.id}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Date de création</p>
                <p className="text-sm text-gray-900">
                  {affiliation.date_creation ? new Date(affiliation.date_creation).toLocaleDateString('fr-FR') : '-'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Dernière modification</p>
                <p className="text-sm text-gray-900">
                  {affiliation.date_modification 
                    ? new Date(affiliation.date_modification).toLocaleDateString('fr-FR')
                    : 'Jamais modifiée'}
                </p>
              </div>
            </div>
          </div>

          {/* Informations Utilisateur */}
          <div className="bg-gradient-to-br from-blue-50 to-white rounded-lg p-4 border border-blue-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-1.5">
              <div className="w-1 h-4 bg-gradient-to-b from-blue-600 to-blue-400 rounded"></div>
              Informations Utilisateur
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Email</p>
                <p className="text-sm text-gray-900 font-medium">{affiliation.utilisateur_details?.email || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Nom d'utilisateur</p>
                <p className="text-sm text-gray-900">@{affiliation.utilisateur_details?.username || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Nom complet</p>
                <p className="text-sm text-gray-900">
                  {affiliation.utilisateur_details?.first_name || ''} {affiliation.utilisateur_details?.last_name || ''}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Statut utilisateur</p>
                <div className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                  affiliation.utilisateur_details?.statut === 'actif'
                    ? 'bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 border border-green-200' 
                    : 'bg-gradient-to-r from-red-50 to-pink-50 text-red-700 border border-red-200'
                }`}>
                  {affiliation.utilisateur_details?.statut === 'actif' ? (
                    <>
                      <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                      <span className="text-xs font-medium">Actif</span>
                    </>
                  ) : (
                    <>
                      <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                      <span className="text-xs font-medium">Inactif</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Informations Entité */}
          <div className="bg-gradient-to-br from-purple-50 to-white rounded-lg p-4 border border-purple-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-1.5">
              <div className="w-1 h-4 bg-gradient-to-b from-purple-600 to-purple-400 rounded"></div>
              Informations Entité
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Raison Sociale</p>
                <p className="text-sm text-gray-900 font-medium">{affiliation.entite_details?.raison_sociale || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Téléphone</p>
                <p className="text-sm text-gray-900">{affiliation.entite_details?.telephone || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Email</p>
                <p className="text-sm text-gray-900">{affiliation.entite_details?.email || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Activité</p>
                <p className="text-sm text-gray-900">{affiliation.entite_details?.activite || '-'}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs font-medium text-gray-500 mb-1">Adresse</p>
                <p className="text-sm text-gray-900">{affiliation.entite_details?.adresse || '-'}</p>
              </div>
            </div>
          </div>

          {/* Paramètres de l'affiliation */}
          <div className="bg-gradient-to-br from-cyan-50 to-white rounded-lg p-4 border border-cyan-200">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-1.5">
              <div className="w-1 h-4 bg-gradient-to-b from-cyan-600 to-cyan-400 rounded"></div>
              Paramètres de l'affiliation
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Statut de l'affiliation</p>
                <div className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                  affiliation.actif
                    ? 'bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 border border-green-200' 
                    : 'bg-gradient-to-r from-red-50 to-pink-50 text-red-700 border border-red-200'
                }`}>
                  {affiliation.actif ? (
                    <>
                      <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                      <span className="text-xs font-medium">Active</span>
                    </>
                  ) : (
                    <>
                      <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                      <span className="text-xs font-medium">Inactive</span>
                    </>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Entité par défaut</p>
                <div className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                  affiliation.est_defaut
                    ? 'bg-gradient-to-r from-purple-50 to-purple-100 text-purple-700 border border-purple-200' 
                    : 'bg-gradient-to-r from-gray-50 to-gray-100 text-gray-700 border border-gray-200'
                }`}>
                  {affiliation.est_defaut ? (
                    <>
                      <FiStar className="w-3 h-3" />
                      <span className="text-xs font-medium">Entité par défaut</span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-medium">Non</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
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

// COMPOSANT MODAL AVEC FORMULAIRE COMPLET COMME ENTITÉS
function UtilisateurEntiteFormModal({ affiliation, utilisateurs, entites, onClose, onSuccess }) {
  // États pour le formulaire
  const [formData, setFormData] = useState({
    utilisateur: affiliation?.utilisateur?.id || affiliation?.utilisateur || '',
    entite: affiliation?.entite?.id || affiliation?.entite || '',
    est_defaut: affiliation?.est_defaut || false,
    actif: affiliation?.actif ?? true
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // ÉTATS POUR RECHERCHE DANS LES DROPDOWNS
  const [searchUtilisateur, setSearchUtilisateur] = useState('');
  const [searchEntite, setSearchEntite] = useState('');

  // S'assurer que les tableaux sont toujours des tableaux
  const utilisateursArray = Array.isArray(utilisateurs) ? utilisateurs : [];
  const entitesArray = Array.isArray(entites) ? entites : [];

  // Filtrer les listes avec la recherche
  const filteredUtilisateurs = utilisateursArray.filter(utilisateur =>
    (utilisateur.email || '').toLowerCase().includes(searchUtilisateur.toLowerCase()) ||
    (utilisateur.username || '').toLowerCase().includes(searchUtilisateur.toLowerCase()) ||
    (utilisateur.first_name || '').toLowerCase().includes(searchUtilisateur.toLowerCase()) ||
    (utilisateur.last_name || '').toLowerCase().includes(searchUtilisateur.toLowerCase())
  );

  const filteredEntites = entitesArray.filter(entite =>
    (entite.raison_sociale || '').toLowerCase().includes(searchEntite.toLowerCase()) ||
    (entite.email || '').toLowerCase().includes(searchEntite.toLowerCase()) ||
    (entite.telephone || '').toLowerCase().includes(searchEntite.toLowerCase())
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Validation
    if (!formData.utilisateur) {
      setError('L\'utilisateur est obligatoire');
      setLoading(false);
      return;
    }

    if (!formData.entite) {
      setError('L\'entité est obligatoire');
      setLoading(false);
      return;
    }

    try {
      const url = affiliation 
        ? `/utilisateurentites/${affiliation.id}/`
        : `/utilisateurentites/`;
      
      const method = affiliation ? 'PUT' : 'POST';

      console.log('📤 Sauvegarde affiliation:', { url, method, formData });

      const response = await apiClient.request(url, {
        method: method,
        body: JSON.stringify(formData),
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✅ Affiliation sauvegardée:', response);
      onSuccess();
    } catch (err) {
      console.error('❌ Erreur sauvegarde affiliation:', err);
      
      let errorMessage = 'Erreur lors de la sauvegarde';
      if (err.response?.data) {
        errorMessage = `Erreur ${err.response.status}: ${JSON.stringify(err.response.data)}`;
      } else if (err.message) {
        errorMessage = err.message;
      }
      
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

  // Composant réutilisable pour les dropdowns avec recherche - COMME DANS ENTITÉS
  const SearchableDropdown = ({ 
    label, 
    value, 
    onChange, 
    options, 
    searchValue,
    onSearchChange,
    placeholder,
    required = false,
    disabled = false,
    icon: Icon,
    getOptionLabel = (option) => option,
    getOptionValue = (option) => option,
    renderOption = (option) => getOptionLabel(option)
  }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const inputRef = useRef(null);

    const filteredOptions = options.filter(option =>
      getOptionLabel(option).toLowerCase().includes(searchValue.toLowerCase())
    );

    const selectedOption = options.find(opt => getOptionValue(opt) === value);

    useEffect(() => {
      const handleMouseDown = (event) => {
        if (!dropdownRef.current?.contains(event.target)) {
          setIsOpen(false);
          onSearchChange('');
        }
      };

      document.addEventListener('mousedown', handleMouseDown, true);
      
      return () => {
        document.removeEventListener('mousedown', handleMouseDown, true);
      };
    }, [onSearchChange]);

    const handleToggle = () => {
      if (!disabled) {
        setIsOpen(!isOpen);
        if (!isOpen) {
          setTimeout(() => {
            inputRef.current?.focus();
          }, 0);
        } else {
          onSearchChange('');
        }
      }
    };

    const handleInputMouseDown = (e) => {
      e.stopPropagation();
    };

    const handleInputFocus = (e) => {
      e.stopPropagation();
    };

    const handleInputClick = (e) => {
      e.stopPropagation();
    };

    const handleOptionClick = (optionValue) => {
      onChange(optionValue);
      setIsOpen(false);
      onSearchChange('');
    };

    return (
      <div className="relative" ref={dropdownRef}>
        {label && (
          <label className="block text-xs font-medium text-gray-700 mb-1">
            {label} {required && <span className="text-red-500">*</span>}
          </label>
        )}
        
        {/* Bouton d'ouverture du dropdown */}
        <button
          type="button"
          onClick={handleToggle}
          onMouseDown={(e) => e.preventDefault()}
          disabled={disabled}
          className={`w-full text-left border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent transition-all text-sm ${
            disabled 
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
              : 'bg-white hover:border-gray-400'
          } ${isOpen ? 'ring-1 ring-violet-500 border-violet-500' : ''}`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {Icon && <Icon className="text-gray-400" size={16} />}
              {selectedOption ? (
                <span className="text-gray-900 font-medium truncate">{getOptionLabel(selectedOption)}</span>
              ) : (
                <span className="text-gray-500 truncate">{placeholder || `Sélectionnez...`}</span>
              )}
            </div>
            <svg className={`h-4 w-4 text-gray-400 transition-transform ${isOpen ? 'transform rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </button>

        {/* Dropdown avec recherche */}
        {isOpen && (
          <div 
            className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-56 overflow-hidden"
            onMouseDown={handleInputMouseDown}
          >
            {/* Barre de recherche */}
            <div className="p-2 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-gray-100">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onMouseDown={handleInputMouseDown}
                  onClick={handleInputClick}
                  onFocus={handleInputFocus}
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent text-sm bg-white"
                  placeholder={`Rechercher...`}
                  autoFocus
                />
              </div>
              <p className="text-xs text-gray-500 mt-1 px-1">
                {filteredOptions.length} résultat(s) trouvé(s)
              </p>
            </div>
            
            {/* Liste des options */}
            <div className="max-h-44 overflow-y-auto">
              {filteredOptions.length === 0 ? (
                <div className="p-4 text-center">
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <FiSearch className="text-gray-400" />
                  </div>
                  <p className="text-gray-500 text-xs">Aucun résultat trouvé</p>
                </div>
              ) : (
                filteredOptions.map((option, index) => (
                  <div
                    key={index}
                    className={`px-3 py-2 cursor-pointer hover:bg-violet-50 text-sm border-b border-gray-100 last:border-b-0 transition-colors ${
                      value === getOptionValue(option) ? 'bg-gradient-to-r from-violet-50 to-violet-100 text-violet-700 font-medium' : 'text-gray-700'
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={() => handleOptionClick(getOptionValue(option))}
                  >
                    {renderOption(option)}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Affichage de la valeur sélectionnée */}
        {selectedOption && !isOpen && (
          <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
            <FiCheck size={12} />
            Sélectionné: <span className="font-medium truncate">{getOptionLabel(selectedOption)}</span>
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-3 z-50 backdrop-blur-sm somane-overlay-backdrop">
      <div className="bg-white rounded-lg w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-xl somane-modal-surface">
        {/* Header du modal avec gradient - COMPACT COMME DANS ENTITÉS */}
        <div className="sticky top-0 bg-gradient-to-r from-violet-600 to-violet-500 text-white rounded-t-lg p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-sm rounded">
                <FiUsers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold">
                  {affiliation ? 'Modifier l\'affiliation' : 'Nouvelle Affiliation'}
                </h2>
                {!affiliation && (
                  <p className="text-violet-100 text-xs mt-0.5">
                    Créez une nouvelle affiliation utilisateur-entité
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
              <span className="text-red-800 text-xs font-medium whitespace-pre-line">{error}</span>
            </div>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Section 1: Sélection (ORDRE CORRECT COMME ENTITÉS) */}
          <div className="bg-gradient-to-br from-gray-50 to-white rounded-lg p-3 border border-gray-200">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-4 bg-gradient-to-b from-violet-600 to-violet-400 rounded"></div>
              <h3 className="text-sm font-semibold text-gray-900">Sélection</h3>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Utilisateur avec recherche */}
              <div>
                <SearchableDropdown
                  label="Utilisateur"
                  value={formData.utilisateur}
                  onChange={(value) => handleChange('utilisateur', value)}
                  options={utilisateursArray}
                  searchValue={searchUtilisateur}
                  onSearchChange={setSearchUtilisateur}
                  placeholder="Sélectionnez un utilisateur"
                  required={true}
                  icon={FiUser}
                  getOptionLabel={(utilisateur) => `${utilisateur.email} (@${utilisateur.username})`}
                  getOptionValue={(utilisateur) => utilisateur.id}
                />
              </div>

              {/* Entité avec recherche */}
              <div>
                <SearchableDropdown
                  label="Entité"
                  value={formData.entite}
                  onChange={(value) => handleChange('entite', value)}
                  options={entitesArray}
                  searchValue={searchEntite}
                  onSearchChange={setSearchEntite}
                  placeholder="Sélectionnez une entité"
                  required={true}
                  icon={FiBriefcase}
                  getOptionLabel={(entite) => `${entite.raison_sociale}`}
                  getOptionValue={(entite) => entite.id}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Paramètres */}
          <div className="bg-gradient-to-br from-purple-50 to-white rounded-lg p-3 border border-purple-100">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-4 bg-gradient-to-b from-purple-600 to-purple-400 rounded"></div>
              <h3 className="text-sm font-semibold text-gray-900">Paramètres</h3>
            </div>
            
            <div className="space-y-3">
              <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-gray-300 hover:border-violet-300 transition-colors cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.actif}
                  onChange={(e) => handleChange('actif', e.target.checked)}
                  className="w-4 h-4 text-violet-600 border-gray-300 rounded focus:ring-violet-500"
                />
                <div>
                  <span className="text-sm font-medium text-gray-900">
                    Affiliation active
                  </span>
                  <p className="text-xs text-gray-500 mt-0.5">
                    L'utilisateur pourra accéder à cette entité
                  </p>
                </div>
              </label>
              
              <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-gray-300 hover:border-violet-300 transition-colors cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.est_defaut}
                  onChange={(e) => handleChange('est_defaut', e.target.checked)}
                  className="w-4 h-4 text-violet-600 border-gray-300 rounded focus:ring-violet-500"
                />
                <div>
                  <span className="text-sm font-medium text-gray-900">
                    Entité par défaut
                  </span>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Cette entité sera sélectionnée par défaut pour cet utilisateur
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Aperçu */}
          <div className="bg-gradient-to-br from-blue-50 to-white rounded-lg p-3 border border-blue-100">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-4 bg-gradient-to-b from-blue-600 to-blue-400 rounded"></div>
              <h3 className="text-sm font-semibold text-gray-900">Aperçu de l'affiliation</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white rounded-lg p-2 border border-gray-200">
                <div className="text-xs font-semibold text-gray-500 uppercase mb-1">Utilisateur</div>
                <div className="text-xs font-medium text-gray-900 truncate">
                  {formData.utilisateur ? 
                    utilisateursArray.find(u => u.id == formData.utilisateur)?.email || 
                    `Utilisateur #${formData.utilisateur}`
                    : 'Non défini'}
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-gray-200">
                <div className="text-xs font-semibold text-gray-500 uppercase mb-1">Entité</div>
                <div className="text-xs font-medium text-gray-900 truncate">
                  {formData.entite ? 
                    entitesArray.find(e => e.id === formData.entite)?.raison_sociale || 
                    `Entité #${formData.entite}`
                    : 'Non défini'}
                </div>
              </div>
            </div>
          </div>
          
          {/* Boutons d'action - COMME DANS ENTITÉS */}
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
                  <span>{affiliation ? 'Mettre à jour' : 'Créer l\'affiliation'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
