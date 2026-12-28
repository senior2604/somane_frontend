const GENERIC_DRAFT_LABELS = new Set(['brouillon', 'nouveau', 'nouvelle fiche']);

export function formatFormHeaderIdentity({ recordLabel = '', status, mode = 'create' } = {}) {
  const identity = String(recordLabel ?? '').trim();
  const normalizedStatus = String(status || (mode === 'create' ? 'new' : 'record'))
    .trim()
    .toLowerCase()
    .replace(/[ -]+/g, '_');

  if (normalizedStatus === 'new') return 'Nouveau';

  if (normalizedStatus === 'draft') {
    const draftIdentity = GENERIC_DRAFT_LABELS.has(identity.toLocaleLowerCase('fr')) ? '' : identity;
    return draftIdentity ? `Brouillon ${draftIdentity}` : 'Brouillon';
  }

  return identity || (normalizedStatus === 'new' ? 'Nouveau' : '');
}
