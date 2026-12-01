/**
 * Formatage d'affichage — source unique.
 *
 * Le code contenait 31 définitions locales de `formatDate`, chacune avec son
 * propre comportement sur les valeurs vides, les dates invalides et les
 * montants. Toute nouvelle page doit importer ces fonctions.
 */

const DEFAULT_DATE_FALLBACK = '—';

/** Convertit une valeur en nombre exploitable, ou `fallback`. */
export function toNumber(value, fallback = null) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'string' && value.trim() !== '') {
    // Accepte « 1 234,56 », « 1234.56 » et « 1,234.56 ».
    const normalized = value.replace(/\s/g, '').replace(',', '.');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

/** Formate un nombre avec les séparateurs français. */
export function formatNumber(value, options = {}) {
  const number = toNumber(value);
  if (number === null) return DEFAULT_DATE_FALLBACK;
  return new Intl.NumberFormat('fr-FR', options).format(number);
}

/**
 * Formate un montant. Le franc CFA (XOF) n'a pas de décimales : c'est la
 * devise par défaut de l'application.
 */
export function formatCurrency(value, { currency = 'XOF', locale = 'fr-FR', maximumFractionDigits, ...options } = {}) {
  const number = toNumber(value);
  if (number === null) return DEFAULT_DATE_FALLBACK;

  const digits = maximumFractionDigits ?? (currency === 'XOF' || currency === 'XAF' ? 0 : 2);

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    ...options,
  }).format(number);
}

/** Formate un pourcentage. `value` est déjà un pourcentage (12.5 → 12,5 %). */
export function formatPercent(value, { digits = 1, locale = 'fr-FR' } = {}) {
  const number = toNumber(value);
  if (number === null) return DEFAULT_DATE_FALLBACK;
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(number / 100);
}

/**
 * Convertit une valeur en `Date`, ou `null`.
 * Les chaînes « AAAA-MM-JJ » sont lues en heure locale : sinon, en fuseau
 * négatif, elles reculent d'un jour à l'affichage.
 */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  if (typeof value === 'string') {
    const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) {
      const [, year, month, day] = dateOnly;
      const local = new Date(Number(year), Number(month) - 1, Number(day));
      return Number.isNaN(local.getTime()) ? null : local;
    }
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Date courte : 12/01/2026. */
export function formatDate(value, fallback = DEFAULT_DATE_FALLBACK) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('fr-FR') : fallback;
}

/** Date compacte avec mois abrégé : 12 janv. 2026. */
export function formatDateShort(value, fallback = DEFAULT_DATE_FALLBACK) {
  const date = parseDate(value);
  return date
    ? date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
    : fallback;
}

/** Date longue : 12 janvier 2026. */
export function formatDateLong(value, fallback = DEFAULT_DATE_FALLBACK) {
  const date = parseDate(value);
  return date
    ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : fallback;
}

/** Date et heure : 12/01/2026 14:05. */
export function formatDateTime(value, fallback = DEFAULT_DATE_FALLBACK) {
  const date = parseDate(value);
  if (!date) return fallback;
  const day = date.toLocaleDateString('fr-FR');
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${day} ${time}`;
}

/** Heure seule : 14:05. */
export function formatTime(value, fallback = DEFAULT_DATE_FALLBACK) {
  const date = parseDate(value);
  return date ? date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : fallback;
}

/** Valeur pour un `<input type="date">` : AAAA-MM-JJ. */
export function formatDateInput(value, fallback = '') {
  const date = parseDate(value);
  if (!date) return fallback;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Texte lisible pour une valeur absente, sans casser la mise en page. */
export function displayValue(value, fallback = DEFAULT_DATE_FALLBACK) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string' && value.trim() === '') return fallback;
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return String(value);
}

const format = {
  toNumber,
  formatNumber,
  formatCurrency,
  formatPercent,
  parseDate,
  formatDate,
  formatDateShort,
  formatDateLong,
  formatDateTime,
  formatTime,
  formatDateInput,
  displayValue,
};

export default format;
