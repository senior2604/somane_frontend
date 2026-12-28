// C:\python\django\somane_frontend\src\pages\Partners\PartnerShared.jsx

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  FiAlertCircle,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiGlobe,
  FiMap,
  FiMapPin,
  FiSearch,
} from 'react-icons/fi';
import { useUi } from '../../context/UiContext';
import { useEntity } from '../../context/EntityContext';
import { useLanguage } from '../../context/LanguageContext';
import MetadataFieldInput from '../../components/MetadataFieldInput';
import MetadataFieldDisplay from '../../components/MetadataFieldDisplay';
import SomaneSelect from '../../components/SomaneSelect';
import MetadataFormSections from '../../components/MetadataFormSections';
import { getConfiguredModelView } from '../../services/metadataViews';
import {
  buildPartnerPayload,
  partnersAdapter,
  parsePartnerResponse,
} from '../../entities/partners/partners.adapter';

// ==========================================
// COMPOSANT TOOLTIP
// ==========================================

export const Tooltip = ({ children, text }) => (
  <span className="somane-tooltip" data-tooltip={text}>
    {children}
  </span>
);

export const parseResponse = parsePartnerResponse;

export const INITIAL_FORM = {
  nom: '',
  type_partenaire: 'client',
  email: '',
  telephone: '',
  mobile: '',
  adresse: '',
  complement_adresse: '',
  statut: true,
  is_company: true,
  pays: '',
  region: '',
  ville: '',
  code_postal: '',
  site_web: '',
  notes: '',
  numero_fiscal: '',
  numero_compte_comptable: '',
  vat: '',
  registre_commerce: '',
  securite_sociale: '',
  ville_legacy: '',
  region_legacy: '',
};

export const PARTNER_TYPES = [
  { value: 'client', label: 'Client' },
  { value: 'fournisseur', label: 'Fournisseur' },
  { value: 'employe', label: 'Employé' },
  { value: 'debiteur', label: 'Débiteur divers' },
  { value: 'crediteur', label: 'Créditeur divers' },
];

// ==========================================
// SCHÉMA DU FORMULAIRE DYNAMIQUE
// ==========================================

function getPartnerFormSchema(configuration) {
  const view = getConfiguredModelView(
    configuration,
    'core.Partenaire',
    'form',
    { preferredViewKey: 'somane_ui.clients_form' },
  );
  if (!view?.groups?.length) return null;

  return view.groups.map((group) => ({
    ...group,
    fields: group.fields.map((field) => ({
      ...field,
      label: PARTNER_FIELD_LABELS[field.name] || field.label || field.name,
      help: field.help || PARTNER_FIELD_HELP[field.name] || '',
    })),
  }));
}

// ==========================================
// CHAMPS PERSONNALISÉS
// ==========================================

export function getRequiredPartnerCustomFields(configuration) {
  const fieldsByName = new Map();

  for (const action of Object.values(configuration?.actions || {})) {
    if (action.model !== 'core.Partenaire') continue;

    for (const field of action.fields || []) {
      if (
        field.state === 'manual' &&
        field.required &&
        field.name?.startsWith('x_')
      ) {
        fieldsByName.set(field.name, {
          name: field.name,
          label: field.label || field.name,
        });
      }
    }
  }

  return Array.from(fieldsByName.values());
}

export function getPartnerFieldDefaults(configuration) {
  const defaults = {};

  for (const action of Object.values(configuration?.actions || {})) {
    if (action.model !== 'core.Partenaire') continue;

    for (const field of action.fields || []) {
      if (
        field.default_value !== null &&
        field.default_value !== undefined
      ) {
        defaults[field.name] = field.default_value;
      }
    }
  }

  return defaults;
}

export function validateRequiredPartnerCustomFields(
  formData,
  requiredCustomFields = [],
) {
  const errors = {};

  for (const field of requiredCustomFields) {
    const value = formData[field.name];

    if (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && !value.trim())
    ) {
      errors[field.name] = `${field.label} est obligatoire`;
    }
  }

  return errors;
}

// ==========================================
// VALIDATION DU FORMULAIRE
// ==========================================

export function validatePartnerForm(formData, requiredCustomFields = []) {
  const errors = {};

  if (!formData.nom?.trim()) {
    errors.nom = 'Le nom / raison sociale est obligatoire';
  }

  if (!formData.type_partenaire) {
    errors.type_partenaire = 'Le type de partenaire est obligatoire';
  }

  if (!formData.email?.trim()) {
    errors.email = "L'email est obligatoire";
  } else if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
  ) {
    errors.email = "L'adresse email n'est pas valide";
  }

  if (!formData.telephone?.trim()) {
    errors.telephone = 'Le telephone est obligatoire';
  }

  if (!formData.pays) errors.pays = 'Le pays est obligatoire';
  if (!formData.region) errors.region = 'La region est obligatoire';
  if (!formData.ville) errors.ville = 'La ville est obligatoire';

  if (!formData.adresse?.trim()) {
    errors.adresse = "L'adresse est obligatoire";
  }

  return {
    ...errors,
    ...validateRequiredPartnerCustomFields(
      formData,
      requiredCustomFields,
    ),
  };
}

