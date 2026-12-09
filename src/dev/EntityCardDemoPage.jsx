import React, { useRef, useState } from 'react';
import HoverPreviewCard from '../components/HoverPreviewCard';
import EntityCard from '../components/entities/EntityCard';
import { piecesEntity } from '../entities/accounting/pieces.entity';

const piece = {
  id: 42,
  name: 'ACHH/26/00002',
  date: '2026-08-06',
  journal_name: 'ACHH - Achat',
  reference: 'SCMI/REF/0012',
  partner_name: 'Centre Commercial Polyvalent',
  amount_total: 10620,
  currency_detail: { code: 'XOF' },
  etat: 'Comptabilisé',
};

const accountLines = [
  { number: '6011000000', label: 'Achat de marchandises dans la Région', description: 'TESTS', debit: 9000, credit: 0, currency: 'XOF' },
  { number: '4452000000', label: 'T.V.A. récupérable sur achats', description: 'TVA 18 % sur achats', debit: 1620, credit: 0, currency: 'XOF' },
  { number: '2444000000', label: 'Mobilier de bureau', description: 'De la taxe TVA 18 %', debit: 0, credit: 1134, currency: 'XOF' },
  { number: '4441000000', label: 'État, TVA due', description: 'De la taxe TVA 18 %', debit: 0, credit: 486, currency: 'XOF' },
  { number: '4111000000', label: 'Clients', description: 'Contrepartie pirate pirate', debit: 0, credit: 9000, currency: 'XOF' },
];
const longAccountLines = Array.from({ length: 35 }, (_, index) => ({
  number: String(6011000000 + index),
  label: `Compte de démonstration ${index + 1}`,
  description: `Écriture de test ${index + 1}`,
  debit: 1000,
  credit: 1000,
  currency: 'XOF',
}));

export default function EntityCardDemoPage() {
  const [preview, setPreview] = useState(null);
  const closeTimer = useRef(null);

  const closeLater = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setPreview(null), 450);
  };

  const openPreview = (row, event, fail = false, entries = accountLines) => {
    window.clearTimeout(closeTimer.current);
    const rect = event.currentTarget.getBoundingClientRect();
    setPreview({
      row,
      fail,
      anchor: {
        x: event.clientX || rect.left + 120,
        y: event.clientY || rect.top + rect.height / 2,
        targetRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      },
      loading: true,
      data: null,
    });
    window.setTimeout(() => {
      setPreview((current) => current?.row.id === row.id
        ? fail
          ? { ...current, loading: false, error: 'Impossible de charger le détail des écritures.' }
          : { ...current, loading: false, data: { account_lines: entries } }
        : current);
    }, 350);
  };

  return (
    <main className="somane-account-preview-demo">
      <header>
        <h1>Aperçu complémentaire d’une pièce</h1>
        <p>La ligne contient les informations générales; la carte n’ajoute que le détail des comptes et des montants par écriture.</p>
      </header>
      <table>
        <thead><tr><th>Date</th><th>N° pièce</th><th>Journal</th><th>Référence</th><th>Partenaire</th><th>TTC</th><th>État</th></tr></thead>
        <tbody>
          <tr data-testid="piece-preview-row" onMouseEnter={(event) => openPreview(piece, event)} onMouseLeave={closeLater}>
          <td>{piece.date}</td><td>{piece.name}</td><td>{piece.journal_name}</td><td>{piece.reference}</td><td>{piece.partner_name}</td><td>10 620 XOF</td><td>{piece.etat}</td>
          </tr>
          <tr data-testid="piece-preview-error-row" onMouseEnter={(event) => openPreview({ ...piece, id: 43 }, event, true)} onMouseLeave={closeLater}>
            <td>2026-08-07</td><td>ACHH/26/00003</td><td>ACHH - Achat</td><td>REF-ERROR</td><td>Partenaire test</td><td>0 XOF</td><td>Brouillon</td>
          </tr>
          <tr data-testid="piece-preview-long-row" onMouseEnter={(event) => openPreview({ ...piece, id: 44, name: 'ACHH/26/LONG' }, event, false, longAccountLines)} onMouseLeave={closeLater}>
            <td>2026-08-08</td><td>ACHH/26/LONG</td><td>ACHH - Achat</td><td>REF-LONG</td><td>Partenaire test</td><td>70 000 XOF</td><td>Comptabilisé</td>
          </tr>
          <tr data-testid="piece-preview-empty-row" onMouseEnter={(event) => openPreview({ ...piece, id: 45, name: 'ACHH/26/EMPTY' }, event, false, [])} onMouseLeave={closeLater}>
            <td>2026-08-09</td><td>ACHH/26/EMPTY</td><td>ACHH - Achat</td><td>REF-EMPTY</td><td>Partenaire test</td><td>0 XOF</td><td>Brouillon</td>
          </tr>
        </tbody>
      </table>
      {preview && (
        <HoverPreviewCard
          className="somane-row-preview"
          anchor={preview.anchor}
          style={{ width: 380 }}
          label="Détail des écritures de la pièce"
          onMouseEnter={() => window.clearTimeout(closeTimer.current)}
          onMouseLeave={closeLater}
        >
          {preview.loading
            ? <div className="somane-row-preview__loading" role="status">Chargement du détail des écritures…</div>
            : preview.error
              ? <div className="somane-row-preview__error" role="status">{preview.error}</div>
              : <EntityCard entity={piecesEntity} record={{ ...preview.row, ...preview.data }} onAction={{ open: () => {} }} />}
        </HoverPreviewCard>
      )}
    </main>
  );
}
