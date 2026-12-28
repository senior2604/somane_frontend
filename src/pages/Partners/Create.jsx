// C:\python\django\somane_frontend\src\pages\Partners\Create.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FiPlus,
  FiSettings,
  FiCopy,
  FiRotateCcw,
  FiUploadCloud,
  FiX,
  FiCheck,
  FiAlertCircle,
  FiBriefcase,
  FiInfo,
} from 'react-icons/fi';
import { partnerCreateUsersQueryOptions, partnersAdapter } from '../../entities/partners/partners.adapter';
import { useEntity } from '../../context/EntityContext';
import { useUi } from '../../context/UiContext';
import { useLanguage } from '../../context/LanguageContext';
import UnifiedFormPage from '../../components/UnifiedFormPage';
import { RecordTraceabilityContent } from '../../components/RecordTraceabilityPanel';
import {
  INITIAL_FORM,
  PARTNER_TYPES,
  PartnerForm,
  createPartnerRecord,
  Tooltip,
  buildPartnerPayload,
  getPartnerFieldDefaults,
  getRequiredPartnerCustomFields,
  validatePartnerForm,
  validateRequiredPartnerCustomFields,
  partnerToForm,
} from './PartnerShared';
import SomaneSelect from '../../components/SomaneSelect';

const normalizeSavedPartner = (payload, fallback = {}) => {
  const data = payload?.data ?? payload ?? {};
  return {
    ...fallback,
    ...(data && typeof data === 'object' ? data : {}),
  };
};

const getPartnerReturnLabel = (partner) => (
  partner?.nom ||
  partner?.name ||
  partner?.display_name ||
  partner?.email ||
  ''
);

const buildPartnerReturnState = (locationState, partner) => {
  const label = getPartnerReturnLabel(partner);
  const returnTo = locationState?.returnTo || '';

  return {
    ...(locationState || {}),
    createdRecord: partner,
    created_record: partner,
    selectedRecord: partner,
    updatedRecord: partner,
    returnField: locationState?.returnField || locationState?.selectedField || 'partner',
    selectedField: locationState?.selectedField || locationState?.returnField || 'partner',
    returnLineId: locationState?.returnLineId ?? locationState?.lineId ?? null,
    lineId: locationState?.lineId ?? locationState?.returnLineId ?? null,
    returnQuery: locationState?.returnQuery || locationState?.suggestedValue || label,
    suggestedValue: locationState?.suggestedValue || locationState?.returnQuery || label,
    restorePieceDraft: locationState?.restorePieceDraft ?? returnTo.includes('/pieces'),
    restorePaymentDraft: locationState?.restorePaymentDraft ?? (returnTo.includes('/payement') || returnTo.includes('/paiement')),
  };
};

const buildPartnerCancelReturnState = (locationState) => {
  const returnTo = locationState?.returnTo || '';

  return {
    ...(locationState || {}),
    restorePieceDraft: locationState?.restorePieceDraft ?? returnTo.includes('/pieces'),
    restorePaymentDraft: locationState?.restorePaymentDraft ?? (returnTo.includes('/payement') || returnTo.includes('/paiement')),
  };
};