// ==========================================
// CONVERSION DES DONNÉES
// ==========================================

export function partnerToForm(partner) {
  if (!partner) return INITIAL_FORM;

  return {
    nom: partner.nom || '',
    type_partenaire: partner.type_partenaire || 'client',
    email: partner.email || '',
    telephone: partner.telephone || '',
    mobile: partner.mobile || '',
    adresse: partner.adresse || '',
    complement_adresse: partner.complement_adresse || '',
    statut: partner.statut !== undefined ? partner.statut : true,
    is_company:
      partner.is_company !== undefined ? partner.is_company : true,
    pays: partner.pays_details?.id ?? partner.pays ?? '',
    region: partner.region_details?.id ?? partner.region ?? '',
    ville: partner.ville_details?.id ?? partner.ville ?? '',
    code_postal: partner.code_postal || '',
    site_web: partner.site_web || '',
    notes: partner.notes || '',
    numero_fiscal: partner.numero_fiscal || '',
    numero_compte_comptable: partner.numero_compte_comptable || '',
    vat: partner.vat || '',
    registre_commerce: partner.registre_commerce || '',
    securite_sociale: partner.securite_sociale || '',
    ville_legacy: partner.ville_legacy || '',
    region_legacy: partner.region_legacy || '',
    ...(partner.custom_fields &&
    typeof partner.custom_fields === 'object'
      ? partner.custom_fields
      : {}),
  };
}

export { buildPartnerPayload };

export async function createPartnerRecord(formData) {
  const partner = await partnersAdapter.create(formData);
  return { ...partner, nom: partner.nom || partner.name || formData.nom };
}

export function getPartnerName(partner) {
  return (
    partner?.nom ||
    partner?.raison_sociale ||
    partner?.name ||
    'Partenaire sans nom'
  );
}

// ==========================================
// LISTE DÉROULANTE AVEC RECHERCHE
// ==========================================

