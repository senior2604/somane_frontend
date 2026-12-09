import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiChevronLeft, FiChevronRight, FiDownload, FiPrinter, FiUpload } from 'react-icons/fi';
import { useContextualPanel } from '../../../../context/ContextualPanelContext';
import loadXlsx from '../../../../services/loadXlsx';
import { piecesService } from '../../services';
import { buildPrintPageCss, getPageDimensions } from './printPageSettings';

const SETTINGS_KEY = 'somane:print-layout:v1';
const IMPORT_FIELDS = ['date', 'journal_id', 'reference', 'partner_id', 'account_id', 'label', 'debit', 'credit'];
const numberValue = (value) => Number(String(value ?? 0).replace(/\s/g, '').replace(',', '.')) || 0;
const importAmount = (value) => {
  const normalized = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized) return 0;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
};
const textValue = (value) => String(value ?? '').trim();
const relationText = (value) => {
  if (value && typeof value === 'object') return value.display_name || value.displayName || value.raison_sociale || value.name || value.nom || value.code || '';
  return typeof value === 'string' ? value : '';
};
const formatDocumentDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
};
const formatDocumentAmount = (value) => numberValue(value).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
function getLogoPalette(source) {
  if (!source || typeof source !== 'string') return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 48;
        canvas.height = 48;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const scale = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const colors = new Map();
        for (let index = 0; index < pixels.length; index += 16) {
          const [red, green, blue, alpha] = pixels.slice(index, index + 4);
          if (alpha < 150) continue;
          const maximum = Math.max(red, green, blue);
          const minimum = Math.min(red, green, blue);
          if (maximum < 55 || maximum > 245 || maximum === minimum) continue;
          const key = [red, green, blue].map((channel) => Math.min(255, Math.floor(channel / 32) * 32 + 16)).join(',');
          colors.set(key, (colors.get(key) || 0) + 1);
        }
        const palette = [...colors.entries()].sort((first, second) => second[1] - first[1]).slice(0, 2);
        const toHex = (color) => `#${color.split(',').map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`;
        resolve(palette.length ? { accent: toHex(palette[0][0]), secondary: toHex((palette[1] || palette[0])[0]) } : null);
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = source;
  });
}
const getCurrencyCode = (record, entity) => {
  const relation = record?.currency_detail || record?.currency || entity?.devise_details || entity?.currency;
  const code = relation?.code || relation?.symbole || record?.currency_code || entity?.currency_code;
  if (code) return String(code);
  const label = String(record?.currency_label || '');
  return label.match(/[A-Z]{3}/)?.[0] || 'XOF';
};

function getDocumentLines(record, includeGenerated = false) {
  const raw = record?.lines || record?.line_ids || record?.lines_write || [];
  const lines = Array.isArray(raw) ? raw : [];
  if (includeGenerated) return lines;
  return lines.filter((line) => !(
    line.is_counterpart || line.is_partner_counterpart || line.is_tax_line || line.is_withholding_counterpart
    || line.is_auto_generated
    || /^(tva|de la taxe|retenue|contrepartie)\b/i.test(String(line.name || line.label || line.libelle || ''))
  ));
}

function getLineAmount(line) {
  const explicit = [line.price_subtotal, line.amount_untaxed, line.subtotal]
    .map((value) => value === null || value === undefined || value === '' ? null : numberValue(value))
    .find((value) => value !== null && value !== 0);
  if (explicit !== undefined) return explicit;
  const quantity = numberValue(line.quantity ?? line.qty);
  const unitPrice = numberValue(line.price_unit ?? line.unit_price);
  if (quantity && unitPrice) return quantity * unitPrice;
  return Math.max(Math.abs(numberValue(line.debit)), Math.abs(numberValue(line.credit)), Math.abs(numberValue(line.balance)));
}

function getInvoiceKind(record) {
  const type = String(record?.move_type || record?.document_type || '').toLowerCase();
  if (type.includes('refund') || type.includes('avoir')) return type.includes('in_') || type.includes('fourn') ? 'Avoir fournisseur' : 'Avoir client';
  if (type.includes('in_invoice') || type.includes('vendor') || type.includes('fourn')) return 'Facture fournisseur';
  if (type.includes('out_invoice') || type.includes('customer') || type.includes('client')) return 'Facture client';
  return 'Pièce comptable';
}

function getDocumentParty(record) {
  return [record?.partner_detail, record?.partner_name, record?.partner_label, record?.partenaire_name, record?.partenaire_label, record?.partner, record?.partenaire]
    .map(relationText)
    .find(Boolean) || '';
}

