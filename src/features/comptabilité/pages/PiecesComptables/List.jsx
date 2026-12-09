// src/features/comptabilite/pages/PiecesComptables/List.jsx

import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { FiBarChart2, FiCalendar, FiClock, FiCopy, FiDownload, FiGrid, FiPlus, FiPrinter, FiRotateCcw, FiTrash2, FiUpload } from 'react-icons/fi';
import UnifiedIndexPage from '../../../../components/UnifiedIndexPage';
import EntityCard from '../../../../components/entities/EntityCard';
import DataToolsDropdown from '../../../../components/DataToolsDropdown';
import MetadataFieldDisplay from '../../../../components/MetadataFieldDisplay';
import StatusBadge from '../../../../components/StatusBadge';
import { FilterClear, FilterOption, FilterOptions, FilterPanel, FilterSection } from '../../../../components/shared/FilterPanel';
import { useEntity } from '../../../../context/EntityContext';
import { useContextualPanel } from '../../../../context/ContextualPanelContext';
import { useUi } from '../../../../context/UiContext';
import { applyConfiguredListColumns, getConfiguredModelView } from '../../../../services/metadataViews';
import { resolveIndexViewConfiguration } from '../../../../services/indexViewRegistry';
import { partenairesService, piecesService } from '../../services';
import { copyTextToClipboard } from '../../../../utils/copyTextToClipboard';
import PiecesDataToolsPanel from './PiecesDataToolsPanel';
import { PiecesCalendarView, PiecesGanttView, PiecesPivotView, PiecesVolumeChartView } from './PiecesAnalyticsViews';
import { piecesEntity } from '../../../../entities/accounting/pieces.entity';
import { piecesIndex } from '../../../../entities/accounting/pieces.index';
import { piecesPreviewAdapter } from '../../adapters/piecesPreviewAdapter';
import { businessCacheKey, registerBusinessCacheClearer } from '../../../../services/businessCacheScope';
import useRouteBootstrap from '../../../../hooks/useRouteBootstrap';
import { loadPiecesIndexBootstrap, readPiecesIndexBootstrap, PIECES_INDEX_PAGE_SIZE } from './piecesIndexData';

const PIECES_MEMORY_KEY = 'comptabilite:pieces:index:v2';
// La première réponse doit rester légère : la page affiche 15 lignes par défaut.
// Les pages suivantes sont récupérées discrètement après le premier rendu.
const PIECES_PAGE_SIZE = PIECES_INDEX_PAGE_SIZE;
const PIECES_PAGE_CONCURRENCY = 2;
const PIECES_FILTER_LABEL = Object.fromEntries(
  piecesIndex.features.filters.items.map(({ key, label }) => [key, label]),
);
const PIECES_INDEX_VIEW_ICONS = {
  calendar: <FiCalendar size={15} aria-hidden="true" />,
  gantt: <FiClock size={15} aria-hidden="true" />,
  pivot: <FiGrid size={15} aria-hidden="true" />,
  graph: <FiBarChart2 size={15} aria-hidden="true" />,
};
const PIECES_INDEX_VIEW_FALLBACKS = piecesIndex.features.views.modes.map((type) => ({
  type,
  ...(PIECES_INDEX_VIEW_ICONS[type] ? { icon: PIECES_INDEX_VIEW_ICONS[type] } : {}),
}));
const piecesDataMemoryCache = new Map();
const piecesPageRequestCache = new Map();
const piecePreviewCache = new Map();
const piecePreviewRequestCache = new Map();
registerBusinessCacheClearer(() => {
  piecesDataMemoryCache.clear();
  piecesPageRequestCache.clear();
  piecePreviewCache.clear();
  piecePreviewRequestCache.clear();
  referentialCache.clear();
  referentialValueCache.clear();
});

const waitForBrowserIdle = () => new Promise((resolve) => {
  if (typeof window === 'undefined') {
    resolve();
    return;
  }

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(resolve, { timeout: 250 });
    return;
  }

  window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
});

const getPiecesDataCacheKey = (entityId) => businessCacheKey('pieces:list', entityId);

const readPiecesDataCache = (entityId) => {
  if (!entityId) return null;
  const cacheKey = businessCacheKey('pieces:list', entityId);
  if (piecesDataMemoryCache.has(cacheKey)) return piecesDataMemoryCache.get(cacheKey);
  if (typeof window === 'undefined') return null;

  try {
    const cached = JSON.parse(window.sessionStorage.getItem(getPiecesDataCacheKey(entityId)) || 'null');
    if (!cached || !Array.isArray(cached.pieces)) return null;
    piecesDataMemoryCache.set(cacheKey, cached);
    return cached;
  } catch (cacheError) {
    console.warn('Cache local des pièces illisible:', cacheError);
    return null;
  }
};

const compactPieceForCache = (piece) => {
  const compactPiece = { ...piece };
  [
    'lines',
    'traceability',
    'module_traceability',
    'moduleTraceability',
    'audit_logs',
    'auditLogs',
    'history',
    'activity_logs',
    'activityLogs',
    'logs',
  ].forEach((field) => delete compactPiece[field]);
  return compactPiece;
};

const writePiecesDataCache = (entityId, pieces) => {
  if (!entityId || !Array.isArray(pieces)) return;
  const cached = {
    pieces: pieces.map(compactPieceForCache),
    updatedAt: Date.now(),
  };
  piecesDataMemoryCache.set(businessCacheKey('pieces:list', entityId), cached);
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.setItem(getPiecesDataCacheKey(entityId), JSON.stringify(cached));
  } catch (cacheError) {
    // Le cache mémoire reste disponible si le quota du navigateur est atteint.
    console.warn('Cache local des pièces indisponible:', cacheError);
  }
};

const DEFAULT_VISIBLE_COLUMN_IDS = [
  'date',
  'numero',
  'journal_name',
  'journal_prefix',
  'reference',
  'partenaire',
  'montant_ht',
  'montant_taxes',
  'montant_ttc',
  'etat',
  'paiement',
];
const ACCOUNT_MOVE_MODEL = 'comptabilite.AccountMove';
const ACCOUNT_MOVE_COLUMN_ALIASES = {
  name: 'numero',
  journal: 'journal_name',
  partner: 'partenaire',
  ref: 'reference',
  amount_untaxed: 'montant_ht',
  amount_tax: 'montant_taxes',
  amount_total: 'montant_ttc',
  state: 'etat',
  payment_state: 'paiement',
};
const ACCOUNT_MOVE_FIELD_BY_COLUMN = {
  date: 'date',
  numero: 'name',
  journal_name: 'journal',
  reference: 'ref',
  partenaire: 'partner',
  montant_ht: 'amount_untaxed',
  montant_taxes: 'amount_tax',
  montant_ttc: 'amount_total',
  etat: 'state',
  paiement: 'payment_state',
};

const toDisplayField = (definition, viewField) => {
  if (!definition && !viewField) return null;
  const field = { ...(definition || {}), ...(viewField || {}) };
  const name = viewField?.name || definition?.name;
  return {
    ...field,
    name,
    label: viewField?.label || definition?.label || definition?.field_description || name,
    type: definition?.type || definition?.ttype || viewField?.type || viewField?.ttype || 'char',
    widget: viewField?.widget ?? definition?.display_widget ?? '',
    display_widget: definition?.display_widget || '',
    widget_options: viewField?.widget_options || definition?.display_widget_options?.options || {},
    widget_attributes: viewField?.widget_attributes || definition?.display_widget_options?.attributes || {},
  };
};

const getColumnTextValue = (value) => {
  if (Array.isArray(value)) return value.map((item) => getColumnTextValue(item)).filter(Boolean).join(', ');
  if (value && typeof value === 'object') return value.name || value.nom || value.label || value.code || value.id || '';
  return value ?? '';
};

const normalizeApiList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.rows)) return response.rows;
  if (Array.isArray(response?.results)) return response.results;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.results)) return response.data.results;
  return [];
};

