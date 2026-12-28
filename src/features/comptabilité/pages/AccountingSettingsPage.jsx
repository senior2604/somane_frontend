import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiAlertCircle,
  FiBook,
  FiCalendar,
  FiCheck,
  FiChevronRight,
  FiCreditCard,
  FiDollarSign,
  FiFileText,
  FiHash,
  FiLayers,
  FiLoader,
  FiSave,
  FiSettings,
  FiUsers,
} from "react-icons/fi";
import { useEntity } from "../../../context/EntityContext";
import { useUi } from "../../../context/UiContext";
import { can } from "../../../services/securityAccess";
import { apiClient } from "../../../services/apiClient";

const EMPTY_SETTINGS = {
  fiscalyear_last_month: "12",
  fiscalyear_last_day: "31",
  period_lock_date: "",
  fiscalyear_lock_date: "",
  tax_lock_date: "",
  account_sale_tax: "",
  account_purchase_tax: "",
  account_opening_move: "",
};

const SETTINGS_SECTIONS = [
  {
    title: "Données de base et comptes",
    description: "Référentiels et comptes utilisés par les écritures comptables.",
    icon: FiBook,
    entries: [
      { keys: ["partenaires"], description: "Clients, fournisseurs et autres partenaires." },
      { keys: ["plans comptables", "plan comptable"], description: "Consultez et gérez les plans comptables." },
      { keys: ["referentiels comptables"], description: "Choisissez les référentiels comptables disponibles." },
      { keys: ["classes groupes"], description: "Organisez les comptes en classes et groupes." },
      { keys: ["types natures de comptes"], description: "Définissez la nature et le comportement des comptes." },
      { keys: ["comptes comptables"], description: "Gérez les comptes comptables de l’entité." },
      { keys: ["import comptes"], description: "Importez un plan comptable." },
      { keys: ["longueur des comptes"], description: "Paramétrez la génération des comptes de l’entité." },
    ],
  },
  {
    title: "Fiscalité",
    description: "Taxes et règles fiscales appliquées aux opérations.",
    icon: FiDollarSign,
    entries: [
      { keys: ["taxes"], description: "Gérez les taux et règles de calcul des taxes." },
      { keys: ["groupes de taxes"], description: "Regroupez les taxes utilisées pour le suivi fiscal." },
      { keys: ["retenues a la source"], description: "Configurez les retenues et leurs comptes associés." },
      { keys: ["positions fiscales"], description: "Adaptez les taxes et comptes selon le partenaire ou l’opération." },
    ],
  },
  {
    title: "Journaux et numérotation",
    description: "Journaux comptables et séquences des pièces.",
    icon: FiHash,
    entries: [
      { keys: ["journaux"], description: "Configurez les journaux et leurs comptes par défaut." },
      { keys: ["sequences"], description: "Gérez la numérotation des documents comptables." },
    ],
  },
  {
    title: "Paiements",
    description: "Conditions et moyens de règlement utilisés dans les opérations.",
    icon: FiCreditCard,
    entries: [
      { keys: ["conditions de paiement"], description: "Définissez les échéances et délais de règlement." },
      { keys: ["modes de paiement", "methodes de paiement"], description: "Gérez les moyens de règlement proposés." },
    ],
  },
  {
    title: "Immobilisations",
    description: "Catégories et règles d’amortissement des actifs.",
    icon: FiLayers,
    entries: [
      { keys: ["categories d immobilisations"], description: "Associez les comptes et règles d’amortissement aux catégories." },
    ],
  },
];

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const normalizeLabel = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const normalizeList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.results)) return response.results;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.results)) return response.data.results;
  return [];
};

const fromApiSettings = (record) => ({
  fiscalyear_last_month: String(record?.fiscalyear_last_month ?? 12),
  fiscalyear_last_day: String(record?.fiscalyear_last_day ?? 31),
  period_lock_date: record?.period_lock_date || "",
  fiscalyear_lock_date: record?.fiscalyear_lock_date || "",
  tax_lock_date: record?.tax_lock_date || "",
  account_sale_tax: record?.account_sale_tax == null ? "" : String(record.account_sale_tax),
  account_purchase_tax: record?.account_purchase_tax == null ? "" : String(record.account_purchase_tax),
  account_opening_move: record?.account_opening_move == null ? "" : String(record.account_opening_move),
});

const getErrorMessage = (error, fallback) => {
  if (error?.status === 403) {
    return "Votre compte ne dispose pas des droits nécessaires pour lire ou modifier ces paramètres.";
  }
  return error?.message || fallback;
};