function getCompanyAddress(entity) {
  const address = [entity?.street || entity?.adresse || entity?.address, entity?.street2, entity?.zip || entity?.code_postal, entity?.city || entity?.ville, entity?.state_name, entity?.country_name || relationText(entity?.country)]
    .map((value) => String(value || '').trim())
    .filter((value) => value && !/^https?:\/\//i.test(value));
  return address.join(', ');
}

function cleanAddress(value) {
  return String(value || '').split(',').map((part) => part.trim()).filter((part) => (
    part && !/^https?:\/\//i.test(part) && !/^-?\d{1,3}\.\d{3,}$/.test(part)
  )).join(', ');
}

function InvoiceDocument({ record, entity, settings, preview = false }) {
  const companyName = entity?.raison_sociale || entity?.nom || entity?.name || entity?.display_name || 'Entité';
  const currency = getCurrencyCode(record, entity);
  const allLines = Array.isArray(record?.lines || record?.line_ids || record?.lines_write)
    ? (record.lines || record.line_ids || record.lines_write)
    : [];
  const title = getInvoiceKind(record);
  const isInvoice = title !== 'Pièce comptable';
  const lines = isInvoice ? getDocumentLines(record) : getDocumentLines(record, true);
  const lineTotal = lines.reduce((sum, line) => sum + getLineAmount(line), 0);
  const totalHt = record?.amount_untaxed !== undefined && (numberValue(record.amount_untaxed) !== 0 || lineTotal === 0) ? numberValue(record.amount_untaxed) : lineTotal;
  const totalTax = numberValue(record?.amount_tax ?? record?.tax_amount);
  const totalTtc = record?.amount_total !== undefined && (numberValue(record.amount_total) !== 0 || totalHt + totalTax === 0) ? numberValue(record.amount_total) : totalHt + totalTax;
  const moveType = String(record?.move_type || '').toLowerCase();
  const isVendorDocument = moveType.includes('in_') || moveType.includes('vendor') || moveType.includes('fourn');
  const isCredit = moveType.includes('refund') || moveType.includes('avoir');
  const hasDiscount = isInvoice && lines.some((line) => numberValue(line.discount ?? line.discount_percent) > 0);
  const debitTotal = allLines.reduce((sum, line) => sum + Math.abs(numberValue(line.debit)), 0);
  const creditTotal = allLines.reduce((sum, line) => sum + Math.abs(numberValue(line.credit)), 0);
  const logoCandidate = settings.logo || entity?.logo || entity?.logo_url || entity?.image_url || '';
  const logo = typeof logoCandidate === 'string' ? logoCandidate : '';
  const party = getDocumentParty(record);
  const partyAddress = [record?.partner_street || record?.partner_detail?.street || record?.partner_detail?.adresse, record?.partner_city || record?.partner_detail?.city, record?.partner_country || record?.partner_detail?.country_name]
    .filter((value) => value && !/^https?:\/\//i.test(String(value))).join(', ');
  const companyAddress = cleanAddress(settings.companyAddress ?? getCompanyAddress(entity));
  const displayedNumber = [record?.name, record?.number].find((value) => value && String(value).trim() !== '/');
  const sloganInHeader = ['light', 'striped', 'bubble', 'wave', 'folder'].includes(settings.layout);

  return (
    <article className={`somane-invoice-document somane-invoice-document--${settings.layout} somane-invoice-document--${settings.background}${isInvoice ? ' somane-invoice-document--commercial' : ' somane-invoice-document--accounting'}${preview ? ' somane-invoice-document--preview' : ''}`} style={{ '--somane-print-accent': settings.accent, '--somane-print-secondary': settings.secondary, '--somane-print-text': settings.textColor, '--somane-print-font': settings.font }}>
      {settings.watermark && <div className="somane-invoice-document__watermark" aria-hidden="true">{settings.watermark}</div>}
      <header className="somane-invoice-document__masthead">
        <div className="somane-invoice-document__issuer">
          {logo && <img src={logo} alt={`Logo ${companyName}`} className="somane-invoice-document__logo" />}
          <div className="somane-invoice-document__issuer-details">
            <strong>{companyName}</strong>
            {companyAddress && <span>{companyAddress}</span>}
            {sloganInHeader && settings.slogan && <span>{settings.slogan}</span>}
          </div>
        </div>
        <div className="somane-invoice-document__heading">
          <h1>{title}</h1>
          {displayedNumber && <strong className="somane-invoice-document__number">{displayedNumber}</strong>}
        </div>
      </header>

      <section className={`somane-invoice-document__parties${party ? '' : ' somane-invoice-document__parties--without-party'}`}>
        {party && <div className="somane-invoice-document__party">
          <span className="somane-invoice-document__label">{isInvoice ? (isCredit ? (isVendorDocument ? 'FOURNISSEUR' : 'CLIENT') : (isVendorDocument ? 'FOURNISSEUR' : 'FACTURÉ À')) : 'PARTENAIRE'}</span>
          <strong>{party}</strong>
          {partyAddress && <span>{partyAddress}</span>}
        </div>}
        <dl className="somane-invoice-document__facts">
          <div><dt>{isInvoice ? 'Date de facturation' : 'Date comptable'}</dt><dd>{formatDocumentDate(record?.invoice_date || record?.date)}</dd></div>
          {(record?.invoice_date_due || record?.date_maturity) && <div><dt>Échéance</dt><dd>{formatDocumentDate(record.invoice_date_due || record.date_maturity)}</dd></div>}
          {record?.ref && <div><dt>Référence</dt><dd>{record.ref}</dd></div>}
          {!isInvoice && (record?.journal_name || record?.journal_detail?.name) && <div><dt>Journal</dt><dd>{record.journal_name || record.journal_detail.name}</dd></div>}
        </dl>
      </section>

      <table className={`somane-invoice-document__lines${isInvoice ? ' somane-invoice-document__lines--commercial' : ' somane-invoice-document__lines--accounting'}${hasDiscount ? ' somane-invoice-document__lines--with-discount' : ''}`}>
        <thead>{isInvoice
          ? <tr><th>Désignation</th><th className="is-number">Qté</th><th className="is-number">Prix unitaire</th><th>Taxes</th>{hasDiscount && <th className="is-number">Remise</th>}<th className="is-number">Montant</th></tr>
          : <tr><th>Compte</th><th>Libellé</th><th className="is-number">Débit</th><th className="is-number">Crédit</th></tr>}
        </thead>
        <tbody>{lines.length ? lines.map((line, index) => {
          const quantity = line.quantity ?? line.qty ?? (isInvoice ? undefined : 1);
          const rawUnitPrice = line.price_unit ?? line.unit_price;
          const unitPrice = rawUnitPrice && numberValue(rawUnitPrice) !== 0 ? rawUnitPrice : (isInvoice && numberValue(quantity) > 0 ? getLineAmount(line) / numberValue(quantity) : rawUnitPrice);
          const description = line.name || line.label || line.libelle || line.description || line.account_label || line.account_name || 'Ligne';
          const account = line.account_label || line.account_name || line.account_code;
          const taxRelations = line.tax_ids || line.taxes || [];
          const taxLabel = line.tax_label || line.tax_name || (Array.isArray(taxRelations) ? taxRelations.map(relationText).filter(Boolean).join(', ') : relationText(taxRelations));
          const discount = numberValue(line.discount ?? line.discount_percent);
          return isInvoice
            ? <tr key={line.id || index}>
              <td><strong>{description}</strong></td>
              <td className="is-number">{quantity ?? '—'}</td>
              <td className="is-number">{unitPrice !== undefined && unitPrice !== '' ? `${formatDocumentAmount(unitPrice)} ${currency}` : '—'}</td>
              <td>{taxLabel || '—'}</td>
              {hasDiscount && <td className="is-number">{discount ? `${formatDocumentAmount(discount)} %` : '—'}</td>}
              <td className="is-number">{formatDocumentAmount(getLineAmount(line))} <span>{currency}</span></td>
            </tr>
            : <tr key={line.id || index}>
              <td><strong>{account || '—'}</strong></td>
              <td>{description}</td>
              <td className="is-number">{formatDocumentAmount(line.debit)} <span>{currency}</span></td>
              <td className="is-number">{formatDocumentAmount(line.credit)} <span>{currency}</span></td>
            </tr>;
        }) : <tr><td colSpan={isInvoice ? (hasDiscount ? 6 : 5) : 4}>Aucune ligne à afficher</td></tr>}</tbody>
      </table>

      <section className="somane-invoice-document__summary">
        <div className="somane-invoice-document__payment-note">
          {record?.notes || record?.note ? <><span className="somane-invoice-document__label">Note</span><p>{record.notes || record.note}</p></> : null}
          {(record?.payment_reference || record?.payment_ref) && <p><span className="somane-invoice-document__label">Communication de paiement</span>{record.payment_reference || record.payment_ref}</p>}
        </div>
        <dl className="somane-invoice-document__totals">
          {isInvoice ? <>
            <div><dt>Total hors taxes</dt><dd>{formatDocumentAmount(totalHt)} <span>{currency}</span></dd></div>
            <div><dt>Taxes</dt><dd>{formatDocumentAmount(totalTax)} <span>{currency}</span></dd></div>
            <div className="is-total"><dt>Total à payer</dt><dd>{formatDocumentAmount(totalTtc)} <span>{currency}</span></dd></div>
          </> : <>
            <div><dt>Total débit</dt><dd>{formatDocumentAmount(debitTotal)} <span>{currency}</span></dd></div>
            <div className="is-total"><dt>Total crédit</dt><dd>{formatDocumentAmount(creditTotal)} <span>{currency}</span></dd></div>
          </>}
        </dl>
      </section>

      <footer className="somane-invoice-document__footer">
        <div className="somane-invoice-document__footer-details">
          <span>{[entity?.phone || entity?.telephone, entity?.email || entity?.email_contact, settings.footer].filter(Boolean).join(' · ')}</span>
          {!sloganInHeader && settings.slogan && <span>{settings.slogan}</span>}
        </div>
        <small className="somane-invoice-document__signature">SomaneERP</small>
      </footer>
    </article>
  );
}

function readSettings(entityId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`${SETTINGS_KEY}:${entityId || 'default'}`) || '{}');
    return {
      layout: saved.layout || 'light',
      accent: saved.accent || '#243f91',
      accentCustomized: saved.accentCustomized ?? false,
      secondary: saved.secondary || '#00a0c6',
      secondaryCustomized: saved.secondaryCustomized ?? false,
      textColor: saved.textColor || '#263445',
      background: saved.background || 'white',
      font: saved.font || 'Lato, Arial, sans-serif',
      paperFormat: saved.paperFormat || 'A4',
      orientation: saved.orientation || 'portrait',
      margins: saved.margins || 'normal',
      companyAddress: Object.prototype.hasOwnProperty.call(saved, 'companyAddress') ? saved.companyAddress : null,
      slogan: saved.slogan || '',
      footer: saved.footer || '',
      logo: saved.logo || '',
      watermark: saved.watermark || '',
    };
  } catch {
    return { layout: 'light', accent: '#243f91', accentCustomized: false, secondary: '#00a0c6', secondaryCustomized: false, textColor: '#263445', background: 'white', font: 'Lato, Arial, sans-serif', paperFormat: 'A4', orientation: 'portrait', margins: 'normal', companyAddress: null, slogan: '', footer: '', logo: '', watermark: '' };
  }
}