const normalizeApiPage = (response) => {
  const payload = response?.data && !Array.isArray(response.data) ? response.data : response;
  const results = normalizeApiList(response);
  const rawCount = payload?.count ?? payload?.total ?? response?.count ?? response?.total;
  const count = Number.isFinite(Number(rawCount)) ? Number(rawCount) : results.length;
  return {
    results,
    count,
    hasPagination: Boolean(payload?.next || response?.next || count > results.length),
  };
};

const requestPiecesPage = (entityId, page, force = false) => {
  const requestKey = businessCacheKey(`pieces:page:${page}`, entityId);
  if (!force && piecesPageRequestCache.has(requestKey)) {
    return piecesPageRequestCache.get(requestKey);
  }

  const request = piecesService.getAll(entityId, {
    page,
    page_size: PIECES_PAGE_SIZE,
  });
  piecesPageRequestCache.set(requestKey, request);
  const releaseRequest = () => {
    setTimeout(() => {
      if (piecesPageRequestCache.get(requestKey) === request) {
        piecesPageRequestCache.delete(requestKey);
      }
    }, 1000);
  };
  request.then(releaseRequest, releaseRequest);
  return request;
};

const loadRemainingPiecePages = async (entityId, pageCount, force = false) => {
  if (pageCount <= 1) return [];
  const pageNumbers = Array.from({ length: pageCount - 1 }, (_, index) => index + 2);
  const pageResults = new Array(pageNumbers.length);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < pageNumbers.length) {
      const resultIndex = nextIndex;
      nextIndex += 1;
      const response = await requestPiecesPage(entityId, pageNumbers[resultIndex], force);
      pageResults[resultIndex] = normalizeApiList(response);
    }
  };

  const workerCount = Math.min(PIECES_PAGE_CONCURRENCY, pageNumbers.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return pageResults.flat();
};

const formatAmount = (value) => {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return '0';
  return Math.round(number).toLocaleString('fr-FR');
};

const formatCompactAmount = (value) => new Intl.NumberFormat('fr-FR', {
  notation: 'compact',
  maximumFractionDigits: 1,
}).format(value);

const formatListDate = (value) => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const getRegistrationDate = (piece) => (
  piece?.registration_date
  || piece?.create_date
  || piece?.created_at
  || piece?.date_created
  || piece?.write_date
  || ''
);

const getPieceDateByMode = (piece, mode) => (
  mode === 'registration' ? getRegistrationDate(piece) : (piece?.date || '')
);

const normalizeText = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

const getLineSignedAmount = (line) => {
  const debit = Number.parseFloat(line?.debit) || 0;
  const credit = Number.parseFloat(line?.credit) || 0;
  return Math.abs(debit) >= Math.abs(credit) ? debit : credit;
};

const hasLineTaxes = (line) => Array.isArray(line?.tax_ids) && line.tax_ids.length > 0;

const isGeneratedTaxLine = (line) => {
  const text = normalizeText(`${line?.name || ''} ${line?.tax_line_name || ''} ${line?.account_name || ''}`);
  const accountCode = String(line?.account_code || '').trim();
  return Boolean(
    line?.tax_line
    || line?.tax_line_name
    || line?.tax_repartition_line
    || text.includes('tva')
    || (accountCode.startsWith('442') && !text.includes('retenue'))
  );
};

const isGeneratedWithholdingLine = (line) => {
  const text = normalizeText(`${line?.name || ''} ${line?.withholding_tax_name || ''}`);
  return text.includes('retenue');
};

const isCounterpartLine = (line) => {
  const text = normalizeText(line?.name);
  return Boolean(line?.is_counterpart || text.includes('contrepartie'));
};

const getTaxRate = (tax, taxesMap) => {
  if (!tax) return 0;
  if (typeof tax === 'object') return Number.parseFloat(tax.amount) || 0;
  const mappedTax = taxesMap?.[tax] || taxesMap?.[Number.parseInt(tax, 10)];
  return Number.parseFloat(mappedTax?.amount) || 0;
};

const calculateTaxFromBaseLines = (lines, taxesMap) => lines.reduce((total, line) => {
  if (!hasLineTaxes(line)) return total;
  const signedAmount = getLineSignedAmount(line);
  const sign = signedAmount < 0 ? -1 : 1;
  const baseAmount = Math.abs(Number.parseFloat(line.tax_base_amount) || signedAmount || 0);
  const lineTaxAmount = line.tax_ids.reduce((lineTotal, tax) => (
    lineTotal + ((baseAmount * getTaxRate(tax, taxesMap)) / 100)
  ), 0);
  return total + (lineTaxAmount * sign);
}, 0);

const calculateAmounts = (piece, taxesMap) => {
  const lines = Array.isArray(piece?.lines) ? piece.lines : [];
  if (!lines.length) {
    return {
      amount_untaxed: Number.parseFloat(piece?.amount_untaxed) || 0,
      amount_tax: Number.parseFloat(piece?.amount_tax) || 0,
      amount_total: Number.parseFloat(piece?.amount_total) || 0,
    };
  }

  const taxLines = lines.filter(isGeneratedTaxLine);
  const commercialLines = lines.filter((line) => (
    !isGeneratedTaxLine(line)
    && !isGeneratedWithholdingLine(line)
    && !isCounterpartLine(line)
  ));

  const taxAmount = taxLines.length
    ? taxLines.reduce((total, line) => total + getLineSignedAmount(line), 0)
    : calculateTaxFromBaseLines(commercialLines, taxesMap);

  const totals = commercialLines.reduce((result, line) => ({
    debit: result.debit + (Number.parseFloat(line.debit) || 0),
    credit: result.credit + (Number.parseFloat(line.credit) || 0),
  }), { debit: 0, credit: 0 });

  const amountUntaxed = Math.abs(totals.debit) >= Math.abs(totals.credit)
    ? totals.debit
    : totals.credit;

  return {
    amount_untaxed: amountUntaxed,
    amount_tax: taxAmount,
    amount_total: amountUntaxed + taxAmount,
  };
};

const normalizeMoveState = (state) => {
  const value = normalizeText(state || 'draft');
  if (['posted', 'post', 'valid', 'valide', 'validee', 'validated'].includes(value) || value.includes('comptabilis')) return 'posted';
  if (['cancel', 'cancelled', 'canceled', 'annule', 'annulee'].includes(value)) return 'cancel';
  if (['deleted', 'delete', 'supprime', 'supprimee'].includes(value)) return 'deleted';
  if (['draft', 'brouillon'].includes(value)) return 'draft';
  return value || 'draft';
};

const getActionErrorMessage = (error, fallback) => {
  const data = error?.response?.data || error?.data;
  if (typeof data === 'string') return data;
  if (data?.detail) return data.detail;
  if (data) return JSON.stringify(data);
  return error?.message || fallback;
};

const getPieceTraceabilityLogs = (piece) => {
  const logs = piece?.traceability
    || piece?.module_traceability
    || piece?.moduleTraceability
    || piece?.audit_logs
    || piece?.auditLogs
    || piece?.history
    || piece?.activity_logs
    || piece?.activityLogs
    || piece?.logs
    || [];
  return Array.isArray(logs) ? logs : (logs?.results || []);
};

const getPieceBusinessStatuses = (piece) => {
  const logs = getPieceTraceabilityLogs(piece);
  const traceText = logs.map((log) => [
    log.action,
    log.description,
    log.object_label,
    log.objectLabel,
    log.metadata?.source_move_name,
  ].filter(Boolean).join(' ')).join(' ').toLowerCase();
  const searchable = `${String(piece?.name || '').toLowerCase()} ${String(piece?.ref || '').toLowerCase()} ${traceText}`;
  const statuses = [];

  if (searchable.includes('création par duplication') || searchable.includes('creation par duplication') || searchable.includes('(copie)')) statuses.push('duplicated');
  if (searchable.includes('création par extourne') || searchable.includes('creation par extourne') || String(piece?.name || '').toLowerCase().startsWith('extourne de')) statuses.push('reversal');
  if (searchable.includes('extourne créée') || searchable.includes('extourne creee')) statuses.push('reversed');
  return statuses;
};