export function SearchableDropdown({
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
  getOptionLabel = (o) => o,
  getOptionValue = (o) => o,
  errorClass = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  const filteredOptions = options.filter((option) =>
    getOptionLabel(option)
      .toLowerCase()
      .includes((searchValue || '').toLowerCase()),
  );

  const selectedOption = options.find(
    (option) => getOptionValue(option) === value,
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setIsOpen(false);
        onSearchChange('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onSearchChange]);

  return (
    <div className="relative" ref={dropdownRef}>
      {label && (
        <label className="block text-xs font-medium text-gray-700 mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <button
        type="button"
        onClick={() => {
          if (!disabled) {
            setIsOpen((value) => !value);
            setTimeout(() => inputRef.current?.focus(), 0);
          }
        }}
        disabled={disabled}
        className={`w-full text-left border px-2 py-1 text-xs focus:outline-none focus:ring-1 ${
          disabled
            ? 'bg-gray-100 text-gray-400 cursor-not-allowed border-gray-200'
            : 'bg-white hover:border-gray-400'
        } ${
          isOpen
            ? 'ring-1 ring-purple-500 border-purple-500'
            : errorClass || 'border-gray-300 focus:ring-purple-500'
        }`}
        style={{ height: 26 }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {Icon && (
              <Icon
                size={13}
                className="text-gray-400 flex-shrink-0"
              />
            )}

            {selectedOption ? (
              <span className="text-gray-900 font-medium truncate">
                {getOptionLabel(selectedOption)}
              </span>
            ) : (
              <span className="text-gray-400 truncate">{placeholder}</span>
            )}
          </div>

          {isOpen ? (
            <FiChevronUp size={13} />
          ) : (
            <FiChevronDown size={13} />
          )}
        </div>
      </button>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 shadow-xl max-h-60 overflow-auto">
          <div className="p-2 border-b border-gray-100 sticky top-0 bg-white">
            <div className="relative">
              <FiSearch
                className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"
                size={12}
              />

              <input
                ref={inputRef}
                type="text"
                value={searchValue}
                onChange={(event) => onSearchChange(event.target.value)}
                className="w-full pl-7 pr-2 py-1 text-xs border border-gray-200 focus:outline-none focus:ring-1 focus:ring-purple-500"
                placeholder="Rechercher..."
                onClick={(event) => event.stopPropagation()}
              />
            </div>
          </div>

          <div className="py-1">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => (
                <button
                  type="button"
                  key={index}
                  className={`w-full px-3 py-1.5 text-xs text-left cursor-pointer hover:bg-purple-50 flex items-center gap-2 ${
                    getOptionValue(option) === value
                      ? 'bg-purple-50 text-purple-700 font-medium'
                      : 'text-gray-700'
                  }`}
                  onClick={() => {
                    onChange(getOptionValue(option));
                    setIsOpen(false);
                    onSearchChange('');
                  }}
                >
                  {getOptionLabel(option)}

                  {getOptionValue(option) === value && (
                    <FiCheck
                      size={12}
                      className="ml-auto text-purple-600"
                    />
                  )}
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-xs text-gray-500 text-center">
                Aucun resultat
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// CHARGEMENT DES DONNÉES DE LOCALISATION
// ==========================================

function useLocationData({ paysId, regionId }) {
  const [paysList, setPaysList] = useState([]);
  const [regionsList, setRegionsList] = useState([]);
  const [villesList, setVillesList] = useState([]);

  useEffect(() => {
    let mounted = true;

    partnersAdapter.listCountries()
      .then((items) => {
        if (mounted) setPaysList(items);
      })
      .catch(console.error);

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!paysId) {
      setRegionsList([]);
      setVillesList([]);
      return;
    }

    let mounted = true;

    partnersAdapter.listRegions(paysId)
      .then((items) => {
        if (mounted) setRegionsList(items);
      })
      .catch(console.error);

    return () => {
      mounted = false;
    };
  }, [paysId]);

  useEffect(() => {
    if (!regionId) {
      setVillesList([]);
      return;
    }

    let mounted = true;

    partnersAdapter.listCities(regionId)
      .then((items) => {
        if (mounted) setVillesList(items);
      })
      .catch(console.error);

    return () => {
      mounted = false;
    };
  }, [regionId]);

  return { paysList, regionsList, villesList };
}

// ==========================================
// AFFICHAGE DES ERREURS
// ==========================================

function FieldError({ message }) {
  if (!message) return null;

  return (
    <p className="mt-1 text-xs text-red-600 flex items-center gap-1 ml-[148px]">
      <FiAlertCircle size={12} />
      {message}
    </p>
  );
}

// ==========================================
// AIDE ET LIBELLÉS DES CHAMPS
// ==========================================

const PARTNER_FIELD_HELP = {
  nom: 'Nom de la personne ou raison sociale de l’organisation. Ce nom sert à retrouver et identifier le partenaire.',
  is_company:
    'Indique si ce partenaire représente une organisation ou une personne physique.',
  type_partenaire:
    'Catégorie utilisée pour distinguer les clients, fournisseurs et autres partenaires.',
  statut:
    'Un partenaire inactif reste dans l’historique, mais peut être masqué des choix courants.',
  email:
    'Adresse de contact de ce partenaire. Elle est enregistrée sur sa fiche Partenaire ; un email d’un autre modèle reste indépendant sans lien explicite.',
  site_web:
    'Adresse du site web du partenaire, par exemple https://exemple.com.',
  telephone:
    'Numéro de téléphone principal à utiliser pour contacter ce partenaire.',
  pays: 'Pays de l’adresse principale du partenaire.',
  region: 'Région, province ou subdivision administrative du pays sélectionné.',
  ville: 'Ville du partenaire, dans la région sélectionnée.',
  code_postal: 'Code postal associé à l’adresse du partenaire, s’il existe.',
  complement_adresse:
    'Précision complémentaire : bâtiment, étage, quartier ou boîte postale.',
  adresse:
    'Adresse principale du partenaire : rue, numéro et autres indications utiles.',
  numero_fiscal:
    'Identifiant fiscal attribué au partenaire par l’administration compétente.',
  numero_compte_comptable:
    'Compte auxiliaire complet de ce partenaire dans le plan comptable de l’entité. Si le champ reste vide, la comptabilité garde sa sélection par type de partenaire.',
  securite_sociale:
    'Numéro d’immatriculation à la sécurité sociale, si cela s’applique à ce partenaire.',
  registre_commerce:
    'Numéro d’inscription de l’entreprise au registre du commerce.',
};

const PARTNER_FIELD_LABELS = {
  nom: 'Nom / Raison sociale',
  type_partenaire: 'Type de partenaire',
  is_company: 'Société ou personne',
  statut: 'Statut',
  email: 'Email',
  telephone: 'Téléphone',
  mobile: 'Téléphone mobile',
  site_web: 'Site web',
  pays: 'Pays',
  region: 'Région / province',
  ville: 'Ville',
  adresse: 'Adresse',
  complement_adresse: 'Complément d’adresse',
  code_postal: 'Code postal',
  numero_fiscal: 'Numéro fiscal',
  numero_compte_comptable: 'Numéro de compte comptable',
  vat: 'NIF / TVA',
  registre_commerce: 'Registre du commerce',
  securite_sociale: 'Sécurité sociale',
};

const PARTNER_FORM_LAYOUT_CSS = `
  .partner-form-fields { container: partner-form / inline-size; }
  .partner-form-fields .partner-field-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.5rem 1rem;
  }
  @container partner-form (min-width: 720px) {
    .partner-form-fields .partner-field-layout {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
`;

// ==========================================
// CHAMP DU FORMULAIRE
// ==========================================

function FormField({ label, required, error, help, children }) {
  const { t } = useLanguage();

  return (
    <div>
      <div className="flex items-center" style={{ minHeight: '26px' }}>
        <div className="w-[40%] min-w-[112px] max-w-[180px] shrink font-medium text-xs text-gray-700 flex items-center gap-1">
          <span>
            {t(label)}{' '}
            {required && <span className="text-red-500">*</span>}
          </span>

          {help && (
            <details className="group relative flex-shrink-0">
              <summary
                aria-label={`${t('Aide pour')} ${t(label)}`}
                data-tooltip={t(help)}
                className="list-none cursor-pointer select-none w-4 h-4 rounded-full border border-gray-400 text-gray-500 hover:border-purple-500 hover:text-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-400 flex items-center justify-center text-[10px] leading-none"
              >
                ?
              </summary>

              <span
                role="tooltip"
                className="absolute z-50 left-1/2 bottom-full mb-2 -translate-x-1/2 hidden group-open:block w-64 rounded-md bg-gray-900 px-3 py-2 text-xs leading-relaxed font-normal text-white shadow-lg"
              >
                {t(help)}
              </span>
            </details>
          )}
        </div>

        <div className="min-w-0 flex-1 ml-2">{children}</div>
      </div>

      <FieldError message={error} />
    </div>
  );
}

// ==========================================
// FORMULAIRE PARTENAIRE
// ==========================================

export function PartnerForm({
  formData,
  setFormData,
  fieldErrors,
  setFieldErrors,
  mode = 'all',
  readOnly = false,
}) {
  const { t } = useLanguage();
  const { configuration } = useUi();
  const { activeEntity } = useEntity();

  const [searchPays, setSearchPays] = useState('');
  const [searchRegion, setSearchRegion] = useState('');
  const [searchVille, setSearchVille] = useState('');

  const { paysList, regionsList, villesList } = useLocationData({
    paysId: formData.pays || null,
    regionId: formData.region || null,
  });

  const setField = (field, value) => {
    setFormData((previous) => ({ ...previous, [field]: value }));

    if (fieldErrors?.[field]) {
      setFieldErrors((previous) => ({ ...previous, [field]: null }));
    }
  };

  const inputClass = (field) =>
    `w-full border px-2 py-1 text-xs focus:ring-1 focus:ring-purple-500 focus:outline-none ${
      fieldErrors?.[field] ? 'border-red-500' : 'border-gray-300'
    }`;

  const viewSections =
    mode === 'main' ? getPartnerFormSchema(configuration) : null;

  if (viewSections) {
    const renderField = (field) => {
      const { name, type, label, required, readonly, help } = field;
      const disabled = readOnly || readonly;

      const commonProps = {
        className: inputClass(name),
        disabled,
        onChange: (event) => setField(name, event.target.value),
      };

      let control;

      if (disabled && !['pays', 'region', 'ville'].includes(name)) {
        control = (
          <MetadataFieldDisplay
            value={formData[name]}
            field={field}
            entity={activeEntity}
            record={formData}
            className="text-sm text-gray-800"
          />
        );
      } else if (name === 'pays') {
        control = (
          <SearchableDropdown
            value={formData.pays || null}
            onChange={(value) =>
              setFormData((previous) => ({
                ...previous,
                pays: value,
                region: '',
                ville: '',
              }))
            }
            options={paysList}
            searchValue={searchPays}
            onSearchChange={setSearchPays}
            placeholder={t(label)}
            disabled={disabled}
            icon={FiGlobe}
            getOptionLabel={(country) =>
              `${country.emoji || ''} ${
                country.nom_fr || country.nom || ''
              } (${country.code_iso || ''})`
            }
            getOptionValue={(country) => country.id}
            errorClass={fieldErrors?.[name] ? 'border-red-500' : ''}
          />
        );
      } else if (name === 'region') {
        control = (
          <SearchableDropdown
            value={formData.region || null}
            onChange={(value) =>
              setFormData((previous) => ({
                ...previous,
                region: value,
                ville: '',
              }))
            }
            options={regionsList}
            searchValue={searchRegion}
            onSearchChange={setSearchRegion}
            placeholder={t(label)}
            disabled={disabled || !formData.pays}
            icon={FiMap}
            getOptionLabel={(region) =>
              `${region.nom || ''} (${region.type_subdivision || ''})`
            }
            getOptionValue={(region) => region.id}
            errorClass={fieldErrors?.[name] ? 'border-red-500' : ''}
          />
        );
      } else if (name === 'ville') {
        control = (
          <SearchableDropdown
            value={formData.ville || null}
            onChange={(value) => setField(name, value)}
            options={villesList}
            searchValue={searchVille}
            onSearchChange={setSearchVille}
            placeholder={t(label)}
            disabled={disabled || !formData.region}
            icon={FiMapPin}
            getOptionLabel={(city) =>
              `${city.nom || ''}${
                city.subdivision_nom ? ` (${city.subdivision_nom})` : ''
              }`
            }
            getOptionValue={(city) => city.id}
            errorClass={fieldErrors?.[name] ? 'border-red-500' : ''}
          />
        );
      } else if (
        type === 'selection' &&
        ['radio', 'statusbar', 'priority'].includes(
          field.widget || field.display_widget,
        )
      ) {
        control = (
          <MetadataFieldInput
            field={field}
            value={formData[name] ?? ''}
            onChange={(event) => setField(name, event.target.value)}
            className={inputClass(name)}
            disabled={disabled}
            record={formData}
          />
        );
      } else if (
        type === 'boolean' &&
        ['boolean_toggle', 'boolean_favorite', 'boolean_checkbox'].includes(
          field.widget || field.display_widget,
        )
      ) {
        control = (
          <MetadataFieldInput
            field={field}
            value={formData[name]}
            onChange={(event) => setField(name, event.target.value)}
            disabled={disabled}
            record={formData}
          />
        );
      } else if (name === 'type_partenaire') {
        const options = field.selection.length
          ? field.selection.map((option) => ({
              value: option.value,
              label: option.label || option.name || option.value,
            }))
          : PARTNER_TYPES;

        control = (
          <SomaneSelect
            value={formData[name] || ''}
            onChange={(event) => setField(name, event.target.value)}
            className={inputClass(name)}
            disabled={disabled}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </SomaneSelect>
        );
      } else if (name === 'statut' || name === 'is_company') {
        const trueLabel = t(name === 'statut' ? 'Actif' : 'Société');
        const falseLabel = t(name === 'statut' ? 'Inactif' : 'Personne');

        control = (
          <SomaneSelect
            value={formData[name] ? 'true' : 'false'}
            onChange={(event) =>
              setField(name, event.target.value === 'true')
            }
            className={inputClass(name)}
            disabled={disabled}
          >
            <option value="true">{trueLabel}</option>
            <option value="false">{falseLabel}</option>
          </SomaneSelect>
        );
      } else if (type === 'selection') {
        control = (
          <SomaneSelect
            value={formData[name] ?? ''}
            onChange={(event) => setField(name, event.target.value)}
            className={inputClass(name)}
            disabled={disabled}
          >
            <option value="">— {t('Sélectionner')} —</option>

            {field.selection.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label || option.name || option.value)}
              </option>
            ))}
          </SomaneSelect>
        );
      } else if (type === 'boolean') {
        const booleanValue =
          formData[name] === true
            ? 'true'
            : formData[name] === false
              ? 'false'
              : '';

        control = (
          <SomaneSelect
            value={booleanValue}
            onChange={(event) =>
              setField(
                name,
                event.target.value === ''
                  ? ''
                  : event.target.value === 'true',
              )
            }
            className={inputClass(name)}
            disabled={disabled}
          >
            <option value="">— {t('Sélectionner')} —</option>
            <option value="true">{t('Oui')}</option>
            <option value="false">{t('Non')}</option>
          </SomaneSelect>
        );
      } else if (type === 'text' || type === 'html') {
        control = (
          <textarea
            {...commonProps}
            value={formData[name] ?? ''}
            rows={3}
            readOnly={disabled}
          />
        );
      } else if (['date', 'datetime', 'monetary'].includes(type)) {
        control = (
          <MetadataFieldInput
            field={field}
            value={formData[name] ?? ''}
            onChange={(event) => setField(name, event.target.value)}
            className={inputClass(name)}
            disabled={disabled}
            currencyEntity={activeEntity}
            record={formData}
          />
        );
      } else {
        const inputType =
          name === 'email'
            ? 'email'
            : name === 'site_web'
              ? 'url'
              : name === 'telephone' || name === 'mobile'
                ? 'tel'
                : ['integer', 'float', 'decimal'].includes(type)
                  ? 'number'
                  : 'text';

        const step =
          type === 'integer'
            ? '1'
            : ['float', 'decimal'].includes(type)
              ? 'any'
              : undefined;

        control = (
          <input
            {...commonProps}
            type={inputType}
            step={step}
            maxLength={
              type === 'char' && field.size ? field.size : undefined
            }
            value={formData[name] ?? ''}
            readOnly={disabled}
            style={{ height: 26 }}
          />
        );
      }

      return (
        <FormField
          key={name}
          label={label}
          required={required}
          error={fieldErrors?.[name] ? t(fieldErrors[name]) : null}
          help={help}
        >
          {control}
        </FormField>
      );
    };

    return (
      <div className={`partner-form-fields ${readOnly ? 'pointer-events-none opacity-80' : ''}`}>
        <MetadataFormSections
          groups={viewSections}
          disabled={readOnly}
          renderField={renderField}
        />
        {(mode === 'all' || mode === 'main') && (
          <section className="somane-form-section somane-form-section--metadata">
            <header className="somane-form-section__header">
              <h3 className="somane-form-section__title">{t('Comptabilité')}</h3>
            </header>
            <FormField
              label={PARTNER_FIELD_LABELS.numero_compte_comptable}
              help={PARTNER_FIELD_HELP.numero_compte_comptable}
            >
              <input
                value={formData.numero_compte_comptable || ''}
                onChange={(event) => setField('numero_compte_comptable', event.target.value)}
                className={inputClass('numero_compte_comptable')}
                maxLength={64}
                placeholder={t('Ex. 4110000001')}
                readOnly={readOnly}
                style={{ height: 32 }}
              />
            </FormField>
          </section>
        )}
        <style>{PARTNER_FORM_LAYOUT_CSS}</style>
      </div>
    );
  }

  // ==========================================
  // FORMULAIRE CLASSIQUE
  // ==========================================

  return (
    <fieldset
      disabled={readOnly}
      className={`partner-form-fields w-full min-w-0 border-0 p-0 m-0 space-y-4 ${
        readOnly ? 'pointer-events-none opacity-80' : ''
      }`}
    >
      <style>{PARTNER_FORM_LAYOUT_CSS}</style>

      {(mode === 'all' ||
        mode === 'main' ||
        mode === 'identity') && (
        <section className="somane-form-section somane-form-section--metadata">
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t('Identité')}</h3>
          </header>

          <div className="partner-field-layout">
            <div className="space-y-2">
              <FormField
                label="Nom / Raison sociale"
                required
                error={fieldErrors?.nom}
                help={PARTNER_FIELD_HELP.nom}
              >
                <input
                  value={formData.nom}
                  onChange={(event) =>
                    setField('nom', event.target.value)
                  }
                  className={inputClass('nom')}
                  style={{ height: 26 }}
                />
              </FormField>

              <FormField
                label="Nature"
                help={PARTNER_FIELD_HELP.is_company}
              >
                <SomaneSelect
                  value={formData.is_company ? 'company' : 'person'}
                  onChange={(event) =>
                    setField(
                      'is_company',
                      event.target.value === 'company',
                    )
                  }
                  className={inputClass('is_company')}
                  style={{ height: 26 }}
                >
                  <option value="company">{t('Société')}</option>
                  <option value="person">{t('Personne')}</option>
                </SomaneSelect>
              </FormField>
            </div>

            <div className="space-y-2">
              <FormField
                label="Type"
                required
                error={fieldErrors?.type_partenaire}
                help={PARTNER_FIELD_HELP.type_partenaire}
              >
                <SomaneSelect
                  value={formData.type_partenaire}
                  onChange={(event) =>
                    setField('type_partenaire', event.target.value)
                  }
                  className={inputClass('type_partenaire')}
                  style={{ height: 26 }}
                >
                  {PARTNER_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {t(type.label)}
                    </option>
                  ))}
                </SomaneSelect>
              </FormField>

              <FormField
                label="Statut"
                help={PARTNER_FIELD_HELP.statut}
              >
                <SomaneSelect
                  value={formData.statut ? 'actif' : 'inactif'}
                  onChange={(event) =>
                    setField('statut', event.target.value === 'actif')
                  }
                  className={inputClass('statut')}
                  style={{ height: 26 }}
                >
                  <option value="actif">{t('Actif')}</option>
                  <option value="inactif">{t('Inactif')}</option>
                </SomaneSelect>
              </FormField>
            </div>
          </div>
        </section>
      )}

      {(mode === 'all' ||
        mode === 'main' ||
        mode === 'identity') && (
        <section className="somane-form-section somane-form-section--metadata">
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t('Contact')}</h3>
          </header>

          <div className="partner-field-layout">
            <div className="space-y-2">
              <FormField
                label="Email"
                required
                error={fieldErrors?.email}
                help={PARTNER_FIELD_HELP.email}
              >
                <input
                  type="email"
                  value={formData.email}
                  onChange={(event) =>
                    setField('email', event.target.value)
                  }
                  className={inputClass('email')}
                  style={{ height: 26 }}
                />
              </FormField>

              <FormField
                label="Site web"
                help={PARTNER_FIELD_HELP.site_web}
              >
                <input
                  value={formData.site_web}
                  onChange={(event) =>
                    setField('site_web', event.target.value)
                  }
                  className={inputClass('site_web')}
                  style={{ height: 26 }}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <FormField
                label="Téléphone"
                required
                error={fieldErrors?.telephone}
                help={PARTNER_FIELD_HELP.telephone}
              >
                <input
                  value={formData.telephone}
                  onChange={(event) =>
                    setField('telephone', event.target.value)
                  }
                  className={inputClass('telephone')}
                  style={{ height: 26 }}
                />
              </FormField>
            </div>
          </div>
        </section>
      )}

      {(mode === 'all' ||
        mode === 'main' ||
        mode === 'location') && (
        <section className="somane-form-section somane-form-section--metadata">
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t('Localisation')}</h3>
          </header>

          <div className="partner-field-layout">
            <div className="space-y-2">
              <FormField
                label="Pays"
                required
                error={fieldErrors?.pays}
                help={PARTNER_FIELD_HELP.pays}
              >
                <SearchableDropdown
                  value={formData.pays || null}
                  onChange={(value) =>
                    setFormData((previous) => ({
                      ...previous,
                      pays: value,
                      region: '',
                      ville: '',
                    }))
                  }
                  options={paysList}
                  searchValue={searchPays}
                  onSearchChange={setSearchPays}
                  placeholder={t('Pays')}
                  icon={FiGlobe}
                  getOptionLabel={(country) =>
                    `${country.emoji || ''} ${
                      country.nom_fr || country.nom || ''
                    } (${country.code_iso || ''})`
                  }
                  getOptionValue={(country) => country.id}
                  errorClass={
                    fieldErrors?.pays ? 'border-red-500' : ''
                  }
                />
              </FormField>

              <FormField
                label="Région"
                required
                error={fieldErrors?.region}
                help={PARTNER_FIELD_HELP.region}
              >
                <SearchableDropdown
                  value={formData.region || null}
                  onChange={(value) =>
                    setFormData((previous) => ({
                      ...previous,
                      region: value,
                      ville: '',
                    }))
                  }
                  options={regionsList}
                  searchValue={searchRegion}
                  onSearchChange={setSearchRegion}
                  placeholder={t('Région')}
                  disabled={!formData.pays}
                  icon={FiMap}
                  getOptionLabel={(region) =>
                    `${region.nom || ''} (${
                      region.type_subdivision || ''
                    })`
                  }
                  getOptionValue={(region) => region.id}
                  errorClass={
                    fieldErrors?.region ? 'border-red-500' : ''
                  }
                />
              </FormField>

              <FormField
                label="Ville"
                required
                error={fieldErrors?.ville}
                help={PARTNER_FIELD_HELP.ville}
              >
                <SearchableDropdown
                  value={formData.ville || null}
                  onChange={(value) => setField('ville', value)}
                  options={villesList}
                  searchValue={searchVille}
                  onSearchChange={setSearchVille}
                  placeholder={t('Ville')}
                  disabled={!formData.region}
                  icon={FiMapPin}
                  getOptionLabel={(city) =>
                    `${city.nom || ''}${
                      city.subdivision_nom
                        ? ` (${city.subdivision_nom})`
                        : ''
                    }`
                  }
                  getOptionValue={(city) => city.id}
                  errorClass={
                    fieldErrors?.ville ? 'border-red-500' : ''
                  }
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <FormField
                label="Code postal"
                help={PARTNER_FIELD_HELP.code_postal}
              >
                <input
                  value={formData.code_postal}
                  onChange={(event) =>
                    setField('code_postal', event.target.value)
                  }
                  className={inputClass('code_postal')}
                  style={{ height: 26 }}
                />
              </FormField>

              <FormField
                label="Complément adresse"
                help={PARTNER_FIELD_HELP.complement_adresse}
              >
                <input
                  value={formData.complement_adresse}
                  onChange={(event) =>
                    setField('complement_adresse', event.target.value)
                  }
                  className={inputClass('complement_adresse')}
                  style={{ height: 26 }}
                />
              </FormField>

              <FormField
                label="Adresse"
                required
                error={fieldErrors?.adresse}
                help={PARTNER_FIELD_HELP.adresse}
              >
                <textarea
                  value={formData.adresse}
                  onChange={(event) =>
                    setField('adresse', event.target.value)
                  }
                  className={inputClass('adresse')}
                  rows={2}
                />
              </FormField>
            </div>
          </div>
        </section>
      )}

      {(mode === 'all' ||
        mode === 'main' ||
        mode === 'fiscal') && (
        <section className="somane-form-section somane-form-section--metadata">
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t('Informations fiscales')}</h3>
          </header>

          <div className="partner-field-layout">
            <div className="space-y-2">
              <FormField
                label="Numéro fiscal"
                help={PARTNER_FIELD_HELP.numero_fiscal}
              >
                <input
                  value={formData.numero_fiscal}
                  onChange={(event) =>
                    setField('numero_fiscal', event.target.value)
                  }
                  className={inputClass('numero_fiscal')}
                  style={{ height: 26 }}
                />
              </FormField>

              <FormField
                label="Sécurité sociale"
                help={PARTNER_FIELD_HELP.securite_sociale}
              >
                <input
                  value={formData.securite_sociale}
                  onChange={(event) =>
                    setField('securite_sociale', event.target.value)
                  }
                  className={inputClass('securite_sociale')}
                  style={{ height: 26 }}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <FormField
                label="Registre commerce"
                help={PARTNER_FIELD_HELP.registre_commerce}
              >
                <input
                  value={formData.registre_commerce}
                  onChange={(event) =>
                    setField('registre_commerce', event.target.value)
                  }
                  className={inputClass('registre_commerce')}
                  style={{ height: 26 }}
                />
              </FormField>
            </div>
          </div>
        </section>
      )}

      {(mode === 'all' || mode === 'main') && (
        <section className="somane-form-section somane-form-section--metadata">
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t('Comptabilité')}</h3>
          </header>
          <FormField
            label={PARTNER_FIELD_LABELS.numero_compte_comptable}
            help={PARTNER_FIELD_HELP.numero_compte_comptable}
          >
            <input
              value={formData.numero_compte_comptable || ''}
              onChange={(event) => setField('numero_compte_comptable', event.target.value)}
              className={inputClass('numero_compte_comptable')}
              maxLength={64}
              placeholder={t('Ex. 4110000001')}
              readOnly={readOnly}
              style={{ height: 32 }}
            />
          </FormField>
        </section>
      )}

      {(mode === 'all' || mode === 'notes') && (
        <section className="somane-form-section somane-form-section--metadata">
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t('Notes')}</h3>
          </header>

          <textarea
            value={formData.notes}
            onChange={(event) => setField('notes', event.target.value)}
            className="w-full border-0 px-2 py-2 text-xs focus:ring-1 focus:ring-purple-500"
            rows={4}
          />
        </section>
      )}
    </fieldset>
  );
}