async function saveFile(workbook, name) {
  const XLSX = await loadXlsx();
  XLSX.writeFile(workbook, name);
}

function PrintDocument({ rows, entity, settings }) {
  return createPortal(
    <main className="somane-print-root">
      {rows.map((row, index) => <InvoiceDocument key={row.id || index} record={row} entity={entity} settings={settings} />)}
    </main>,
    document.body,
  );
}

async function printDocumentFrame(settings) {
  const source = document.querySelector('.somane-print-root');
  if (!source) return;
  const frame = document.createElement('iframe');
  frame.setAttribute('title', 'Document à imprimer');
  Object.assign(frame.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', border: '0', opacity: '0', pointerEvents: 'none', zIndex: '-1' });
  document.body.appendChild(frame);
  const printDocument = frame.contentDocument;
  const base = printDocument.createElement('base');
  base.href = document.baseURI;
  printDocument.head.appendChild(base);
  const stylesheetLoads = [];
  document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((styleNode) => {
    const clone = styleNode.cloneNode(true);
    if (clone.tagName === 'LINK') {
      stylesheetLoads.push(new Promise((resolve) => {
        clone.addEventListener('load', resolve, { once: true });
        clone.addEventListener('error', resolve, { once: true });
        window.setTimeout(resolve, 10000);
      }));
    }
    printDocument.head.appendChild(clone);
  });
  await Promise.all(stylesheetLoads);
  const printOverrides = printDocument.createElement('style');
  printOverrides.textContent = buildPrintPageCss(settings);
  printDocument.head.appendChild(printOverrides);
  const printRoot = source.cloneNode(true);
  printDocument.body.appendChild(printRoot);
  printDocument.title = 'Document comptable';
  await printDocument.fonts?.ready;
  await Promise.all(Array.from(printDocument.images).map((image) => image.decode?.().catch(() => undefined)));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const cleanup = () => frame.remove();
  frame.contentWindow.addEventListener('afterprint', cleanup, { once: true });
  window.setTimeout(cleanup, 60000);
  frame.contentWindow.focus();
  frame.contentWindow.print();
}

export default function PiecesDataToolsPanel({ mode, rows = [], entity, onImported, loadDocumentRows }) {
  const { closeContextualPanel } = useContextualPanel();
  const entityId = entity?.id;
  const [settings, setSettings] = useState(() => readSettings(entityId));
  const [fileRows, setFileRows] = useState([]);
  const [validation, setValidation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [printReady, setPrintReady] = useState(false);
  const [documentRows, setDocumentRows] = useState(rows);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);

  useEffect(() => {
    setSettings(readSettings(entityId));
  }, [entityId]);

  const entityLogo = entity?.logo || entity?.logo_url || entity?.image_url || '';
  const paletteLogo = settings.logo || entityLogo;
  useEffect(() => {
    if (!paletteLogo || (settings.accentCustomized && settings.secondaryCustomized)) return undefined;
    let active = true;
    getLogoPalette(paletteLogo).then((palette) => {
      if (!active || !palette) return;
      setSettings((current) => {
        const next = {
          ...current,
          ...(!current.accentCustomized ? { accent: palette.accent } : {}),
          ...(!current.secondaryCustomized ? { secondary: palette.secondary } : {}),
        };
        if (next.accent === current.accent && next.secondary === current.secondary) return current;
        try { localStorage.setItem(`${SETTINGS_KEY}:${entityId || 'default'}`, JSON.stringify(next)); } catch { /* keep the detected color for this session */ }
        return next;
      });
    });
    return () => { active = false; };
  }, [entityId, paletteLogo, settings.accentCustomized, settings.secondaryCustomized]);

  useEffect(() => {
    let active = true;
    setDocumentRows(rows);
    setPreviewIndex(0);
    if (mode !== 'print' || !loadDocumentRows || !rows.length) return () => { active = false; };
    setDocumentsLoading(true);
    loadDocumentRows(rows)
      .then((loadedRows) => { if (active) setDocumentRows(loadedRows); })
      .catch((error) => { if (active) setValidation({ type: 'error', message: error?.message || 'Impossible de charger le détail des pièces pour l’impression.' }); })
      .finally(() => { if (active) setDocumentsLoading(false); });
    return () => { active = false; };
  }, [loadDocumentRows, mode, rows]);

  useEffect(() => {
    if (!printReady) return undefined;
    const timer = window.setTimeout(async () => {
      try {
        await printDocumentFrame(settings);
      } catch (error) {
        setValidation({ type: 'error', message: error?.message || 'Impossible d’ouvrir l’aperçu d’impression.' });
      } finally {
        setPrintReady(false);
      }
    }, 100);
    return () => {
      window.clearTimeout(timer);
    };
  }, [printReady, settings]);

  const importCheck = useMemo(() => {
    if (!fileRows.length) return null;
    const groups = new Map();
    const errors = [];
    fileRows.forEach((row, index) => {
      const date = textValue(row.date);
      const journalId = Number(row.journal_id);
      const accountId = Number(row.account_id);
      const partnerId = Number(row.partner_id) || null;
      const rawPartnerId = textValue(row.partner_id);
      const reference = textValue(row.reference) || `IMPORT-${index + 1}`;
      const debitValue = importAmount(row.debit);
      const creditValue = importAmount(row.credit);
      const debit = debitValue ?? 0;
      const credit = creditValue ?? 0;
      const parsedDate = new Date(`${date}T00:00:00Z`);
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
        && !Number.isNaN(parsedDate.getTime())
        && parsedDate.toISOString().slice(0, 10) === date;
      if (!validDate || !Number.isInteger(journalId) || journalId <= 0 || !Number.isInteger(accountId) || accountId <= 0) errors.push(`Ligne ${index + 2} : date valide au format AAAA-MM-JJ et IDs numériques positifs journal_id/account_id requis.`);
      if (rawPartnerId && (!Number.isInteger(Number(rawPartnerId)) || Number(rawPartnerId) <= 0)) errors.push(`Ligne ${index + 2} : partner_id doit être un ID numérique positif ou rester vide.`);
      if (debitValue === null || creditValue === null || debit < 0 || credit < 0 || (debit > 0 && credit > 0) || (!debit && !credit)) errors.push(`Ligne ${index + 2} : saisir un débit ou un crédit positif valide, pas les deux.`);
      const group = groups.get(reference) || { reference, date, journalId, lines: [], debit: 0, credit: 0 };
      if (group.date !== date || group.journalId !== journalId) errors.push(`Ligne ${index + 2} : date/journal incohérent pour la référence ${reference}.`);
      group.lines.push({ accountId, partnerId, label: textValue(row.label) || reference, debit, credit });
      group.debit += debit;
      group.credit += credit;
      groups.set(reference, group);
    });
    [...groups.values()].forEach((group) => {
      if (Math.abs(group.debit - group.credit) > 0.01) errors.push(`${group.reference} : pièce déséquilibrée (débit ${group.debit}, crédit ${group.credit}).`);
    });
    return { groups: [...groups.values()], errors };
  }, [fileRows]);

  const updateSetting = (key, value) => setSettings((previous) => {
    const next = { ...previous, [key]: value, ...(key === 'accent' ? { accentCustomized: true } : {}), ...(key === 'secondary' ? { secondaryCustomized: true } : {}) };
    try { localStorage.setItem(`${SETTINGS_KEY}:${entityId || 'default'}`, JSON.stringify(next)); } catch { /* settings remain active for this session */ }
    return next;
  });

  const exportRows = async () => {
    const XLSX = await loadXlsx();
    const data = rows.map((row) => ({
      Date: row.date || '',
      'N° pièce': row.name || '',
      Journal: row.journal_detail?.name || row.journal_name || '',
      Référence: row.ref || '',
      Partenaire: row.partner?.name || row.partner_name || '',
      'Total HT': numberValue(row.amount_untaxed),
      Taxes: numberValue(row.amount_tax),
      'Total TTC': numberValue(row.amount_total),
      État: row.state || '',
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data), 'Pièces comptables');
    await saveFile(workbook, 'pieces-comptables.xlsx');
  };

  const downloadImportTemplate = async () => {
    const XLSX = await loadXlsx();
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([IMPORT_FIELDS, ['2026-01-31', '1', 'EXEMPLE-001', '', '1', 'Écriture exemple', '1000', '0'], ['2026-01-31', '1', 'EXEMPLE-001', '', '2', 'Contrepartie exemple', '0', '1000']]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Import');
    await saveFile(workbook, 'modele-import-pieces.xlsx');
  };

  const readImportFile = async (file) => {
    setValidation(null);
    try {
      const bytes = await file.arrayBuffer();
      const XLSX = await loadXlsx();
      const workbook = XLSX.read(bytes, { type: 'array', cellDates: false });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const parsed = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
      const normalized = parsed.map((row) => {
        const values = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase().replace(/[\s-]+/g, '_'), value]));
        return Object.fromEntries(IMPORT_FIELDS.map((field) => [field, values[field] ?? '']));
      });
      if (!normalized.length) throw new Error('Le fichier ne contient aucune ligne à importer.');
      const missing = IMPORT_FIELDS.filter((field) => !Object.keys(parsed[0] || {}).some((key) => key.trim().toLowerCase().replace(/[\s-]+/g, '_') === field));
      if (missing.length) throw new Error(`Colonnes manquantes : ${missing.join(', ')}. Télécharge le modèle pour voir le format attendu.`);
      setFileRows(normalized);
    } catch (error) {
      setFileRows([]);
      setValidation({ type: 'error', message: error.message || 'Impossible de lire ce fichier.' });
    }
  };

  const importDrafts = async () => {
    if (!importCheck || importCheck.errors.length || !entityId) return;
    setBusy(true);
    let created = 0;
    const errors = [];
    for (const group of importCheck.groups) {
      try {
        await piecesService.create({
          date: group.date,
          journal_id: group.journalId,
          ref: group.reference,
          move_type: 'entry',
          state: 'draft',
          lines_write: group.lines.map((line) => ({
            date: group.date,
            journal_id: group.journalId,
            company_id: entityId,
            account_id: line.accountId,
            partner_id: line.partnerId,
            name: line.label,
            debit: line.debit,
            credit: line.credit,
            tax_ids: [],
          })),
        }, entityId);
        created += 1;
      } catch (error) {
        errors.push(`${group.reference} : ${error?.response?.data?.detail || error?.message || 'création refusée par le serveur'}`);
      }
    }
    setBusy(false);
    setValidation({ type: errors.length ? 'error' : 'success', message: `${created} brouillon(s) créé(s).${errors.length ? ` ${errors.join(' ')}` : ''}` });
    if (created) onImported?.();
  };

  const chooseLogo = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setValidation({ type: 'error', message: 'Choisis un fichier image pour le logo.' }); return; }
    if (file.size > 2 * 1024 * 1024) { setValidation({ type: 'error', message: 'Le logo doit faire 2 Mo maximum.' }); return; }
    updateSetting('logo', await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }));
  };

  if (mode === 'export') return (
    <div className="somane-data-transfer">
      <p>Export des {rows.length} pièce(s) correspondant à la recherche et aux filtres actifs.</p>
      <div className="somane-data-transfer__validation is-success">Les données seront exportées dans un classeur Excel (.xlsx), sans modifier les pièces.</div>
      <button className="somane-btn somane-btn--primary" type="button" onClick={exportRows}><FiDownload /> Télécharger l’export</button>
    </div>
  );

  if (mode === 'import') return (
    <div className="somane-data-transfer">
      <p>L’import crée uniquement des <strong>brouillons</strong>. Chaque référence peut regrouper plusieurs lignes, et chaque pièce doit être équilibrée.</p>
      <button className="somane-btn" type="button" onClick={downloadImportTemplate}><FiDownload /> Télécharger le modèle Excel</button>
      <label className="somane-data-transfer__dropzone">
        <FiUpload size={22} />
        <span>Choisir un fichier Excel ou CSV</span>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(event) => event.target.files?.[0] && readImportFile(event.target.files[0])} />
      </label>
      {fileRows.length > 0 && <>
        <p>{fileRows.length} ligne(s) détectée(s), {importCheck?.groups.length || 0} brouillon(s) à créer.</p>
        <div className="somane-responsive-table-scroll"><table className="somane-data-transfer__mapping"><thead><tr>{IMPORT_FIELDS.map((field) => <th key={field}>{field}</th>)}</tr></thead><tbody>{fileRows.slice(0, 5).map((row, index) => <tr key={index}>{IMPORT_FIELDS.map((field) => <td key={field}>{String(row[field] ?? '')}</td>)}</tr>)}</tbody></table></div>
      </>}
      {importCheck?.errors?.length > 0 && <div className="somane-data-transfer__validation is-error" role="alert"><ul>{importCheck.errors.slice(0, 10).map((error) => <li key={error}>{error}</li>)}</ul></div>}
      {validation && <div className={`somane-data-transfer__validation is-${validation.type}`} role={validation.type === 'error' ? 'alert' : 'status'}>{validation.message}</div>}
      {fileRows.length > 0 && importCheck?.errors?.length === 0 && <button className="somane-btn somane-btn--primary" type="button" disabled={busy} onClick={importDrafts}>{busy ? 'Création des brouillons…' : `Créer ${importCheck.groups.length} brouillon(s)`}</button>}
    </div>
  );

  return <div className="somane-document-layout">
    <div className="somane-document-layout__settings">
      <section className="somane-document-layout__section">
        <div className="somane-document-layout__field-row">
          <span className="somane-document-layout__label">Agencement</span>
          <div className="somane-document-layout__choices" role="group" aria-label="Agencement du document">
            {[['light', 'Light'], ['boxed', 'Boxed'], ['bold', 'Bold'], ['striped', 'Striped'], ['bubble', 'Bubble'], ['wave', 'Wave'], ['folder', 'Folder']].map(([value, label]) => <button key={value} type="button" className="somane-document-layout__choice" aria-pressed={settings.layout === value} onClick={() => updateSetting('layout', value)}>{label}</button>)}
          </div>
        </div>
      </section>
      <section className="somane-document-layout__section">
        <div className="somane-document-layout__field-row">
          <label htmlFor="print-background">Arrière-plan</label>
          <select id="print-background" value={settings.background} onChange={(event) => updateSetting('background', event.target.value)}><option value="white">Vide</option><option value="soft">Clair</option></select>
        </div>
        <div className="somane-document-layout__field-row">
          <label htmlFor="print-paper-format">Format</label>
          <select id="print-paper-format" value={settings.paperFormat} onChange={(event) => updateSetting('paperFormat', event.target.value)}><option value="A4">A4</option><option value="A5">A5</option><option value="Letter">Letter</option></select>
        </div>
        <div className="somane-document-layout__field-row">
          <label htmlFor="print-orientation">Orientation</label>
          <select id="print-orientation" value={settings.orientation} onChange={(event) => updateSetting('orientation', event.target.value)}><option value="portrait">Portrait</option><option value="landscape">Paysage</option></select>
        </div>
        <div className="somane-document-layout__field-row">
          <label htmlFor="print-margins">Marges</label>
          <select id="print-margins" value={settings.margins} onChange={(event) => updateSetting('margins', event.target.value)}><option value="narrow">Étroites</option><option value="normal">Normales</option><option value="wide">Larges</option></select>
        </div>
        <div className="somane-document-layout__field-row">
          <label htmlFor="print-font">Texte</label>
          <select id="print-font" value={settings.font} onChange={(event) => updateSetting('font', event.target.value)}><option value="Lato, Arial, sans-serif">Lato</option><option value="Arial, Helvetica, sans-serif">Arial</option><option value="Georgia, serif">Georgia</option></select>
        </div>
      </section>
      <section className="somane-document-layout__section">
        <div className="somane-document-layout__field-row">
          <label htmlFor="print-logo">Logo</label>
        <div className="somane-document-layout__logo-control">
          {(settings.logo || entity?.logo || entity?.logo_url || entity?.image_url) && <img src={settings.logo || entity?.logo || entity?.logo_url || entity?.image_url} alt={`Logo ${entity?.raison_sociale || entity?.nom || entity?.name || 'de l’entité'}`} />}
          <input id="print-logo" type="file" accept="image/*" onChange={(event) => chooseLogo(event.target.files?.[0])} />
          {settings.logo && <button type="button" className="somane-btn" onClick={() => updateSetting('logo', '')}>Utiliser le logo de l’entité</button>}
        </div>
        </div>
      </section>
      <section className="somane-document-layout__section">
        <div className="somane-document-layout__field-row">
          <span className="somane-document-layout__label">Couleurs</span>
          <div className="somane-document-layout__color-row">
            <label htmlFor="print-accent" className="somane-document-layout__color-swatch"><input id="print-accent" aria-label="Couleur principale" type="color" value={settings.accent} onChange={(event) => updateSetting('accent', event.target.value)} /></label>
            <label htmlFor="print-secondary-color" className="somane-document-layout__color-swatch"><input id="print-secondary-color" aria-label="Couleur secondaire" type="color" value={settings.secondary} onChange={(event) => updateSetting('secondary', event.target.value)} /></label>
          </div>
        </div>
        <label className="somane-document-layout__field-row" htmlFor="print-company-address"><span>Adresse</span><textarea id="print-company-address" rows="2" value={settings.companyAddress ?? getCompanyAddress(entity)} onChange={(event) => updateSetting('companyAddress', event.target.value)} placeholder="Adresse de l’entité" /></label>
        <label className="somane-document-layout__field-row" htmlFor="print-slogan"><span>Slogan</span><input id="print-slogan" value={settings.slogan} onChange={(event) => updateSetting('slogan', event.target.value)} placeholder="Par ex. Global Business Solutions" /></label>
        <label className="somane-document-layout__field-row" htmlFor="print-footer"><span>Pied de page</span><input id="print-footer" value={settings.footer} onChange={(event) => updateSetting('footer', event.target.value)} placeholder="E-mail, téléphone ou mention" /></label>
        <label className="somane-document-layout__field-row" htmlFor="print-watermark"><span>Filigrane</span><input id="print-watermark" value={settings.watermark} onChange={(event) => updateSetting('watermark', event.target.value)} placeholder="Texte facultatif" /></label>
      </section>
      {validation && <div className={`somane-data-transfer__validation is-${validation.type}`} role={validation.type === 'error' ? 'alert' : 'status'}>{validation.message}</div>}
    </div>
    <div className="somane-document-layout__preview-shell" aria-label="Aperçu avant impression">
      {documentsLoading ? <div className="somane-invoice-document__loading" role="status">Préparation de l’aperçu…</div>
        : documentRows[previewIndex] ? <div className="somane-document-layout__paper" style={{ aspectRatio: `${getPageDimensions(settings).width} / ${getPageDimensions(settings).height}` }}><InvoiceDocument record={documentRows[previewIndex]} entity={entity} settings={settings} preview /></div>
          : <div className="somane-invoice-document__loading">Aucune pièce à imprimer.</div>}
      {documentRows.length > 1 && !documentsLoading && <div className="somane-invoice-document__preview-navigation">
        <button type="button" className="somane-btn" aria-label="Pièce précédente" onClick={() => setPreviewIndex((index) => (index - 1 + documentRows.length) % documentRows.length)}><FiChevronLeft /></button>
        <span>Aperçu de la pièce {previewIndex + 1} sur {documentRows.length}</span>
        <button type="button" className="somane-btn" aria-label="Pièce suivante" onClick={() => setPreviewIndex((index) => (index + 1) % documentRows.length)}><FiChevronRight /></button>
      </div>}
    </div>
    <footer className="somane-document-layout__footer">
      <button className="somane-btn somane-btn--primary" type="button" disabled={documentsLoading || !documentRows.length} onClick={() => setPrintReady(true)}><FiPrinter /> {documentsLoading ? 'Préparation…' : 'Continuer'}</button>
      <button className="somane-btn" type="button" onClick={closeContextualPanel}>Ignorer</button>
    </footer>
    {printReady && <PrintDocument rows={documentRows} entity={entity} settings={settings} />}
  </div>;
}
