import {
  displayValue,
  formatCurrency,
  formatDate,
  formatDateInput,
  formatDateTime,
  formatNumber,
  formatPercent,
  parseDate,
  toNumber,
} from './format';

// Les séparateurs Intl contiennent des espaces insécables : on les normalise
// pour que les tests soient lisibles et stables.
const normalize = (value) => String(value).replace(/[\u00a0\u202f]/g, ' ');

describe('utils/format', () => {
  test('toNumber accepte les nombres, les chaînes françaises et rejette le reste', () => {
    expect(toNumber(12.5)).toBe(12.5);
    expect(toNumber('1 234,56')).toBe(1234.56);
    expect(toNumber('1234.56')).toBe(1234.56);
    expect(toNumber('')).toBeNull();
    expect(toNumber('abc')).toBeNull();
    expect(toNumber(undefined, 0)).toBe(0);
  });

  test('parseDate lit une date seule sans décalage de fuseau', () => {
    const date = parseDate('2026-01-12');

    expect(date).not.toBeNull();
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(0);
    expect(date.getDate()).toBe(12);
    expect(parseDate('pas une date')).toBeNull();
    expect(parseDate('')).toBeNull();
  });

  test('formatDate et formatDateInput', () => {
    expect(formatDate('2026-01-12')).toBe('12/01/2026');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('invalide', 'N/A')).toBe('N/A');
    expect(formatDateInput('2026-01-12')).toBe('2026-01-12');
    expect(formatDateInput(null)).toBe('');
  });

  test('formatDateTime ajoute l’heure', () => {
    const result = formatDateTime(new Date(2026, 0, 12, 14, 5));

    expect(result.startsWith('12/01/2026')).toBe(true);
    expect(result).toContain('14:05');
  });

  test('formatCurrency utilise le franc CFA sans décimales par défaut', () => {
    const result = normalize(formatCurrency(1234));

    expect(result).toContain('1 234');
    expect(result).not.toContain(',00');
  });

  test('formatCurrency accepte une devise à décimales', () => {
    const result = normalize(formatCurrency(1234.5, { currency: 'EUR' }));

    expect(result).toContain('1 234,50');
  });

  test('formatNumber et formatPercent', () => {
    expect(normalize(formatNumber(1234.5, { maximumFractionDigits: 1 }))).toBe('1 234,5');
    expect(formatNumber(null)).toBe('—');
    expect(normalize(formatPercent(12.5))).toBe('12,5 %');
  });

  test('displayValue gère les valeurs absentes et les booléens', () => {
    expect(displayValue('texte')).toBe('texte');
    expect(displayValue('')).toBe('—');
    expect(displayValue(null)).toBe('—');
    expect(displayValue(false)).toBe('Non');
    expect(displayValue(true)).toBe('Oui');
  });
});
