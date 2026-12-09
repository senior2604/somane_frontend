// C:\python\django\somane_frontend\src\stores\comptabilite\groupStore.js

import { create } from 'zustand';
import axiosInstance from '../../config/axiosInstance';
import { ENDPOINTS } from '../../config/api';
import { registerBusinessCacheClearer } from '../../services/businessCacheScope';
import { fetchResourceRows } from '../../services/resolveDataPlan';

const useGroupStore = create((set, get) => ({
  // État
  groups: [],
  currentGroup: null,
  loading: false,
  error: null,
  filters: {
    framework: null,
    parent: null,
  },

  hydrateGroups: (groups) => set({
    groups: Array.isArray(groups) ? groups : [],
    loading: false,
    error: null,
  }),

  // Actions
  fetchGroups: async (params = {}) => {
    set({ loading: true, error: null });
    try {
      const groups = await fetchResourceRows('accounting.account-groups', { params });
      set({
        groups,
        loading: false,
      });
      return groups;
    } catch (error) {
      set({
        error: error.response?.data?.detail || 'Erreur lors du chargement des classes',
        loading: false,
      });
      throw error;
    }
  },

  fetchGroupById: async (id) => {
    set({ loading: true, error: null });
    try {
      // ✅ CORRIGÉ : pas de / avant ${id} pour éviter le double slash
      const response = await axiosInstance.get(`${ENDPOINTS.COMPTA.GROUPS}${id}/`);
      set({ currentGroup: response.data, loading: false });
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.detail || 'Erreur lors du chargement de la classe',
        loading: false,
      });
      throw error;
    }
  },

  fetchGroupsByFramework: async (frameworkId) => {
    return get().fetchGroups({ framework: frameworkId });
  },

  createGroup: async (data) => {
    set({ loading: true, error: null });
    try {
      const response = await axiosInstance.post(ENDPOINTS.COMPTA.GROUPS, data);
      set((state) => ({
        groups: [...state.groups, response.data],
        loading: false,
      }));
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.detail || 'Erreur lors de la création de la classe',
        loading: false,
      });
      throw error;
    }
  },

  updateGroup: async (id, data) => {
    set({ loading: true, error: null });
    try {
      // ✅ CORRIGÉ : pas de / avant ${id} pour éviter le double slash
      const response = await axiosInstance.put(`${ENDPOINTS.COMPTA.GROUPS}${id}/`, data);
      set((state) => ({
        groups: state.groups.map((g) => (g.id === id ? response.data : g)),
        currentGroup: state.currentGroup?.id === id ? response.data : state.currentGroup,
        loading: false,
      }));
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.detail || 'Erreur lors de la modification de la classe',
        loading: false,
      });
      throw error;
    }
  },

  deleteGroup: async (id) => {
    set({ loading: true, error: null });
    try {
      // ✅ CORRIGÉ : pas de / avant ${id} pour éviter le double slash
      await axiosInstance.delete(`${ENDPOINTS.COMPTA.GROUPS}${id}/`);
      set((state) => ({
        groups: state.groups.filter((g) => g.id !== id),
        loading: false,
      }));
    } catch (error) {
      set({
        error: error.response?.data?.detail || 'Erreur lors de la suppression de la classe',
        loading: false,
      });
      throw error;
    }
  },

  setFilters: (filters) => set({ filters }),
  clearError: () => set({ error: null }),
  reset: () => set({
    groups: [], currentGroup: null, loading: false, error: null,
    filters: { framework: null, parent: null },
  }),
}));

registerBusinessCacheClearer(() => useGroupStore.getState().reset());

export default useGroupStore;