export const PartnerQuickCreateForm = forwardRef(function PartnerQuickCreateForm({ initialName = '' }, ref) {
  const { configuration } = useUi();
  const { activeEntity } = useEntity();
  const requiredCustomFields = getRequiredPartnerCustomFields(configuration);
  const fieldDefaults = getPartnerFieldDefaults(configuration);
  const [formData, setFormData] = useState(() => ({
    ...INITIAL_FORM,
    ...fieldDefaults,
    nom: initialName || fieldDefaults.nom || INITIAL_FORM.nom,
  }));
  const [fieldErrors, setFieldErrors] = useState({});
  const dirtyRef = useRef(false);
  const defaultsAppliedRef = useRef(false);

  useEffect(() => {
    const hasMetadata = Object.values(configuration?.actions || {}).some(
      (action) => action.model === 'core.Partenaire' && Array.isArray(action.fields),
    );
    if (!hasMetadata || defaultsAppliedRef.current || dirtyRef.current) return;
    defaultsAppliedRef.current = true;
    setFormData((current) => ({
      ...current,
      ...fieldDefaults,
      nom: current.nom || initialName || fieldDefaults.nom || '',
    }));
  }, [configuration, fieldDefaults, initialName]);

  const updateForm = (updater) => {
    dirtyRef.current = true;
    setFormData((current) => (typeof updater === 'function' ? updater(current) : updater));
  };

  useImperativeHandle(ref, () => ({
    async submit() {
      const errors = validatePartnerForm(formData, requiredCustomFields);
      setFieldErrors(errors);
      if (Object.keys(errors).length) {
        throw new Error('Vérifie les champs obligatoires signalés dans le formulaire.');
      }
      if (!activeEntity) throw new Error('Sélectionne une entité avant de créer le partenaire.');

      try {
        return await createPartnerRecord(formData);
      } catch (error) {
        const customErrors = error?.data?.custom_fields;
        if (customErrors && typeof customErrors === 'object') {
          setFieldErrors((current) => ({ ...current, ...customErrors }));
          throw new Error('Vérifie les champs personnalisés signalés dans le formulaire.');
        }
        throw new Error(error?.data?.detail || error?.message || 'La création du partenaire a échoué.');
      }
    },
  }), [activeEntity, formData, requiredCustomFields]);

  return (
    <div className="somane-partner-quick-create">
      <PartnerForm
        mode="main"
        formData={formData}
        setFormData={updateForm}
        fieldErrors={fieldErrors}
        setFieldErrors={setFieldErrors}
      />
    </div>
  );
});
