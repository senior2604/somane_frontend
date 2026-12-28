import { apiClient } from '../../services/apiClient';
import { businessCacheKey } from '../../services/businessCacheScope';

export function parsePartnerResponse(response) {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.data)) return response.data;
  if (Array.isArray(response.results)) return response.results;
  if (Array.isArray(response.partenaires)) return response.partenaires;
  if (Array.isArray(response.data?.results)) return response.data.results;
  return [];
}

export function buildPartnerPayload(formData) {
  return {
    nom: formData.nom?.trim() || '',
    type_partenaire: formData.type_partenaire,
    email: formData.email?.trim() || '',
    telephone: formData.telephone?.trim() || '',
    mobile: formData.mobile?.trim() || '',
    adresse: formData.adresse?.trim() || '',
    complement_adresse: formData.complement_adresse?.trim() || '',
    statut: formData.statut,
    is_company: formData.is_company,
    pays: formData.pays ? parseInt(formData.pays, 10) : null,
    region: formData.region ? parseInt(formData.region, 10) : null,
    ville: formData.ville ? parseInt(formData.ville, 10) : null,
    code_postal: formData.code_postal?.trim() || '',
    site_web: formData.site_web?.trim() || '',
    notes: formData.notes?.trim() || '',
    numero_fiscal: formData.numero_fiscal?.trim() || '',
    numero_compte_comptable: formData.numero_compte_comptable?.trim() || '',
    vat: formData.vat?.trim() || '',
    registre_commerce: formData.registre_commerce?.trim() || '',
    securite_sociale: formData.securite_sociale?.trim() || '',
    ville_legacy: formData.ville_legacy?.trim() || null,
    region_legacy: formData.region_legacy?.trim() || null,
    custom_fields: Object.fromEntries(Object.entries(formData).filter(([name]) => name.startsWith('x_'))),
  };
}

function partnerFromResponse(response, fallback = {}) {
  const saved = response?.partenaire || response?.data?.partenaire || response?.data || response;
  return { ...fallback, ...(saved && typeof saved === 'object' ? saved : {}) };
}

export const partnersAdapter = Object.freeze({
  async list({ entityId } = {}) {
    const partners = parsePartnerResponse(await apiClient.get('/partenaires/')).map((partner) => ({
      ...partner,
      nom: partner.nom || partner.raison_sociale || partner.name || '',
    }));
    return partners.filter((partner) => (
      !entityId
      || !partner.company
      || String(partner.company?.id ?? partner.company) === String(entityId)
    ));
  },
  async get(id) {
    return apiClient.get(`/partenaires/${id}/`);
  },
  async create(formData) {
    const partner = partnerFromResponse(await apiClient.post('/partenaires/', buildPartnerPayload(formData)), formData);
    if (!(partner.id || partner.pk)) throw new Error('La réponse du serveur ne contient pas l’identifiant du partenaire créé.');
    return partner;
  },
  async update(id, payload) {
    return apiClient.put(`/partenaires/${id}/`, payload);
  },
  async remove(id) {
    return apiClient.delete(`/partenaires/${id}/`);
  },
  async listUnlinkedUsers() {
    return parsePartnerResponse(await apiClient.get('/users/')).filter((user) => !user.partner_id && !user.partner_details);
  },
  async createFromUser(userId, payload) {
    return apiClient.post(`/users/${userId}/create-partenaire/`, payload);
  },
  async listGroups() {
    return parsePartnerResponse(await apiClient.get('/groupes/'));
  },
  async createUserFromPartner(payload) {
    return apiClient.post('/users/create-from-partenaire/', payload);
  },
  async listCountries() {
    return parsePartnerResponse(await apiClient.get('/pays/'));
  },
  async listRegions(countryId) {
    return parsePartnerResponse(await apiClient.get(`/subdivisions/?pays=${countryId}`));
  },
  async listCities(regionId) {
    return parsePartnerResponse(await apiClient.get(`/villes/?subdivision=${regionId}`));
  },
});

export const partnersListQueryOptions = (entityId) => ({
  queryKey: [businessCacheKey('core.partners:list', entityId)],
  queryFn: () => partnersAdapter.list({ entityId }),
  staleTime: 30_000,
});

export const partnerCreateUsersQueryOptions = (entityId) => ({
  queryKey: [businessCacheKey('core.partners:unlinked-users', entityId)],
  queryFn: () => partnersAdapter.listUnlinkedUsers(),
  staleTime: 30_000,
});

export const partnerDetailQueryOptions = (entityId, id) => ({
  queryKey: [businessCacheKey('core.partners:detail', entityId, { id })],
  queryFn: () => partnersAdapter.get(id),
  staleTime: 30_000,
});

export const partnerGroupsQueryOptions = (entityId) => ({
  queryKey: [businessCacheKey('core.partners:groups', entityId)],
  queryFn: async () => {
    try {
      return await partnersAdapter.listGroups();
    } catch {
      return [];
    }
  },
  staleTime: 30_000,
});