// ==========================================
// COMPOSANT PRINCIPAL
// ==========================================
export default function PartnerCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeEntity } = useEntity();
  const { configuration } = useUi();
  const { t } = useLanguage();
  const requiredCustomFields = getRequiredPartnerCustomFields(configuration);
  const partnerFieldDefaults = getPartnerFieldDefaults(configuration);

  const [formData, setFormData] = useState(() => {
    const duplicate = location.state?.duplicatePartner;
    if (!duplicate) return INITIAL_FORM;
    const copied = partnerToForm(duplicate);
    return { ...INITIAL_FORM, ...copied, nom: `${copied.nom || 'Partenaire'} (copie)` };
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [activeTab, setActiveTab] = useState('fiche');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const usersQuery = useQuery({
    ...partnerCreateUsersQueryOptions(activeEntity?.id),
    enabled: Boolean(activeEntity?.id),
  });
  const users = usersQuery.data || [];
  const displayError = error || usersQuery.error?.response?.data?.detail || usersQuery.error?.message || null;
  const [selectedUserId, setSelectedUserId] = useState(location.state?.userId ? String(location.state.userId) : '');
  const [showTraceabilityPanel, setShowTraceabilityPanel] = useState(() => (
    typeof window !== 'undefined' && window.innerWidth >= 1160
  ));

  const selectedUser = users.find((user) => String(user.id) === String(selectedUserId)) || null;

  const actionsMenuRef = useRef(null);
  const defaultsAppliedRef = useRef(false);

  useEffect(() => {
    if (defaultsAppliedRef.current) return;
    const hasPartnerFormMetadata = Object.values(configuration?.actions || {}).some(
      (action) => action.model === 'core.Partenaire' && Array.isArray(action.fields),
    );
    if (!hasPartnerFormMetadata) return;
    if (hasUnsavedChanges) return;
    defaultsAppliedRef.current = true;
    setFormData((current) => {
      const next = { ...current };
      Object.entries(partnerFieldDefaults).forEach(([name, value]) => {
        next[name] = value;
      });
      return next;
    });
  }, [configuration, partnerFieldDefaults, hasUnsavedChanges]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target)) {
        setShowActionsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const markAsModified = () => {
    if (!hasUnsavedChanges) setHasUnsavedChanges(true);
  };

  const updateForm = (updater) => {
    setFormData(prev => (typeof updater === 'function' ? updater(prev) : updater));
    markAsModified();
  };

  const isReady = Object.keys(selectedUser
    ? {
        ...(!formData.type_partenaire ? { type_partenaire: true } : {}),
        ...validateRequiredPartnerCustomFields(formData, requiredCustomFields),
      }
    : validatePartnerForm(formData, requiredCustomFields)).length === 0;

  const submit = async (silent = false) => {
    const errors = selectedUser
      ? {
          ...(!formData.type_partenaire ? { type_partenaire: 'Le type est obligatoire.' } : {}),
          ...validateRequiredPartnerCustomFields(formData, requiredCustomFields),
        }
      : validatePartnerForm(formData, requiredCustomFields);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(selectedUser ? 'Le type de partenaire est obligatoire.' : 'Champs obligatoires manquants : nom, type, email, téléphone, pays, région, ville et adresse sont requis.');
      return false;
    }

    if (!activeEntity) {
      setError('Vous devez sélectionner une entité.');
      return false;
    }

    setLoading(true);
    if (!silent) setError(null);
    setSuccess(null);

    try {
      let savedPartner;
      if (selectedUser) {
        const response = await partnersAdapter.createFromUser(selectedUser.id, {
            type_partenaire: formData.type_partenaire,
            numero_compte_comptable: formData.numero_compte_comptable?.trim() || '',
            custom_fields: buildPartnerPayload(formData).custom_fields,
        });
        savedPartner = normalizeSavedPartner(response?.partenaire || response, formData);
      } else {
        savedPartner = await createPartnerRecord(formData);
      }
      setHasUnsavedChanges(false);
      if (!silent) {
        setSuccess('Partenaire créé avec succès !');
        navigateAfterSave(savedPartner);
      }
      return savedPartner;
    } catch (err) {
      const customErrors = err?.data?.custom_fields;
      if (customErrors && typeof customErrors === 'object') {
        setFieldErrors((current) => ({ ...current, ...customErrors }));
        setError('Vérifie les champs personnalisés signalés dans le formulaire.');
      } else {
        setError(err?.data?.detail || err?.message || 'Erreur lors de la création du partenaire.');
      }
      return false;
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ ...INITIAL_FORM, ...partnerFieldDefaults });
    setSelectedUserId('');
    setFieldErrors({});
    setActiveTab('fiche');
    setError(null);
    setSuccess(null);
    setHasUnsavedChanges(false);
  };

  const handleNewPartner = () => {
    if (hasUnsavedChanges) {
      setShowConfirmDialog(true);
    } else {
      resetForm();
    }
  };

  const handleGoToList = () => {
    if (hasUnsavedChanges) {
      setShowConfirmDialog(true);
    } else {
      handleClose();
    }
  };

  const handleDiscardChanges = () => {
    setShowConfirmDialog(true);
  };

  const confirmDiscardChanges = () => {
    resetForm();
    setShowConfirmDialog(false);
    handleClose();
  };

  const navigateAfterSave = (savedPartner) => {
    if (location.state?.returnTo) {
      navigate(location.state.returnTo, {
        replace: true,
        state: buildPartnerReturnState(location.state, savedPartner),
      });
      return;
    }

    navigate(savedPartner?.id ? `../${savedPartner.id}` : '..');
  };

  const handleClose = () => {
    if (location.state?.returnTo) {
      navigate(location.state.returnTo, {
        replace: true,
        state: buildPartnerCancelReturnState(location.state),
      });
      return;
    }

    navigate('..');
  };

  const handleDuplicate = () => {
    setSuccess('Duplication à implémenter');
    setShowActionsMenu(false);
  };

  const handleReset = () => {
    resetForm();
    setShowActionsMenu(false);
  };

  const typeLabel = PARTNER_TYPES.find(t => t.value === formData.type_partenaire)?.label || formData.type_partenaire;

  const actionsMenu = (
    <div className="relative" ref={actionsMenuRef}>
      <button type="button" onClick={() => setShowActionsMenu((open) => !open)} aria-label={t('Actions')} title={t('Actions')} className="somane-form-actions-trigger flex h-8 items-center gap-1 border border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
        <FiSettings size={16} aria-hidden="true" />
      </button>
      {showActionsMenu && <div className="absolute right-0 z-50 mt-1 w-48 border border-gray-300 bg-white shadow-lg">
        <button type="button" onClick={handleDuplicate} className="flex w-full items-center gap-2 border-b border-gray-100 px-3 py-2 text-left text-xs hover:bg-gray-50"><FiCopy size={12} />{t('Dupliquer un partenaire')}</button>
        <button type="button" onClick={handleReset} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-gray-50"><FiRotateCcw size={12} />{t('Réinitialiser')}</button>
      </div>}
    </div>
  );

  const process = (
    <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <span className={`shrink-0 border px-3 py-2 text-xs font-medium ${isReady ? 'border-green-300 bg-green-50 text-green-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>{t(isReady ? 'Prêt à enregistrer' : 'Incomplet')}</span>
        {!isReady && <span className="flex min-w-0 items-center gap-1 text-xs text-amber-700"><FiInfo size={14} />{t('Complétez l’identité, le contact et la localisation')}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-2 text-xs">
        <span className={`border px-3 py-2 ${formData.statut ? 'border-green-300 bg-green-100 text-green-700' : 'border-gray-300 bg-gray-100 text-gray-500'}`}>{t('Actif')}</span>
        <span className={`border px-3 py-2 ${!formData.statut ? 'border-red-300 bg-red-100 text-red-700' : 'border-gray-300 bg-gray-100 text-gray-500'}`}>{t('Inactif')}</span>
      </div>
    </div>
  );

  const traceabilityContent = (
    <RecordTraceabilityContent
      rows={[]}
      entityLabel={t('ce partenaire')}
      emptyDescription={t('Enregistrez ce partenaire pour commencer son historique.')}
    />
  );

  if (!activeEntity) {
    return (
      <div className="min-h-screen bg-gray-50 p-2 md:p-3">
        <div className="mx-auto w-full bg-white border border-gray-300">
          <div className="border-b border-gray-300 px-4 py-3">
            <div className="text-lg font-bold text-gray-900">Créer un partenaire</div>
          </div>
          <div className="p-8">
            <div className="bg-yellow-50 border border-yellow-200 rounded p-6 text-center">
              <FiAlertCircle className="text-yellow-600 mx-auto mb-3" size={32} />
              <p className="text-yellow-800 font-medium text-lg mb-3">Aucune entité sélectionnée</p>
              <p className="text-sm text-gray-600 mb-4">
                Vous devez sélectionner une entité pour créer un partenaire.
              </p>
              <p className="text-xs text-gray-500">
                Cliquez sur l'icône <FiBriefcase className="inline text-purple-600 mx-1" size={14} />
                en haut à droite pour choisir une entité.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <UnifiedFormPage
      title={t('Partenaires')}
      recordLabel={t('Nouveau partenaire')}
      recordStatus="new"
      pageLabel={t('Création partenaire')}
      mode="create"
      fallbackPath="/partners"
      pullToHeader={0}
      primaryAction={{ label: t('Nouveau'), onClick: handleNewPartner }}
      actionsMenu={actionsMenu}
      onSave={() => submit(false)}
      saving={loading}
      saveLabel={t('Enregistrer')}
      hasUnsavedChanges={hasUnsavedChanges}
      rememberForm={false}
      process={process}
      headerActions={[{
        id: 'traceability',
        label: t('Traçabilité'),
        icon: <FiInfo size={13} />,
        onClick: () => setShowTraceabilityPanel((open) => !open),
        className: showTraceabilityPanel ? 'border-purple-300 bg-purple-50 text-purple-700' : '',
      }]}
      traceability={{
        open: showTraceabilityPanel,
        onOpen: () => setShowTraceabilityPanel(true),
        onClose: () => setShowTraceabilityPanel(false),
        title: t('Traçabilité'),
        content: traceabilityContent,
        headerToggle: true,
      }}
      feedback={displayError ? { type: 'error', message: t(displayError) } : success ? { type: 'success', message: t(success) } : null}
      onDismissFeedback={() => { setError(null); setSuccess(null); }}
    >
    <div className="min-h-full bg-gray-50">
      <div className="mx-auto w-full bg-white border border-gray-300">

        {/* En-tête ligne 1 */}
        <div className="hidden border-b border-gray-300 px-4 py-1.5">
          <div className="flex items-start justify-between mb-1">
            <div className="flex items-start gap-3">
              <Tooltip text="Réinitialiser le formulaire">
                <button
                  onClick={handleNewPartner}
                  className="h-9 px-4 bg-purple-600 text-white text-sm hover:bg-purple-700 hover:scale-105 hover:shadow-md active:scale-95 transition-all duration-200 flex items-center justify-center font-medium border-0"
                  style={{ minWidth: '100px' }}
                >
                  <FiPlus size={16} className="mr-1" />
                  <span>Nouveau</span>
                </button>
              </Tooltip>
              <div className="flex flex-col h-9 justify-center">
                <div
                  className="text-lg font-bold text-gray-900 cursor-pointer hover:text-purple-600 hover:scale-105 transition-all duration-200"
                  onClick={handleGoToList}
                >
                  Partenaires
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="px-2 py-0.5 text-xs font-medium bg-yellow-100 text-yellow-800">
                    Nouveau partenaire
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Tooltip text="Menu des actions">
                  <button
                    onClick={() => setShowActionsMenu(!showActionsMenu)}
                    className="h-8 px-3 border border-gray-300 text-gray-700 text-xs hover:bg-gray-50 hover:scale-105 hover:shadow-md active:scale-95 transition-all duration-200 flex items-center gap-1"
                  >
                    <FiSettings size={12} /><span>Actions</span>
                  </button>
                </Tooltip>
                {showActionsMenu && (
                  <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-300 shadow-lg rounded-sm z-50">
                    <button onClick={handleDuplicate} className="w-full px-3 py-2 text-xs text-left hover:bg-gray-50 hover:pl-4 transition-all duration-200 flex items-center gap-2 border-b border-gray-100">
                      <FiCopy size={12} /> Dupliquer un partenaire
                    </button>
                    <button onClick={handleReset} className="w-full px-3 py-2 text-xs text-left hover:bg-gray-50 hover:pl-4 transition-all duration-200 flex items-center gap-2">
                      <FiRotateCcw size={12} /> Réinitialiser
                    </button>
                  </div>
                )}
              </div>
              <Tooltip text="Enregistrer le partenaire">
                <button
                  onClick={() => submit(false)}
                  disabled={loading}
                  className="w-8 h-8 rounded-full bg-purple-600 text-white hover:bg-purple-700 hover:scale-110 hover:shadow-lg active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center shadow-sm"
                >
                  <FiUploadCloud size={16} />
                </button>
              </Tooltip>
              <Tooltip text="Annuler les modifications">
                <button
                  onClick={handleDiscardChanges}
                  className="w-8 h-8 rounded-full bg-black text-white hover:bg-gray-800 hover:scale-110 hover:shadow-lg active:scale-90 transition-all duration-200 flex items-center justify-center"
                >
                  <FiX size={16} />
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        {/* En-tête ligne 2 */}
        <div className="hidden border-b border-gray-300 px-4 py-2">
          <div className="flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Tooltip text={
                  !isReady
                    ? "Remplissez tous les champs obligatoires (nom, type, email, téléphone, pays, région, ville, adresse)"
                    : "Le partenaire est prêt à être enregistré"
                }>
                  <span className={`h-8 px-3 text-xs font-medium border flex items-center justify-center ${
                    isReady
                      ? 'bg-green-50 text-green-700 border-green-300'
                      : 'bg-amber-50 text-amber-700 border-amber-300'
                  }`}>
                    {isReady ? 'Prêt à enregistrer' : 'Incomplet'}
                  </span>
                </Tooltip>

                {displayError ? (
                  <div className="flex items-center gap-1 text-xs text-red-600">
                    <FiAlertCircle size={14} />
                    <span>{displayError}</span>
                  </div>
                ) : !isReady ? (
                  <div className="flex items-center gap-1 text-xs text-amber-600">
                    <FiInfo size={14} />
                    <span>Complétez l'identité, le contact et la localisation</span>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <div className={`h-8 px-3 text-xs font-medium border transition-all duration-200 flex items-center ${
                  formData.statut
                    ? 'bg-green-100 text-green-700 border-green-300'
                    : 'bg-gray-100 text-gray-500 border-gray-300'
                }`}>
                  Actif
                </div>
                <div className={`h-8 px-3 text-xs font-medium border transition-all duration-200 flex items-center ${
                  !formData.statut
                    ? 'bg-red-100 text-red-700 border-red-300'
                    : 'bg-gray-100 text-gray-500 border-gray-300'
                }`}>
                  Inactif
                </div>
              </div>
            </div>

            <div className="mt-2 ml-1">
              <span className="text-xs text-gray-600">
                {formData.nom ? `${formData.nom} — ${typeLabel}` : "L'identifiant sera généré après l'enregistrement"}
              </span>
            </div>
          </div>
        </div>

        {/* Indicateur modifications */}
        {hasUnsavedChanges && (
          <div className="px-4 py-1 bg-blue-50 text-blue-700 text-xs border-b border-blue-200 flex items-center justify-between">
            <span>Modifications non sauvegardées</span>
          </div>
        )}

        {/* Entité */}
        <div className="px-4 py-3 border-b border-gray-300">
          <div className="flex items-center" style={{ height: '26px' }}>
          <label className="text-xs text-gray-700 min-w-[140px] font-medium">{t('Entité')}</label>
            <div className="flex-1 px-2 py-1 border border-gray-300 bg-gray-50 text-xs text-gray-900 ml-2 flex items-center gap-1" style={{ height: '26px' }}>
              <FiBriefcase className="text-purple-600" size={12} />
              {activeEntity?.nom || activeEntity?.name || activeEntity?.raison_sociale || t('Entité sélectionnée')}
            </div>
          </div>
        </div>

        {/* Utilisateur source facultatif */}
        <div className="px-4 py-3 border-b border-gray-300 bg-blue-50">
          <div className="flex items-center">
    <label className="text-xs text-gray-700 min-w-[140px] font-medium">
      {t('Utilisateur source')}
    </label>
    <SomaneSelect
              value={selectedUserId}
              onChange={(event) => {
                setSelectedUserId(event.target.value);
                setActiveTab('fiche');
                setHasUnsavedChanges(true);
              }}
              className="flex-1 ml-2 h-8 border border-gray-300 bg-white px-2 text-xs"
            >
              <option value="">{t('Aucun — partenaire indépendant')}</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {[user.first_name, user.last_name].filter(Boolean).join(' ') || user.email} — {user.email}
                </option>
              ))}
            </SomaneSelect>
          </div>
          <p className="ml-[148px] mt-1 text-[11px] text-blue-700">
            Seuls les utilisateurs sans partenaire sont proposés. Si un utilisateur est choisi, ses informations sont reprises automatiquement.
          </p>
        </div>

        {/* Onglets */}
        <div className="border-b border-gray-300">
          <div className="px-4 flex">
            {[['fiche', t('Fiche partenaire')], ['notes', t('Notes')]].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`px-4 py-2 text-xs font-medium border-b-2 transition-all duration-200 ${
                  activeTab === key
                    ? 'border-purple-600 text-purple-600 hover:text-purple-800'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Contenu onglets */}
        <div className="p-4">
          {activeTab === 'fiche' && (selectedUser ? (
            <div className="space-y-4">
              <div className="border border-gray-300 p-3">
                <div className="bg-gray-100 -m-3 mb-3 px-3 py-1.5 text-xs font-medium border-b border-gray-300">Utilisateur sélectionné</div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div><span className="text-gray-500">Nom :</span> {[selectedUser.first_name, selectedUser.last_name].filter(Boolean).join(' ') || '-'}</div>
                  <div><span className="text-gray-500">Email :</span> {selectedUser.email}</div>
                  <div><span className="text-gray-500">Téléphone :</span> {selectedUser.telephone || '-'}</div>
                  <div><span className="text-gray-500">Localisation :</span> {selectedUser.ville_details?.nom || selectedUser.ville?.nom || 'Reprise par le backend'}</div>
                </div>
              </div>
              <div className="border border-gray-300 p-3">
                <div className="bg-gray-100 -m-3 mb-3 px-3 py-1.5 text-xs font-medium border-b border-gray-300">Paramètre du partenaire</div>
                <div className="flex items-center">
                  <label className="text-xs text-gray-700 min-w-[140px] font-medium">Type de partenaire *</label>
                  <SomaneSelect value={formData.type_partenaire} onChange={(event) => updateForm((previous) => ({ ...previous, type_partenaire: event.target.value }))} className="flex-1 ml-2 h-8 border border-gray-300 px-2 text-xs">
                    {PARTNER_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </SomaneSelect>
                </div>
                <div className="mt-3">
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Numéro de compte comptable
                  </label>
                  <input
                    value={formData.numero_compte_comptable || ''}
                    onChange={(event) => updateForm((previous) => ({ ...previous, numero_compte_comptable: event.target.value }))}
                    maxLength={64}
                    placeholder="Ex. 4110000001"
                    className="w-full border border-gray-300 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-gray-500">
                    Le type de partenaire fournit la racine par défaut ; ce numéro précise le compte auxiliaire.
                  </p>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-800">
                Le nom, l'email, le téléphone, le pays, la région et la ville ne sont pas ressaisis : ils sont copiés depuis l'utilisateur par l'API.
              </div>
            </div>
          ) : (
            <PartnerForm mode="main" formData={formData} setFormData={updateForm} fieldErrors={fieldErrors} setFieldErrors={setFieldErrors} />
          ))}

          {activeTab === 'notes' && (
            <PartnerForm
              mode="notes"
              formData={formData}
              setFormData={updateForm}
              fieldErrors={fieldErrors}
              setFieldErrors={setFieldErrors}
            />
          )}
        </div>

        {/* Messages */}
        {(displayError || success) && (
          <div className={`hidden px-4 py-3 text-sm border-t border-gray-300 transition-all duration-300 ${
            displayError ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
          }`}>
            <div className="flex items-center gap-2">
              {displayError ? <FiAlertCircle size={14} /> : <FiCheck size={14} />}
              <span>{displayError || success}</span>
            </div>
          </div>
        )}
      </div>

      {/* Dialogue confirmation */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 somane-overlay-backdrop">
          <div className="bg-white p-6 rounded-sm shadow-lg max-w-md w-full mx-4 somane-modal-surface">
            <h3 className="text-lg font-bold text-gray-900 mb-3">Modifications non sauvegardées</h3>
            <p className="text-sm text-gray-600 mb-6">
              Voulez-vous enregistrer les modifications avant de quitter ?
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={async () => {
                  setShowConfirmDialog(false);
                  const savedPartner = await submit(true);
                  if (savedPartner) navigateAfterSave(savedPartner);
                }}
                className="px-4 py-2 bg-purple-600 text-white text-sm hover:bg-purple-700 hover:scale-105 active:scale-95 transition-all duration-200"
              >
                Enregistrer
              </button>
              <button
                onClick={confirmDiscardChanges}
                className="px-4 py-2 bg-red-600 text-white text-sm hover:bg-red-700 hover:scale-105 active:scale-95 transition-all duration-200"
              >
                Ne pas enregistrer
              </button>
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 text-sm hover:bg-gray-50 hover:scale-105 active:scale-95 transition-all duration-200"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </UnifiedFormPage>
  );
}