const businessStatusConfig = {
  duplicated: { text: 'Dupliquée' },
  reversal: { text: 'Extourne' },
  reversed: { text: 'Extournée' },
};

const getJournalCode = (piece) => {
  if (piece?.journal_detail) return piece.journal_detail.prefix || piece.journal_detail.code || '—';
  if (piece?.journal && typeof piece.journal === 'object') return piece.journal.prefix || piece.journal.code || '—';
  return piece?.journal_prefix || piece?.journal_code || piece?.journal || '—';
};

const getJournalName = (piece) => {
  if (piece?.journal_detail) return piece.journal_detail.name || piece.journal_detail.nom || '—';
  if (piece?.journal && typeof piece.journal === 'object') return piece.journal.name || piece.journal.nom || '—';
  return piece?.journal_name || piece?.journal_id_label || piece?.journal_label || '—';
};

const getPartnerDisplay = (piece) => {
  if (piece?.partner_detail) return piece.partner_detail;
  if (piece?.partner && typeof piece.partner === 'object') {
    return {
      ...piece.partner,
      displayName: piece.partner.raison_sociale || piece.partner.nom || piece.partner.name || 'Partenaire',
    };
  }
  return null;
};

const getCurrencyCode = (piece) => {
  if (piece?.currency_detail?.code) return piece.currency_detail.code;
  if (piece?.currency && typeof piece.currency === 'object') return piece.currency.code || 'XOF';
  if (typeof piece?.currency === 'string') return piece.currency;
  return 'XOF';
};

const StateBadge = ({ piece }) => {
  const state = normalizeMoveState(piece?.state);
  const config = {
    posted: 'Comptabilisé',
    draft: 'Brouillon',
    cancel: 'Annulé',
    deleted: 'Supprimé',
  }[state] || piece?.state || 'Inconnu';

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      <StatusBadge status={state} label={config} />
      {(piece?._business_statuses || getPieceBusinessStatuses(piece)).map((status) => {
        const item = businessStatusConfig[status];
        return item ? (
          <StatusBadge key={status} status={status} label={item.text} />
        ) : null;
      })}
    </div>
  );
};