const inputClassName = "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100";
const fieldLabelClassName = "block text-sm font-medium text-slate-800";

function SettingField({ label, hint, children }) {
  return (
    <label className={fieldLabelClassName}>
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">{hint}</span>}
    </label>
  );
}

function DateSetting({ label, value, onChange, hint }) {
  return (
    <SettingField label={label} hint={hint}>
      <input type="date" className={inputClassName} value={value} onChange={onChange} />
    </SettingField>
  );
}

function SelectSetting({ label, value, onChange, options, placeholder, hint, disabled, loading }) {
  return (
    <SettingField label={label} hint={hint}>
      <select className={inputClassName} value={value} onChange={onChange} disabled={disabled}>
        <option value="">{loading ? "Chargement…" : placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={String(option.id)}>{option.label}</option>
        ))}
      </select>
    </SettingField>
  );
}

export default function AccountingSettingsPage() {
  const { activeEntity } = useEntity();
  const { configuration, security } = useUi();
  const entityId = activeEntity?.id;
  const entityName = activeEntity?.raison_sociale || activeEntity?.nom || activeEntity?.code;

  const [settingsId, setSettingsId] = useState(null);
  const [values, setValues] = useState(EMPTY_SETTINGS);
  const [savedValues, setSavedValues] = useState(EMPTY_SETTINGS);
  const [taxes, setTaxes] = useState({ sale: [], purchase: [] });
  const [openingMoves, setOpeningMoves] = useState([]);
  const [loading, setLoading] = useState(Boolean(entityId));
  const [saving, setSaving] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [pageError, setPageError] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(savedValues), [savedValues, values]);

  useEffect(() => {
    let active = true;

    if (!entityId) {
      setLoading(false);
      setPageError("Sélectionnez une entité pour afficher ses paramètres comptables.");
      return () => { active = false; };
    }

    setLoading(true);
    setOptionsLoading(true);
    setPageError("");
    setOptionsError("");
    setSaveMessage("");

    const load = async () => {
      try {
        const response = await apiClient.get("/compta/account-entity-settings/");
        const record = normalizeList(response)[0] || (response && !Array.isArray(response) ? response : null);
        const nextValues = fromApiSettings(record);
        if (active) {
          setSettingsId(record?.id ?? null);
          setValues(nextValues);
          setSavedValues(nextValues);
        }
      } catch (error) {
        if (active) setPageError(getErrorMessage(error, "Impossible de charger les paramètres comptables."));
      } finally {
        if (active) setLoading(false);
      }

      const [salesResult, purchasesResult, movesResult] = await Promise.allSettled([
        apiClient.get("/compta/taxes/", { params: { type_tax_use: "sale", active: true, page_size: 500 } }),
        apiClient.get("/compta/taxes/", { params: { type_tax_use: "purchase", active: true, page_size: 500 } }),
        apiClient.get("/compta/moves/", { params: { move_type: "entry", page_size: 100 } }),
      ]);
      if (!active) return;

      const failed = [];
      if (salesResult.status === "fulfilled") setTaxes((current) => ({ ...current, sale: normalizeList(salesResult.value) }));
      else failed.push("taxes de vente");
      if (purchasesResult.status === "fulfilled") setTaxes((current) => ({ ...current, purchase: normalizeList(purchasesResult.value) }));
      else failed.push("taxes d’achat");
      if (movesResult.status === "fulfilled") {
        setOpeningMoves(normalizeList(movesResult.value).filter((move) => move?.move_type === "entry"));
      } else failed.push("écritures d’ouverture");
      if (failed.length) setOptionsError(`Certaines listes n’ont pas pu être chargées : ${failed.join(", ")}.`);
      setOptionsLoading(false);
    };

    load();
    return () => { active = false; };
  }, [entityId]);

  const updateField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setSaveMessage("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!entityId || !dirty || saving) return;

    setSaving(true);
    setPageError("");
    setSaveMessage("");
    const payload = {
      fiscalyear_last_month: Number(values.fiscalyear_last_month),
      fiscalyear_last_day: Number(values.fiscalyear_last_day),
      period_lock_date: values.period_lock_date || null,
      fiscalyear_lock_date: values.fiscalyear_lock_date || null,
      tax_lock_date: values.tax_lock_date || null,
      account_sale_tax: values.account_sale_tax ? Number(values.account_sale_tax) : null,
      account_purchase_tax: values.account_purchase_tax ? Number(values.account_purchase_tax) : null,
      account_opening_move: values.account_opening_move ? Number(values.account_opening_move) : null,
    };

    try {
      const response = settingsId
        ? await apiClient.patch(`/compta/account-entity-settings/${settingsId}/`, payload)
        : await apiClient.post("/compta/account-entity-settings/", payload);
      const nextValues = fromApiSettings(response || payload);
      setSettingsId(response?.id ?? settingsId);
      setValues(nextValues);
      setSavedValues(nextValues);
      setSaveMessage("Paramètres enregistrés.");
    } catch (error) {
      setPageError(getErrorMessage(error, "Impossible d’enregistrer les paramètres comptables."));
    } finally {
      setSaving(false);
    }
  };

  const menuItems = useMemo(() => {
    const roots = configuration?.header_navigation?.accounting;
    if (!Array.isArray(roots)) return [];
    return roots.flatMap((root) => (Array.isArray(root.children) ? root.children : []));
  }, [configuration]);
  const menuByLabel = useMemo(
    () => new Map(menuItems.map((item) => [normalizeLabel(item.name), item])),
    [menuItems],
  );
  const sections = useMemo(
    () => SETTINGS_SECTIONS.map((section) => ({
      ...section,
      links: section.entries.map((entry) => {
        const item = entry.keys.map((key) => menuByLabel.get(normalizeLabel(key)))
          .find((candidate) => candidate?.path?.startsWith("/comptabilite/"));
        return item ? { ...entry, name: item.name, path: item.path } : null;
      }).filter(Boolean),
    })).filter((section) => section.links.length > 0),
    [menuByLabel],
  );
  const canViewCoreSettings = can(security, "core.ParametreGeneral", "read");

  const taxOptions = (items) => items.map((tax) => ({
    id: tax.id,
    label: `${tax.name || `Taxe ${tax.id}`}${tax.amount != null ? ` · ${tax.amount}${tax.amount_type === "percent" ? "%" : ""}` : ""}`,
  }));
  const moveOptions = openingMoves.map((move) => ({
    id: move.id,
    label: [move.name || `Écriture ${move.id}`, move.date, move.state].filter(Boolean).join(" · "),
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><FiSettings aria-hidden="true" className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Comptabilité · Configuration</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Paramètres comptables</h1>
            <p className="mt-1 text-sm text-slate-600">Modifiez ici les règles générales de l’entité active.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Entité active</p>
            <p className="max-w-56 truncate text-sm font-semibold text-slate-900">{entityName || "Aucune entité"}</p>
          </div>
          <button
            type="submit"
            form="accounting-settings-form"
            disabled={!dirty || saving || loading || !entityId}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none"
          >
            {saving ? <FiLoader aria-hidden="true" className="h-4 w-4 animate-spin" /> : <FiSave aria-hidden="true" className="h-4 w-4" />}
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </header>

      {pageError && (
        <div role="alert" className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <FiAlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />{pageError}
        </div>
      )}
      {saveMessage && (
        <div role="status" className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <FiCheck aria-hidden="true" className="h-4 w-4" />{saveMessage}
        </div>
      )}

      <form id="accounting-settings-form" onSubmit={handleSave} className="space-y-5">
        <section id="exercice" className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-start gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4 sm:px-6">
            <span className="rounded-lg bg-white p-2 text-emerald-800 shadow-sm"><FiCalendar aria-hidden="true" className="h-5 w-5" /></span>
            <div>
              <h2 className="font-semibold text-slate-950">Exercice comptable</h2>
              <p className="mt-1 text-sm text-slate-600">Définissez la date de fin de l’exercice fiscal de cette entité.</p>
            </div>
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:px-6">
            <SettingField label="Dernier mois de l’exercice" hint="Exemple : décembre pour un exercice clos au 31 décembre.">
              <select className={inputClassName} value={values.fiscalyear_last_month} onChange={updateField("fiscalyear_last_month")} disabled={loading}>
                {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
              </select>
            </SettingField>
            <SettingField label="Dernier jour du mois">
              <select className={inputClassName} value={values.fiscalyear_last_day} onChange={updateField("fiscalyear_last_day")} disabled={loading}>
                {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </SettingField>
          </div>
        </section>

        <section id="verrouillages" className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-start gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4 sm:px-6">
            <span className="rounded-lg bg-white p-2 text-emerald-800 shadow-sm"><FiFileText aria-hidden="true" className="h-5 w-5" /></span>
            <div>
              <h2 className="font-semibold text-slate-950">Dates de verrouillage</h2>
              <p className="mt-1 text-sm text-slate-600">Empêchez la modification des opérations antérieures aux dates choisies. Laissez vide pour ne pas appliquer de verrouillage.</p>
            </div>
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
            <DateSetting label="Verrouillage périodique" value={values.period_lock_date} onChange={updateField("period_lock_date")} hint="Bloque les périodes déjà vérifiées." />
            <DateSetting label="Clôture de l’exercice" value={values.fiscalyear_lock_date} onChange={updateField("fiscalyear_lock_date")} hint="Date de clôture comptable définitive." />
            <DateSetting label="Verrouillage fiscal" value={values.tax_lock_date} onChange={updateField("tax_lock_date")} hint="Bloque la modification des opérations fiscales antérieures." />
          </div>
        </section>

        <section id="regles-par-defaut" className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-start gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4 sm:px-6">
            <span className="rounded-lg bg-white p-2 text-emerald-800 shadow-sm"><FiDollarSign aria-hidden="true" className="h-5 w-5" /></span>
            <div>
              <h2 className="font-semibold text-slate-950">Règles par défaut</h2>
              <p className="mt-1 text-sm text-slate-600">Choisissez les valeurs proposées automatiquement aux opérations de l’entité.</p>
            </div>
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:px-6">
            <SelectSetting
              label="Taxe de vente par défaut"
              value={values.account_sale_tax}
              onChange={updateField("account_sale_tax")}
              options={taxOptions(taxes.sale)}
              placeholder="Aucune taxe par défaut"
              loading={optionsLoading}
              disabled={loading}
            />
            <SelectSetting
              label="Taxe d’achat par défaut"
              value={values.account_purchase_tax}
              onChange={updateField("account_purchase_tax")}
              options={taxOptions(taxes.purchase)}
              placeholder="Aucune taxe par défaut"
              loading={optionsLoading}
              disabled={loading}
            />
            <div className="sm:col-span-2">
              <SelectSetting
                label="Écriture d’ouverture du nouvel exercice"
                value={values.account_opening_move}
                onChange={updateField("account_opening_move")}
                options={moveOptions}
                placeholder="Aucune écriture sélectionnée"
                hint="Sélectionnez une écriture comptable de type pièce diverse pour servir d’ouverture."
                loading={optionsLoading}
                disabled={loading}
              />
            </div>
          </div>
          {optionsError && <p className="border-t border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900 sm:px-6">{optionsError}</p>}
        </section>
      </form>

      <nav aria-label="Sections des paramètres comptables" className="mt-7 grid gap-2 sm:grid-cols-3">
        {[
          ["Exercice comptable", "#exercice"],
          ["Dates de verrouillage", "#verrouillages"],
          ["Règles par défaut", "#regles-par-defaut"],
        ].map(([label, href]) => (
          <a key={href} href={href} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-800">
            {label}<FiChevronRight aria-hidden="true" className="h-4 w-4" />
          </a>
        ))}
      </nav>

      <section className="mt-9">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Référentiels et écrans de configuration</h2>
            <p className="mt-1 text-sm text-slate-600">Les fiches et listes détaillées restent accessibles ici.</p>
          </div>
        </div>
        {canViewCoreSettings && (
          <Link to="/comptabilite/parametres/generaux" className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 transition hover:border-emerald-300 hover:bg-emerald-100">
            <div className="flex items-start gap-3">
              <span className="rounded-lg bg-white p-2 text-emerald-800 shadow-sm"><FiUsers aria-hidden="true" className="h-5 w-5" /></span>
              <div>
                <p className="font-semibold text-slate-900">Paramètres généraux de Core</p>
                <p className="mt-1 text-sm text-slate-600">Ouvrir les réglages partagés du système.</p>
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold text-emerald-800">Ouvrir</span>
          </Link>
        )}
        {sections.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {sections.map((section) => {
              const SectionIcon = section.icon;
              return (
                <section key={section.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-start gap-3">
                    <span className="rounded-lg bg-slate-100 p-2.5 text-emerald-800"><SectionIcon aria-hidden="true" className="h-5 w-5" /></span>
                    <div>
                      <h3 className="font-semibold text-slate-900">{section.title}</h3>
                      <p className="mt-1 text-sm leading-5 text-slate-500">{section.description}</p>
                    </div>
                  </div>
                  <div className="mt-4 divide-y divide-slate-100">
                    {section.links.map((link) => (
                      <Link key={`${section.title}-${link.path}`} to={link.path} className="group flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-slate-800 group-hover:text-emerald-800">{link.name}</span>
                          <span className="mt-0.5 block text-xs leading-5 text-slate-500">{link.description}</span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-emerald-800">Ouvrir</span>
                      </Link>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Les menus de configuration comptable ne sont pas disponibles pour cette entité ou cet utilisateur.
          </section>
        )}
      </section>
    </main>
  );
}
