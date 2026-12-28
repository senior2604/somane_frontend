const DATE_PATTERN = /(^|_)(date|datetime|at)$|date|\bdate\b/i;
const STATUS_PATTERN = /(^|_)(state|status|etat|payment_state|reconcile|active)$|\b(state|status|etat|statut|paiement|lettrable)\b/i;
export const MIN_STATUS_COLUMN_WIDTH = 112;
export const MIN_DATE_COLUMN_WIDTH = 88;
export const MIN_FLEXIBLE_COLUMN_WIDTH = 36;

export function getIndexColumnKind(column = {}) {
  const id = String(column.id || column.key || '');
  const label = String(column.label || '');
  const declaredType = String(column.dataType || column.type || '').toLowerCase();
  const searchable = `${id} ${label}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  if (declaredType.startsWith('date') || DATE_PATTERN.test(searchable)) return 'date';
  if (['status', 'badge'].includes(declaredType) || STATUS_PATTERN.test(searchable)) return 'status';
  if (column.align === 'center') return 'status';
  if (column.numeric || column.align === 'right'
    || ['number', 'numeric', 'money', 'currency', 'percent'].includes(declaredType)) return 'numeric';
  return 'text';
}

export function getIndexColumnMinimumWidth(column = {}) {
  const kind = getIndexColumnKind(column);
  const explicitResizeMinimum = Number(column.resizeMinWidth) || 0;
  if (kind === 'status') return Math.max(MIN_STATUS_COLUMN_WIDTH, explicitResizeMinimum);
  if (kind === 'date') return Math.max(MIN_DATE_COLUMN_WIDTH, explicitResizeMinimum);
  return Math.max(MIN_FLEXIBLE_COLUMN_WIDTH, explicitResizeMinimum);
}

export default getIndexColumnKind;
