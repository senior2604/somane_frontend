import React, { useEffect, useMemo, useState } from 'react';
import { FiCheckCircle, FiPauseCircle, FiPlus, FiRefreshCw } from 'react-icons/fi';
import { apiClient } from '../../services/apiClient';
import { useUi } from '../../context/UiContext';

const rowsFrom = (value) => (Array.isArray(value) ? value : value?.results || []);
const today = () => new Date().toISOString().slice(0, 10);
const oneMonthFromToday = () => {
  const date = new Date();
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function ModuleSubscriptionsPage() {
  const { security, loading: securityLoading } = useUi();
  const [subscriptions, setSubscriptions] = useState([]);
  const [entities, setEntities] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    entity: '', module: '', starts_on: today(), period_ends_on: oneMonthFromToday(),
    monthly_amount: '', currency_code: '', notes: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [subscriptionResult, entityResult, moduleResult] = await Promise.all([
        apiClient.get('/module-subscriptions/'),
        apiClient.get('/entites/'),
        apiClient.get('/modules/?operational_status=operational'),
      ]);
      setSubscriptions(rowsFrom(subscriptionResult));
      setEntities(rowsFrom(entityResult));
      setModules(rowsFrom(moduleResult).filter((module) => module.operational_status === 'operational'));
    } catch (exception) {
      setError(exception?.data?.detail || exception?.message || 'Impossible de charger les abonnements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filteredSubscriptions = useMemo(() => subscriptions.filter((item) => {
    const matchesEntity = !entityFilter || String(item.entity) === String(entityFilter);
    const text = `${item.entity_name || ''} ${item.module_name || ''} ${item.module_key || ''}`.toLowerCase();
    return matchesEntity && text.includes(search.toLowerCase());
  }), [subscriptions, entityFilter, search]);

  const availableModules = modules.filter((module) => !subscriptions.some((item) => (
    String(item.entity) === String(form.entity) && String(item.module) === String(module.id)
  )));

  const createSubscription = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await apiClient.post('/module-subscriptions/', {
        entity: Number(form.entity),
        module: Number(form.module),
        status: 'active',
        billing_mode: 'manual',
        billing_interval: 'monthly',
        starts_on: form.starts_on || today(),
        period_ends_on: form.period_ends_on,
        monthly_amount: form.monthly_amount === '' ? null : Number(form.monthly_amount),
        currency_code: form.currency_code.trim().toUpperCase(),
        notes: form.notes,
      });
      setMessage('Accès activé. Les menus et les API du module sont maintenant autorisés pour cette entité.');
      setForm((current) => ({ ...current, module: '', period_ends_on: oneMonthFromToday(), monthly_amount: '', currency_code: '', notes: '' }));
      await load();
    } catch (exception) {
      setError(exception?.data?.status?.[0] || exception?.data?.detail || exception?.message || 'Création impossible.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSubscription = async (item) => {
    const nextStatus = item.status === 'active' || item.status === 'trialing' ? 'suspended' : 'active';
    setBusyId(item.id);
    setError('');
    setMessage('');
    try {
      const update = { status: nextStatus };
      if (nextStatus === 'active' && (!item.period_ends_on || item.period_ends_on < today())) {
        update.period_ends_on = oneMonthFromToday();
      }
      await apiClient.patch(`/module-subscriptions/${item.id}/`, update);
      setMessage(nextStatus === 'active'
        ? `Accès réactivé pour ${item.module_name} (${item.entity_name}).`
        : `Accès suspendu pour ${item.module_name} (${item.entity_name}). Les données sont conservées.`);
      await load();
    } catch (exception) {
      setError(exception?.data?.status?.[0] || exception?.data?.detail || exception?.message || 'Modification impossible.');
    } finally {
      setBusyId(null);
    }
  };

  if (securityLoading) return <div className="p-8 text-center text-sm text-gray-500">Chargement…</div>;
  if (!security?.user?.is_superuser) {
    return <div className="m-6 rounded border border-red-200 bg-red-50 p-5 text-sm text-red-700">Cette gestion est réservée à l’administrateur système.</div>;
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">Système / Modules</p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">Abonnements par entité</h1>
          <p className="mt-1 max-w-3xl text-sm text-gray-600">
            Active ou suspends manuellement l’accès aux modules opérationnels. Cette page ne déclenche aucun paiement ; les données restent stockées si un accès est suspendu.
          </p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-2 rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
          <FiRefreshCw /> Actualiser
        </button>
      </header>

      {error && <div role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {message && <div role="status" className="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800">{message}</div>}

      <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm md:p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900"><FiPlus className="text-violet-600" /> Activer un module</h2>
        <form onSubmit={createSubscription} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm text-gray-700">Entité
            <select required value={form.entity} onChange={(event) => setForm({ ...form, entity: event.target.value, module: '' })} className="mt-1 block w-full rounded border border-gray-300 bg-white px-3 py-2">
              <option value="">Choisir une entité</option>
              {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.raison_sociale || entity.nom}</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-700">Module opérationnel
            <select required value={form.module} onChange={(event) => setForm({ ...form, module: event.target.value })} className="mt-1 block w-full rounded border border-gray-300 bg-white px-3 py-2" disabled={!form.entity}>
              <option value="">Choisir un module</option>
              {availableModules.map((module) => <option key={module.id} value={module.id}>{module.nom_affiche} ({module.nom})</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-700">Début d’accès
            <input required type="date" value={form.starts_on} onChange={(event) => setForm({ ...form, starts_on: event.target.value })} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2" />
          </label>
          <label className="text-sm text-gray-700">Fin de la période mensuelle *
            <input required type="date" value={form.period_ends_on} onChange={(event) => setForm({ ...form, period_ends_on: event.target.value })} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2" />
          </label>
          <label className="text-sm text-gray-700">Prix mensuel convenu (facultatif)
            <input min="0" step="0.01" type="number" value={form.monthly_amount} onChange={(event) => setForm({ ...form, monthly_amount: event.target.value })} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2" />
          </label>
          <label className="text-sm text-gray-700">Devise (facultative)
            <input maxLength="3" placeholder="XOF" value={form.currency_code} onChange={(event) => setForm({ ...form, currency_code: event.target.value })} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 uppercase" />
          </label>
          <label className="text-sm text-gray-700 md:col-span-2">Notes internes
            <input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2" />
          </label>
          <div className="flex items-end">
            <button disabled={saving || !form.entity || !form.module} className="rounded bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? 'Enregistrement…' : 'Activer l’accès'}
            </button>
          </div>
        </form>
        {form.entity && availableModules.length === 0 && <p className="mt-3 text-sm text-gray-500">Tous les modules opérationnels sont déjà configurés pour cette entité.</p>}
      </section>

      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4">
          <h2 className="text-base font-semibold text-gray-900">Accès configurés ({filteredSubscriptions.length})</h2>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filtrer par entité" value={entityFilter} onChange={(event) => setEntityFilter(event.target.value)} className="rounded border border-gray-300 bg-white px-3 py-2 text-sm">
              <option value="">Toutes les entités</option>
              {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.raison_sociale || entity.nom}</option>)}
            </select>
            <input aria-label="Rechercher" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un module…" className="rounded border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>
        {loading ? <div className="p-8 text-center text-sm text-gray-500">Chargement des abonnements…</div> : filteredSubscriptions.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">Aucun abonnement configuré pour ce filtre.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr><th className="px-4 py-3">Entité</th><th className="px-4 py-3">Module</th><th className="px-4 py-3">État</th><th className="px-4 py-3">Gestion</th><th className="px-4 py-3">Période</th><th className="px-4 py-3">Accès</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSubscriptions.map((item) => {
                  const active = item.status === 'active' || item.status === 'trialing';
                  return <tr key={item.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">{item.entity_name}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">{item.module_name}<span className="ml-2 text-xs text-gray-400">{item.module_key}</span></td>
                    <td className="whitespace-nowrap px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>{item.status}</span></td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">{item.billing_mode === 'legacy' ? 'Accès historique' : 'Manuelle'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">{item.starts_on || '—'} → {item.period_ends_on || 'sans échéance'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <button disabled={busyId === item.id} onClick={() => toggleSubscription(item)} className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${active ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100' : 'border border-green-300 bg-green-50 text-green-800 hover:bg-green-100'}`}>
                        {active ? <><FiPauseCircle /> Suspendre</> : <><FiCheckCircle /> Réactiver</>}
                      </button>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