const PaymentBadge = ({ state }) => {
  const config = {
    not_paid: { text: 'Non payé', className: 'bg-gray-100 text-gray-700' },
    paid: { text: 'Payé', className: 'bg-green-100 text-green-700' },
    partial: { text: 'Partiel', className: 'bg-yellow-100 text-yellow-700' },
  }[state] || { text: state || '—', className: 'bg-gray-100 text-gray-700' };
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium ${config.className}`}>
      {config.text}
    </span>
  );
};

const PartnerContextualContent = ({ partner, entityId }) => {
  const [details, setDetails] = useState(partner);
  const [loading, setLoading] = useState(Boolean(partner?.id));
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    if (!partner?.id) {
      setLoading(false);
      return () => { current = false; };
    }

    partenairesService.getById(partner.id, entityId)
      .then((response) => {
        if (!current) return;
        setDetails(response?.data?.data || response?.data || partner);
      })
      .catch(() => {
        if (current) setError('Les informations complètes du partenaire ne sont pas disponibles.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => { current = false; };
  }, [entityId, partner]);

  const name = details?.raison_sociale || details?.nom || details?.name || partner?.displayName || 'Partenaire';
  const fields = [
    ['Type', details?.type_partenaire || details?.type || details?.nature],
    ['Email', details?.email],
    ['Téléphone', details?.telephone || details?.phone || details?.mobile],
    ['Identifiant fiscal', details?.numero_ifu || details?.ifu || details?.tax_id],
    ['Adresse', details?.adresse || details?.address],
  ].filter(([, value]) => Boolean(value));

  return (
    <section className="somane-contextual-record">
      <div className="somane-contextual-record__identity">
        <span aria-hidden="true">{name.trim().slice(0, 2).toLocaleUpperCase('fr')}</span>
        <div><h3>{name}</h3><p>Fiche partenaire liée</p></div>
      </div>
      {loading && <p className="somane-contextual-record__message" role="status">Chargement des informations…</p>}
      {error && <p className="somane-contextual-record__message" role="status">{error}</p>}
      {fields.length > 0 && (
        <dl className="somane-contextual-record__fields">
          {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
      {!loading && !fields.length && <p className="somane-contextual-record__message">Aucune coordonnée complémentaire disponible.</p>}
    </section>
  );
};

const PartnerDisplay = ({ partner, onOpen }) => {
  if (!partner) return <span className="text-xs text-gray-400">—</span>;
  const name = partner.displayName || partner.raison_sociale || partner.nom || partner.name || 'Partenaire';
  if (partner.id && onOpen) {
    return (
      <button
        type="button"
        className="somane-related-record-link"
        title={`Consulter la fiche de ${name} sans quitter cette page`}
        onClick={(event) => { event.stopPropagation(); onOpen(partner); }}
      >
        <span className="somane-related-record-link__name">{name}</span>
        {partner.email && <span className="somane-related-record-link__detail">{partner.email}</span>}
      </button>
    );
  }
  return (
    <div className="min-w-0 leading-tight" title={[name, partner.email].filter(Boolean).join(' - ')}>
      <div className="truncate text-xs font-medium text-gray-800">{name}</div>
      {partner.email && <div className="truncate text-[10px] text-gray-400">{partner.email}</div>}
    </div>
  );
};

const AmountDisplay = ({ value, currency, tone = 'default' }) => {
  const tones = {
    default: 'text-gray-800',
    tax: 'text-blue-700',
    total: 'text-red-700',
  };
  return (
    <span className={`whitespace-nowrap text-xs font-medium ${tones[tone]}`}>
      {formatAmount(value)} <span className="text-[10px] font-normal text-gray-400">{currency}</span>
    </span>
  );
};

const referentialCache = new Map();
const referentialValueCache = new Map();

const getEntityCurrencyCode = (entity, entityId) => {
  const entityCurrency = entity?.devise_details
    || (entity?.devise && typeof entity.devise === 'object' ? entity.devise : null)
    || (entity?.currency && typeof entity.currency === 'object' ? entity.currency : null);
  const currencyId = entityCurrency?.id ?? entity?.devise ?? entity?.currency;
  const cachedCurrency = currencyId
    ? referentialValueCache.get(businessCacheKey('pieces:referentials', entityId))?.currenciesMap?.[String(currencyId)]
    : null;
  return entityCurrency?.code
    || entityCurrency?.symbole
    || cachedCurrency?.code
    || cachedCurrency?.symbole
    || 'XOF';
};

const buildReferentialData = (partnersResponse, journalsResponse, currenciesResponse, taxesResponse) => {
  const partners = normalizeApiList(partnersResponse);
  const journals = normalizeApiList(journalsResponse);
  const currencies = normalizeApiList(currenciesResponse);
  const taxes = normalizeApiList(taxesResponse);

  return {
    partners,
    journals,
    partnersMap: Object.fromEntries(partners.map((partner) => [String(partner.id), {
      ...partner,
      displayName: partner.raison_sociale || partner.nom || partner.name || 'Partenaire',
    }])),
    journalsMap: Object.fromEntries(journals.map((journal) => [String(journal.id), journal])),
    currenciesMap: Object.fromEntries(currencies.map((currency) => [String(currency.id), currency])),
    taxesMap: Object.fromEntries(taxes.map((tax) => [String(tax.id), tax])),
  };
};

const getReferentialData = (entityId) => {
  const cacheKey = businessCacheKey('pieces:referentials', entityId);
  if (referentialCache.has(cacheKey)) return referentialCache.get(cacheKey);

  const request = Promise.all([
    piecesService.getPartners(entityId),
    piecesService.getJournals(entityId),
    piecesService.getDevises(entityId),
    piecesService.getTaxes ? piecesService.getTaxes(entityId) : Promise.resolve([]),
  ])
    .then((responses) => {
      const data = buildReferentialData(...responses);
      referentialValueCache.set(cacheKey, data);
      return data;
    })
    .catch((error) => {
      referentialCache.delete(cacheKey);
      throw error;
    });

  referentialCache.set(cacheKey, request);
  return request;
};

const enrichPieces = (rawPieces, referentials = {}) => rawPieces.map((piece) => {
  const getId = (value) => (value && typeof value === 'object' ? value.id : value);
  let partnerId = getId(piece.partner);
  if (!partnerId) partnerId = getId((piece.lines || []).find((line) => line.partner)?.partner);
  const journalId = getId(piece.journal);
  const currencyId = getId(piece.currency);
  const partnerObject = piece.partner && typeof piece.partner === 'object' ? piece.partner : null;
  const journalObject = piece.journal && typeof piece.journal === 'object' ? piece.journal : null;
  const currencyObject = piece.currency && typeof piece.currency === 'object' ? piece.currency : null;

  const enrichedPiece = {
    ...piece,
    ...calculateAmounts(piece, referentials.taxesMap || {}),
    state: normalizeMoveState(piece.state),
    partner_detail: referentials.partnersMap?.[String(partnerId)] || piece.partner_detail || partnerObject,
    journal_detail: referentials.journalsMap?.[String(journalId)] || piece.journal_detail || journalObject,
    currency_detail: referentials.currenciesMap?.[String(currencyId)] || piece.currency_detail || currencyObject,
    lines: Array.isArray(piece.lines) ? piece.lines : [],
  };

  enrichedPiece._business_statuses = getPieceBusinessStatuses(enrichedPiece);
  const partner = getPartnerDisplay(enrichedPiece);
  enrichedPiece._search_text = normalizeText([
    enrichedPiece.name,
    enrichedPiece.ref,
    getJournalCode(enrichedPiece),
    getJournalName(enrichedPiece),
    partner?.displayName,
    partner?.email,
    enrichedPiece.payment_state,
    enrichedPiece.state,
    ...enrichedPiece._business_statuses,
  ].filter(Boolean).join(' '));
  return enrichedPiece;
});

export default function PiecesComptablesList() {
  const navigate = useNavigate();
  const { data: routeFailure } = useRouteBootstrap(['piecesIndexError']);
  const { openContextualPanel } = useContextualPanel();
  const { activeEntity } = useEntity();
  const { configuration, loading: uiConfigurationLoading } = useUi();
  const indexViewConfiguration = useMemo(
    () => resolveIndexViewConfiguration(configuration, ACCOUNT_MOVE_MODEL, PIECES_INDEX_VIEW_FALLBACKS),
    [configuration],
  );
  const configuredList = useMemo(
    () => getConfiguredModelView(configuration, ACCOUNT_MOVE_MODEL, 'list', {
      preferredViewKey: 'somane_ui.accounting_accountmove_tree',
    }),
    [configuration],
  );
  const modelFieldDefinitions = useMemo(
    () => configuration?.model_views?.[ACCOUNT_MOVE_MODEL]?.fields || [],
    [configuration],
  );
  const visibleSelectionManaged = useRef(false);
  const configuredDateField = configuredList?.fields?.find((field) => field.name === 'date');
  const entityId = activeEntity?.id;
  const loadRequestRef = useRef(0);
  const [initialCachedData] = useState(() => readPiecesDataCache(entityId));
  const [initialQueryData] = useState(() => readPiecesIndexBootstrap(entityId));
  const initialQueryReferentials = useMemo(() => (initialQueryData ? buildReferentialData(
    initialQueryData.partners.rows,
    initialQueryData.journals.rows,
    initialQueryData.currencies.rows,
    initialQueryData.taxes.rows,
  ) : null), [initialQueryData]);
  const initialQueryPieces = useMemo(() => initialQueryData
    ? enrichPieces(initialQueryData.page.rows, initialQueryReferentials)
    : null, [initialQueryData, initialQueryReferentials]);

  const [pieces, setPieces] = useState(() => (
    initialCachedData?.pieces || initialQueryPieces || []
  ));
  const [loading, setLoading] = useState(() => Boolean(entityId && !initialCachedData && !initialQueryPieces));
  const [error, setError] = useState(() => routeFailure?.piecesIndexError || '');
  const [success, setSuccess] = useState('');
  const [actionLoading, setActionLoading] = useState('');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selectedPieceIds, setSelectedPieceIds] = useState([]);
  const [activeFilters, setActiveFilters] = useState([]);
  const [dateDisplayMode, setDateDisplayMode] = useState('accounting');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(piecesIndex.features.pagination.defaultPageSize);
  const [visibleColumnIds, setVisibleColumnIds] = useState(DEFAULT_VISIBLE_COLUMN_IDS);
  const [partnerOptions, setPartnerOptions] = useState(() => initialQueryReferentials?.partners || []);
  const [journalOptions, setJournalOptions] = useState(() => initialQueryReferentials?.journals || []);

  const loadPiecePreview = useCallback(async (piece) => {
    if (Array.isArray(piece.lines) && piece.lines.length) return piece;
    const cacheKey = businessCacheKey(`pieces:preview:${piece.id}`, entityId);
    if (piecePreviewCache.has(cacheKey)) return piecePreviewCache.get(cacheKey);
    if (piecePreviewRequestCache.has(cacheKey)) return piecePreviewRequestCache.get(cacheKey);

    const request = piecesService.getById(piece.id, entityId)
      .then((response) => response?.data?.id ? response.data : (response?.id ? response : response?.data || response))
      .then((detail) => {
        piecePreviewCache.set(cacheKey, detail);
        return detail;
      })
      .finally(() => piecePreviewRequestCache.delete(cacheKey));
    piecePreviewRequestCache.set(cacheKey, request);
    return request;
  }, [entityId]);

  const loadPrintRows = useCallback(async (sourceRows) => Promise.all(sourceRows.map(async (row) => ({
    ...row,
    ...await loadPiecePreview(row),
  }))), [loadPiecePreview]);

  const rowPreview = useMemo(() => ({
    delay: piecesIndex.features.hoverPreview.delay,
    width: piecesIndex.features.hoverPreview.width,
    maxHeight: piecesIndex.features.hoverPreview.maxHeight,
    label: piecesIndex.features.hoverPreview.label,
    load: (piece, { signal } = {}) => piecesPreviewAdapter.getAccountLines(piece, entityId, { signal }),
    render: ({ row, data }) => (
      <EntityCard
        entity={piecesEntity}
        record={{ ...row, ...data }}
        onAction={{ open: (piece) => navigate(`/comptabilite/pieces/${piece.id}`) }}
      />
    ),
  }), [entityId, navigate]);

  const loadData = useCallback(async (force = false) => {
    if (force) {
      piecePreviewCache.clear();
      piecesPreviewAdapter.clear(entityId);
    }
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    let firstPageDisplayed = false;

    if (!entityId) {
      setPieces([]);
      setLoading(false);
      setError('Veuillez sélectionner une entité pour voir les pièces comptables.');
      return;
    }

    const cachedData = readPiecesDataCache(entityId);
    const sharedBootstrap = readPiecesIndexBootstrap(entityId);
    if (cachedData) {
      setPieces(cachedData.pieces);
      setLoading(false);
    } else if (sharedBootstrap) {
      const referentials = buildReferentialData(
        sharedBootstrap.partners.rows,
        sharedBootstrap.journals.rows,
        sharedBootstrap.currencies.rows,
        sharedBootstrap.taxes.rows,
      );
      setPieces(enrichPieces(sharedBootstrap.page.rows, referentials));
      setPartnerOptions(referentials.partners);
      setJournalOptions(referentials.journals);
      setLoading(false);
    } else {
      setPieces([]);
      setLoading(true);
    }
    setSelectedPieceIds([]);

    try {
      setError('');

      const bootstrap = await loadPiecesIndexBootstrap(entityId);
      if (loadRequestRef.current !== requestId) return;

      const firstPage = normalizeApiPage(bootstrap.page);
      const knownReferentials = buildReferentialData(
        bootstrap.partners.rows,
        bootstrap.journals.rows,
        bootstrap.currencies.rows,
        bootstrap.taxes.rows,
      );
      const referentialCacheKey = businessCacheKey('pieces:referentials', entityId);
      referentialValueCache.set(referentialCacheKey, knownReferentials);
      setPartnerOptions(knownReferentials.partners);
      setJournalOptions(knownReferentials.journals);
      const firstPieces = enrichPieces(firstPage.results, knownReferentials);
      setPieces(firstPieces);
      writePiecesDataCache(entityId, firstPieces);
      setLoading(false);
      firstPageDisplayed = true;

      // Le navigateur peint d'abord les premières lignes. Les requêtes moins
      // urgentes ne ralentissent donc plus l'arrivée de la liste à l'écran.
      await waitForBrowserIdle();
      if (loadRequestRef.current !== requestId) return;

      const effectivePageSize = firstPage.results.length || PIECES_PAGE_SIZE;
      const pageCount = firstPage.hasPagination
        ? Math.max(1, Math.ceil(firstPage.count / effectivePageSize))
        : 1;
      const remainingPieces = await loadRemainingPiecePages(entityId, pageCount, force);
      if (loadRequestRef.current !== requestId) return;

      const rawPieces = remainingPieces.length
        ? [...firstPage.results, ...remainingPieces]
        : firstPage.results;
      const piecesWithKnownReferentials = remainingPieces.length
        ? enrichPieces(rawPieces, knownReferentials)
        : firstPieces;
      setPieces(piecesWithKnownReferentials);
      writePiecesDataCache(entityId, piecesWithKnownReferentials);

      const enrichedPieces = enrichPieces(rawPieces, knownReferentials);
      setPieces(enrichedPieces);
      writePiecesDataCache(entityId, enrichedPieces);
    } catch (loadError) {
      if (loadRequestRef.current !== requestId) return;
      console.error('Erreur chargement pièces:', loadError);
      setError((cachedData || firstPageDisplayed)
        ? 'Impossible d\'actualiser les pièces comptables. La dernière liste disponible reste affichée.'
        : 'Impossible de charger les pièces comptables.');
      if (!cachedData && !firstPageDisplayed) setPieces([]);
    } finally {
      if (loadRequestRef.current === requestId) setLoading(false);
    }
  }, [entityId]);

  useEffect(() => {
    if (routeFailure?.piecesIndexError) return undefined;
    loadData();
    return () => {
      loadRequestRef.current += 1;
    };
  }, [loadData, routeFailure]);

  const toggleFilter = useCallback((filter) => {
    setActiveFilters((previous) => {
      const exists = previous.some((item) => item.id === filter.id);
      return exists ? previous.filter((item) => item.id !== filter.id) : [...previous, filter];
    });
    setCurrentPage(1);
  }, []);

  const hasFilter = useCallback((id) => activeFilters.some((filter) => filter.id === id), [activeFilters]);

  const filteredPieces = useMemo(() => {
    const query = normalizeText(deferredSearch);
    return pieces.filter((piece) => {
      const partner = getPartnerDisplay(piece);
      const businessStatuses = piece._business_statuses || getPieceBusinessStatuses(piece);
      const searchable = piece._search_text || '';

      if (query && !searchable.includes(query)) return false;

      return activeFilters.every((filter) => {
        if (filter.kind === 'state') return normalizeMoveState(piece.state) === filter.value;
        if (filter.kind === 'business') return businessStatuses.includes(filter.value);
        if (filter.kind === 'payment') return String(piece.payment_state || 'not_paid') === filter.value;
        if (filter.kind === 'journal') return String(piece.journal_detail?.id || piece.journal?.id || piece.journal) === filter.value;
        if (filter.kind === 'partner') return String(partner?.id || piece.partner?.id || piece.partner) === filter.value;
        if (filter.kind === 'accounting-date') {
          const date = dateDisplayMode === 'registration'
            ? piece.registration_date || piece.create_date || piece.created_at || piece.date_created || piece.write_date
            : piece.date;
          return String(date || '').slice(0, 10) === filter.value;
        }
        return true;
      });
    });
  }, [activeFilters, dateDisplayMode, deferredSearch, pieces]);
  const printRows = selectedPieceIds.length
    ? filteredPieces.filter((piece) => selectedPieceIds.includes(piece.id))
    : filteredPieces;

  const pageSummary = useMemo(() => {
    const systemCurrency = getEntityCurrencyCode(activeEntity, entityId);
    const totals = {
      amount_untaxed: 0,
      amount_tax: 0,
      amount_total: 0,
    };
    filteredPieces.forEach((piece) => {
      Object.keys(totals).forEach((field) => {
        totals[field] += Number(piece[field]) || 0;
      });
    });

    return piecesIndex.features.summary.items.map(({ id, label, field }) => ({
      id,
      label,
      value: `${formatCompactAmount(totals[field])} ${systemCurrency}`,
      title: `${formatAmount(totals[field])} ${systemCurrency}`,
    }));
  }, [activeEntity, entityId, filteredPieces]);

  const recordNavigatorRecords = useMemo(() => filteredPieces.map((piece) => ({
    id: piece.id,
    label: piece.name || `Pièce #${piece.id}`,
    detail: [
      getJournalName(piece),
      formatListDate(getPieceDateByMode(piece, dateDisplayMode)),
    ].filter((value) => value && value !== '—').join(' · '),
  })), [dateDisplayMode, filteredPieces]);

  const runAction = useCallback(async (actionId, callback, successMessage) => {
    try {
      setActionLoading(actionId);
      setError('');
      await callback();
      setSelectedPieceIds([]);
      setSuccess(successMessage);
      await loadData(true);
    } catch (actionError) {
      setError(getActionErrorMessage(actionError, 'Action impossible.'));
    } finally {
      setActionLoading('');
    }
  }, [loadData]);

  const getSelectedPieces = useCallback(() => {
    const selected = new Set(selectedPieceIds.map(String));
    return pieces.filter((piece) => selected.has(String(piece.id)));
  }, [pieces, selectedPieceIds]);

  const handleBulkValidate = useCallback(async () => {
    const selected = getSelectedPieces();
    if (selected.some((piece) => normalizeMoveState(piece.state) !== 'draft')) {
      setError('Seules les pièces en brouillon peuvent être validées.');
      return;
    }
    if (!window.confirm(`Valider ${selected.length} pièce(s) ?`)) return;
    await runAction('validate', async () => {
      const { apiClient } = await import('../../services');
      await Promise.all(selected.map((piece) => apiClient.post(`compta/moves/${piece.id}/post/`, {})));
    }, `${selected.length} pièce(s) comptabilisée(s).`);
  }, [getSelectedPieces, runAction]);

  const handleBulkCancel = useCallback(async () => {
    const selected = getSelectedPieces();
    if (selected.some((piece) => !['draft', 'posted'].includes(normalizeMoveState(piece.state)))) {
      setError('Seules les pièces brouillon ou comptabilisées peuvent être annulées.');
      return;
    }
    if (!window.confirm(`Annuler ${selected.length} pièce(s) ?`)) return;
    await runAction('cancel', async () => {
      const { apiClient } = await import('../../services');
      await Promise.all(selected.map((piece) => apiClient.post(`compta/moves/${piece.id}/cancel/`, {})));
    }, `${selected.length} pièce(s) annulée(s).`);
  }, [getSelectedPieces, runAction]);

  const handleDuplicate = useCallback(async () => {
    const selected = getSelectedPieces();
    if (selected.some((piece) => normalizeMoveState(piece.state) === 'deleted')) {
      setError('Une pièce supprimée ne peut pas être dupliquée.');
      return;
    }
    if (!window.confirm(`Dupliquer ${selected.length} pièce(s) ?`)) return;
    await runAction('duplicate', async () => {
      const { apiClient } = await import('../../services');
      await Promise.all(selected.map((piece) => apiClient.post(`compta/moves/${piece.id}/duplicate/`, {})));
    }, `${selected.length} pièce(s) dupliquée(s).`);
  }, [getSelectedPieces, runAction]);

  const handleReverse = useCallback(async () => {
    const selected = getSelectedPieces();
    if (selected.some((piece) => normalizeMoveState(piece.state) !== 'posted')) {
      setError('Seules les pièces comptabilisées peuvent être extournées.');
      return;
    }
    const reason = window.prompt(
      "Motif de l'extourne",
      selected.length === 1 ? `Extourne de ${selected[0]?.name || 'la pièce'}` : `Extourne de ${selected.length} pièces`,
    );
    if (reason === null) return;
    await runAction('reverse', async () => {
      const { apiClient } = await import('../../services');
      await Promise.all(selected.map((piece) => apiClient.post(`compta/moves/${piece.id}/reverse/`, { reason })));
    }, `${selected.length} extourne(s) créée(s).`);
  }, [getSelectedPieces, runAction]);

  const handleDelete = useCallback(async () => {
    const selected = getSelectedPieces();
    if (selected.some((piece) => normalizeMoveState(piece.state) === 'deleted')) {
      setError('Certaines pièces sélectionnées sont déjà supprimées.');
      return;
    }
    if (!window.confirm(`Supprimer ${selected.length} pièce(s) ? Elles resteront consultables dans le filtre Supprimé.`)) return;
    await runAction('delete', async () => {
      const { apiClient } = await import('../../services');
      await Promise.all(selected.map(async (piece) => {
        if (piecesService.delete) return piecesService.delete(piece.id, entityId);
        return apiClient.delete(`compta/moves/${piece.id}/`);
      }));
    }, `${selected.length} pièce(s) supprimée(s).`);
  }, [entityId, getSelectedPieces, runAction]);

  const columns = useMemo(() => [
    {
      id: 'date',
      label: (
        <span className="inline-flex items-center gap-1">
          {dateDisplayMode === 'registration' ? "Date d'enregistrement" : 'Date comptable'}
          <span
            role="button"
            tabIndex={0}
            title="Changer le type de date"
            onClick={(event) => {
              event.stopPropagation();
              setDateDisplayMode((mode) => (mode === 'accounting' ? 'registration' : 'accounting'));
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                setDateDisplayMode((mode) => (mode === 'accounting' ? 'registration' : 'accounting'));
              }
            }}
            className="inline-flex h-5 w-5 items-center justify-center rounded text-gray-500 hover:bg-purple-100 hover:text-purple-700"
          >
            <FiCalendar size={11} />
          </span>
        </span>
      ),
      minWidth: 112,
      value: (piece) => getPieceDateByMode(piece, dateDisplayMode),
      sortValue: (piece) => getPieceDateByMode(piece, dateDisplayMode),
      render: (_, piece) => (configuredDateField?.display_widget || configuredDateField?.widget)
        ? <MetadataFieldDisplay value={getPieceDateByMode(piece, dateDisplayMode)} field={configuredDateField} entity={activeEntity} />
        : <span className="whitespace-nowrap text-xs">{formatListDate(getPieceDateByMode(piece, dateDisplayMode))}</span>,
    },
    {
      id: 'numero',
      label: 'N° Pièce',
      minWidth: 120,
      value: (piece) => piece.name || '',
      render: (_, piece) => (
        <div className="min-w-0 leading-tight" title={piece.name || '—'}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              navigate(`/comptabilite/pieces/${piece.id}`, { state: { recordNavigatorRecords } });
            }}
            className="block max-w-full truncate text-left text-xs font-semibold text-teal-700 transition-colors hover:text-purple-700 hover:underline"
            title={`Ouvrir la pièce ${piece.name || ''}`}
          >
            {piece.name || '—'}
          </button>
        </div>
      ),
    },
    {
      id: 'journal_name',
      label: 'Nom du journal',
      minWidth: 120,
      value: getJournalName,
      render: (_, piece) => (
        <span className="block truncate text-xs" title={getJournalName(piece)}>
          {getJournalName(piece)}
        </span>
      ),
    },
    {
      id: 'journal_prefix',
      label: 'Préfixe',
      minWidth: 70,
      value: getJournalCode,
      render: (_, piece) => (
        <span className="whitespace-nowrap font-mono text-xs font-semibold text-gray-700">
          {getJournalCode(piece)}
        </span>
      ),
    },
    {
      id: 'reference',
      label: 'Référence',
      minWidth: 90,
      value: (piece) => piece.ref || '',
      render: (_, piece) => <span className="block truncate text-xs" title={piece.ref || '—'}>{piece.ref || '—'}</span>,
    },
    {
      id: 'partenaire',
      label: 'Partenaire',
      minWidth: 130,
      value: (piece) => getPartnerDisplay(piece)?.displayName || '',
      render: (_, piece) => {
        const partner = getPartnerDisplay(piece);
        return (
          <PartnerDisplay
            partner={partner}
            onOpen={(selectedPartner) => openContextualPanel({
              title: 'Partenaire',
              size: 'sm',
              content: <PartnerContextualContent partner={selectedPartner} entityId={entityId} />,
              actions: selectedPartner.email ? [{
                id: 'copy-partner-email',
                label: 'Copier l’e-mail',
                icon: <FiCopy size={14} aria-hidden="true" />,
                successMessage: 'Adresse e-mail copiée.',
                onClick: () => copyTextToClipboard(selectedPartner.email),
              }] : [],
            })}
          />
        );
      },
    },
    {
      id: 'montant_ht',
      label: 'HT',
      minWidth: 105,
      align: 'right',
      value: (piece) => piece.amount_untaxed || 0,
      sortValue: (piece) => Number(piece.amount_untaxed) || 0,
      render: (_, piece) => <AmountDisplay value={piece.amount_untaxed} currency={getCurrencyCode(piece)} />,
    },
    {
      id: 'montant_taxes',
      label: 'Taxes',
      minWidth: 105,
      align: 'right',
      value: (piece) => piece.amount_tax || 0,
      sortValue: (piece) => Number(piece.amount_tax) || 0,
      render: (_, piece) => <AmountDisplay value={piece.amount_tax} currency={getCurrencyCode(piece)} tone="tax" />,
    },
    {
      id: 'montant_ttc',
      label: 'TTC',
      minWidth: 105,
      align: 'right',
      value: (piece) => piece.amount_total || 0,
      sortValue: (piece) => Number(piece.amount_total) || 0,
      render: (_, piece) => <AmountDisplay value={piece.amount_total} currency={getCurrencyCode(piece)} tone="total" />,
    },
    {
      id: 'etat',
      label: 'État',
      minWidth: 110,
      value: (piece) => [normalizeMoveState(piece.state), ...(piece._business_statuses || getPieceBusinessStatuses(piece))].join(' '),
      render: (_, piece) => <StateBadge piece={piece} />,
    },
    {
      id: 'paiement',
      label: 'Paiement',
      minWidth: 82,
      value: (piece) => piece.payment_state || '',
      render: (_, piece) => <PaymentBadge state={piece.payment_state} />,
    },
  ], [activeEntity, configuredDateField, dateDisplayMode, entityId, navigate, openContextualPanel, recordNavigatorRecords]);

  const displayColumns = useMemo(() => {
    const definitionsByName = new Map(modelFieldDefinitions.map((field) => [field.name, field]));
    const viewFieldsByName = new Map((configuredList?.fields || []).map((field) => [field.name, field]));
    const configuredColumns = applyConfiguredListColumns(
      columns,
      configuredList?.fields,
      ACCOUNT_MOVE_COLUMN_ALIASES,
    );
    const configuredIds = new Set(configuredColumns.map((column) => column.id));
    const orderedBaseColumns = [
      ...configuredColumns,
      ...columns.filter((column) => !configuredIds.has(column.id)),
    ].map((column) => {
      const fieldName = ACCOUNT_MOVE_FIELD_BY_COLUMN[column.id];
      if (!fieldName) return column;
      const metadataField = toDisplayField(
        definitionsByName.get(fieldName),
        viewFieldsByName.get(fieldName) || column.metadataField,
      );
      return metadataField ? { ...column, metadataField, searchLabel: metadataField.label } : column;
    });
    const alreadyRepresentedFields = new Set([
      ...Object.keys(ACCOUNT_MOVE_COLUMN_ALIASES),
      ...Object.values(ACCOUNT_MOVE_FIELD_BY_COLUMN),
    ]);
    const definitionsInViewOrder = (configuredList?.fields || [])
      .map((field) => definitionsByName.get(field.name))
      .filter((definition) => definition?.name && !alreadyRepresentedFields.has(definition.name));
    const fieldsConfiguredInView = new Set(definitionsInViewOrder.map((definition) => definition.name));
    const dynamicDefinitions = [
      ...definitionsInViewOrder,
      ...modelFieldDefinitions.filter((definition) => (
        definition.name
        && !alreadyRepresentedFields.has(definition.name)
        && !fieldsConfiguredInView.has(definition.name)
      )),
    ];
    const dynamicColumns = dynamicDefinitions
      .map((definition) => {
        const viewField = viewFieldsByName.get(definition.name);
        const metadataField = toDisplayField(definition, viewField);
        const type = metadataField.type;
        const minWidth = ['text', 'html', 'json'].includes(type)
          ? 190
          : ['many2many', 'one2many'].includes(type) ? 170
            : ['date', 'datetime'].includes(type) ? 130
              : ['integer', 'float', 'decimal', 'monetary'].includes(type) ? 120 : 135;
        return {
          id: definition.name,
          label: metadataField.label,
          searchLabel: metadataField.label,
          metadataField,
          minWidth,
          numeric: ['integer', 'float', 'decimal', 'monetary'].includes(type),
          value: (piece) => piece?.[definition.name],
          sortValue: (piece) => getColumnTextValue(piece?.[definition.name]),
          render: (value, piece) => (
            <MetadataFieldDisplay value={value} field={metadataField} entity={activeEntity} record={piece} />
          ),
        };
      });

    return [...orderedBaseColumns, ...dynamicColumns];
  }, [activeEntity, columns, configuredList, modelFieldDefinitions]);

  const configuredColumnIds = useMemo(() => configuredList?.fields?.map((field) => (
    ACCOUNT_MOVE_COLUMN_ALIASES[field.name] || field.name
  )).filter((id) => displayColumns.some((column) => column.id === id)), [configuredList, displayColumns]);

  useEffect(() => {
    if (!visibleSelectionManaged.current && configuredColumnIds?.length) {
      setVisibleColumnIds(configuredColumnIds);
    }
  }, [configuredColumnIds, configuredList?.view?.id]);

  const handleVisibleColumnsChange = useCallback((ids) => {
    visibleSelectionManaged.current = true;
    setVisibleColumnIds(ids);
  }, []);
  const renderFilters = useCallback(({ close }) => (
    <FilterPanel>
      <FilterSection title={PIECES_FILTER_LABEL.state} bordered={false}>
        <FilterOptions>
          {[
            { id: 'state:draft', kind: 'state', value: 'draft', label: 'Brouillon' },
            { id: 'state:posted', kind: 'state', value: 'posted', label: 'Comptabilisé' },
            { id: 'state:cancel', kind: 'state', value: 'cancel', label: 'Annulé' },
            { id: 'state:deleted', kind: 'state', value: 'deleted', label: 'Supprimé' },
          ].map((filter) => (
            <FilterOption
              key={filter.id}
              active={hasFilter(filter.id)}
              onClick={() => toggleFilter(filter)}
            >
              {filter.label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>

      <FilterSection title={PIECES_FILTER_LABEL.operations}>
        <FilterOptions>
          {[
            { id: 'business:duplicated', kind: 'business', value: 'duplicated', label: 'Dupliquée' },
            { id: 'business:reversal', kind: 'business', value: 'reversal', label: 'Extourne' },
            { id: 'business:reversed', kind: 'business', value: 'reversed', label: 'Extournée' },
          ].map((filter) => (
            <FilterOption
              key={filter.id}
              active={hasFilter(filter.id)}
              onClick={() => toggleFilter(filter)}
            >
              {filter.label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>

      <FilterSection title={PIECES_FILTER_LABEL.payment}>
        <FilterOptions>
          {[
            { id: 'payment:not_paid', kind: 'payment', value: 'not_paid', label: 'Non payé' },
            { id: 'payment:partial', kind: 'payment', value: 'partial', label: 'Paiement partiel' },
            { id: 'payment:paid', kind: 'payment', value: 'paid', label: 'Payé' },
          ].map((filter) => (
            <FilterOption
              key={filter.id}
              active={hasFilter(filter.id)}
              onClick={() => toggleFilter(filter)}
            >
              {filter.label}
            </FilterOption>
          ))}
        </FilterOptions>
      </FilterSection>

      <FilterSection title={PIECES_FILTER_LABEL.date}>
        <FilterOptions>
          {[
            { value: 'accounting', label: 'Date comptable' },
            { value: 'registration', label: "Date d'enregistrement" },
          ].map((option) => (
            <FilterOption
              key={option.value}
              active={dateDisplayMode === option.value}
              onClick={() => setDateDisplayMode(option.value)}
            >
              {option.label}
            </FilterOption>
          ))}
        </FilterOptions>

        {journalOptions.length > 0 && (
          <FilterSection title={PIECES_FILTER_LABEL.journal} className="mt-2">
            <FilterOptions>
              {journalOptions.map((journal) => {
                const id = `journal:${journal.id}`;
                return (
                  <FilterOption
                    key={id}
                    active={hasFilter(id)}
                    onClick={() => toggleFilter({ id, kind: 'journal', value: String(journal.id), label: journal.name || journal.nom || journal.code })}
                  >
                    {journal.name || journal.nom || journal.code}
                  </FilterOption>
                );
              })}
            </FilterOptions>
          </FilterSection>
        )}

        {partnerOptions.length > 0 && (
          <FilterSection title={PIECES_FILTER_LABEL.partner} className="mt-2">
            <FilterOptions>
              {partnerOptions.map((partner) => {
                const id = `partner:${partner.id}`;
                const label = partner.raison_sociale || partner.nom || partner.name || 'Partenaire';
                return (
                  <FilterOption
                    key={id}
                    active={hasFilter(id)}
                    onClick={() => toggleFilter({ id, kind: 'partner', value: String(partner.id), label })}
                  >
                    {label}
                  </FilterOption>
                );
              })}
            </FilterOptions>
          </FilterSection>
        )}
      </FilterSection>

      {(activeFilters.length > 0 || search.trim()) && (
        <FilterSection>
          <FilterClear
            onClick={() => {
              setActiveFilters([]);
              setSearch('');
              setCurrentPage(1);
              close();
            }}
          />
        </FilterSection>
      )}
    </FilterPanel>
  ), [activeFilters.length, dateDisplayMode, hasFilter, journalOptions, partnerOptions, search, toggleFilter]);

  const selectionActions = useMemo(() => {
    const actions = {
      validate: {
        label: actionLoading === 'validate' ? 'Validation...' : 'Comptabiliser',
        variant: 'success',
        disabled: Boolean(actionLoading),
        onClick: handleBulkValidate,
      },
      cancel: {
        label: actionLoading === 'cancel' ? 'Annulation...' : 'Annuler',
        variant: 'danger',
        disabled: Boolean(actionLoading),
        onClick: handleBulkCancel,
      },
      duplicate: {
        label: actionLoading === 'duplicate' ? 'Duplication...' : 'Dupliquer',
        icon: <FiCopy size={13} />,
        disabled: Boolean(actionLoading),
        onClick: handleDuplicate,
      },
      reverse: {
        label: actionLoading === 'reverse' ? 'Extourne...' : 'Extourner',
        icon: <FiRotateCcw size={13} />,
        disabled: Boolean(actionLoading),
        onClick: handleReverse,
      },
      delete: {
        label: actionLoading === 'delete' ? 'Suppression...' : 'Supprimer',
        icon: <FiTrash2 size={13} />,
        variant: 'danger',
        disabled: Boolean(actionLoading),
        onClick: handleDelete,
      },
    };
    return piecesIndex.features.bulkActions.actions.map(({ key }) => ({ id: key, ...actions[key] }));
  }, [actionLoading, handleBulkCancel, handleBulkValidate, handleDelete, handleDuplicate, handleReverse]);

  const memoryState = useMemo(() => ({
    activeFilters,
    dateDisplayMode,
  }), [activeFilters, dateDisplayMode]);

  const restoreMemoryState = useCallback((customState, savedState) => {
    if (Array.isArray(customState?.activeFilters)) setActiveFilters(customState.activeFilters);
    if (customState?.dateDisplayMode) setDateDisplayMode(customState.dateDisplayMode);
    if (Array.isArray(savedState?.visibleColumnIds) && savedState.visibleColumnIds.length) {
      visibleSelectionManaged.current = true;
      const restoredColumns = savedState.visibleColumnIds.flatMap((columnId) => (
        columnId === 'type_journal' ? ['journal_name', 'journal_prefix'] : [columnId]
      ));
      setVisibleColumnIds([...new Set(restoredColumns)]);
    }
  }, []);

  const applyFavoriteState = useCallback((customState) => {
    if (Array.isArray(customState?.activeFilters)) setActiveFilters(customState.activeFilters);
    if (customState?.dateDisplayMode) setDateDisplayMode(customState.dateDisplayMode);
    setCurrentPage(1);
  }, []);

  const handleRowClick = useCallback((piece, context) => {
    if (context?.event?.defaultPrevented) return;
    navigate(`/comptabilite/pieces/${piece.id}`, { state: { recordNavigatorRecords } });
  }, [navigate, recordNavigatorRecords]);

  // Ne pas afficher les colonnes de secours avant l'arrivée de la vue IrUiView :
  // elles seraient remplacées quelques secondes après par l'ordre/libellé configuré.
  if (uiConfigurationLoading && !configuration) {
    return (
      <section role="status" aria-label="Chargement de la liste des pièces comptables" aria-busy="true" className="flex min-h-40 flex-col border-x border-b border-gray-300 bg-white">
        <div className="flex min-h-10 items-center gap-3 border-b border-gray-200 px-4 py-1">
          <div className="h-8 w-32 animate-pulse rounded bg-gray-200" />
          <div className="h-8 min-w-40 flex-1 animate-pulse rounded bg-gray-100" />
          <div className="h-8 w-24 animate-pulse rounded bg-gray-100" />
        </div>
        <div className="grid grid-cols-8 gap-px bg-gray-200 p-px">
          {Array.from({ length: 8 }, (_, index) => <div key={index} className="h-10 animate-pulse bg-gray-100" />)}
        </div>
        <div className="flex flex-1 items-center justify-center text-sm text-gray-500">Chargement de la vue comptable…</div>
      </section>
    );
  }

  return (
    <UnifiedIndexPage
      title="Pièces comptables"
      modelName={ACCOUNT_MOVE_MODEL}
      pageHeader={{
        summary: pageSummary,
        actions: [
          {
            id: 'data-tools',
            render: () => {
              const actions = {
                print: {
                  label: 'Imprimer',
                  icon: <FiPrinter size={15} aria-hidden="true" />,
                  onSelect: () => openContextualPanel({
                    title: 'Mise en page du document',
                    description: 'Aperçu et réglages du document imprimable',
                    size: 'lg',
                    content: <PiecesDataToolsPanel mode="print" rows={printRows} entity={activeEntity} loadDocumentRows={loadPrintRows} />,
                  }),
                },
                export: {
                  label: 'Exporter',
                  icon: <FiDownload size={15} aria-hidden="true" />,
                  onSelect: () => openContextualPanel({
                    title: 'Exporter les pièces',
                    description: 'Créer un fichier à partir des résultats courants',
                    size: 'md',
                    content: <PiecesDataToolsPanel mode="export" rows={filteredPieces} entity={activeEntity} />,
                  }),
                },
                import: {
                  label: 'Importer',
                  icon: <FiUpload size={15} aria-hidden="true" />,
                  onSelect: () => openContextualPanel({
                    title: 'Importer des pièces',
                    description: 'Vérification du fichier avant création des brouillons',
                    size: 'lg',
                    content: <PiecesDataToolsPanel mode="import" entity={activeEntity} onImported={() => loadData(true)} />,
                  }),
                },
              };
              return <DataToolsDropdown compact items={piecesIndex.features.titleActions.actions.map(({ key }) => ({ id: key, ...actions[key] }))} />;
            },
          },
        ],
      }}
      viewModes={indexViewConfiguration.viewModes}
      defaultViewMode={indexViewConfiguration.defaultViewMode || piecesIndex.features.views.defaultMode}
      viewModeDefinitions={indexViewConfiguration.resolvedViews}
      viewModeRenderers={{
        calendar: (context) => (
          <PiecesCalendarView
            {...context}
            dateDisplayMode={dateDisplayMode}
            onOpenDay={(day) => {
              const label = new Date(`${day}T00:00:00`).toLocaleDateString('fr-FR');
              setActiveFilters((current) => [
                ...current.filter((filter) => filter.id !== 'calendar-date'),
                { id: 'calendar-date', kind: 'accounting-date', value: day, label: `Date comptable : ${label}` },
              ]);
              setCurrentPage(1);
            }}
          />
        ),
        gantt: (context) => <PiecesGanttView {...context} dateDisplayMode={dateDisplayMode} />,
        pivot: (context) => <PiecesPivotView {...context} />,
        graph: (context) => <PiecesVolumeChartView {...context} dateDisplayMode={dateDisplayMode} />,
      }}
      rows={filteredPieces}
      columns={displayColumns}
      rowKey="id"
      loading={loading}
      error={error}
      onRetry={() => loadData(true)}
      success={success}
      onDismissError={() => setError('')}
      onDismissSuccess={() => setSuccess('')}
      emptyText={activeFilters.length || search.trim() ? 'Aucun résultat pour ces filtres' : piecesIndex.features.states.empty}
      loadingText={piecesIndex.features.states.loading}
      searchValue={search}
      onSearchChange={(value) => {
        setSearch(value);
        setCurrentPage(1);
      }}
      searchPlaceholder={piecesIndex.features.search.placeholder}
      filterChips={activeFilters.map((filter) => ({ id: filter.id, label: filter.label }))}
      onRemoveFilterChip={(chip) => setActiveFilters((previous) => previous.filter((filter) => filter.id !== chip.id))}
      renderFilters={renderFilters}
      groupByOptions={piecesIndex.features.grouping.fields.map(({ key, label }) => ({ id: key, label }))}
      favoriteState={memoryState}
      onApplyFavoriteState={applyFavoriteState}
      primaryAction={{
        label: 'Nouvelle pièce',
        icon: <FiPlus size={14} />,
        onClick: () => navigate('/comptabilite/pieces/create'),
      }}
      selectedRowKeys={selectedPieceIds}
      onSelectionChange={setSelectedPieceIds}
      selectionActions={selectionActions}
      renderSelectionSummary={() => <span>{selectedPieceIds.length} pièce(s) sélectionnée(s)</span>}
      onRowOpen={handleRowClick}
      rowPreview={rowPreview}
      page={currentPage}
      onPageChange={setCurrentPage}
      pageSize={itemsPerPage}
      onPageSizeChange={setItemsPerPage}
      pageSizeOptions={piecesIndex.features.pagination.pageSizeOptions}
      visibleColumnIds={visibleColumnIds.filter((id) => displayColumns.some((column) => column.id === id))}
      defaultVisibleColumnIds={configuredColumnIds?.length ? configuredColumnIds : DEFAULT_VISIBLE_COLUMN_IDS}
      onVisibleColumnsChange={handleVisibleColumnsChange}
      defaultSortColumn={piecesIndex.features.sorting.defaultField}
      defaultSortDirection={piecesIndex.features.sorting.defaultDirection}
      memoryKey={PIECES_MEMORY_KEY}
      memoryState={memoryState}
      onRestoreMemoryState={restoreMemoryState}
    />
  );
}
