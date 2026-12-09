export const PAPER_DIMENSIONS_MM = {
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  Letter: { width: 215.9, height: 279.4 },
};

export const PAGE_MARGINS_MM = { narrow: 6, normal: 12, wide: 20 };

export function getPageDimensions(settings) {
  const paper = PAPER_DIMENSIONS_MM[settings.paperFormat] || PAPER_DIMENSIONS_MM.A4;
  return settings.orientation === 'landscape'
    ? { width: paper.height, height: paper.width }
    : paper;
}

export function buildPrintPageCss(settings) {
  const pageSize = `${settings.paperFormat || 'A4'} ${settings.orientation || 'portrait'}`;
  const margin = PAGE_MARGINS_MM[settings.margins] ?? PAGE_MARGINS_MM.normal;
  const { height } = getPageDimensions(settings);
  const contentHeight = Math.max(80, height - margin * 2);

  return `
    @page { size: ${pageSize}; margin: ${margin}mm; }
    html, body { width: auto !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; background: #fff !important; }
    body > .somane-print-root { display: block !important; position: static !important; width: 100% !important; height: auto !important; max-height: none !important; overflow: visible !important; visibility: visible !important; }
    .somane-print-root > .somane-invoice-document { display: flex !important; visibility: visible !important; width: 100% !important; min-width: 0 !important; min-height: ${contentHeight}mm !important; margin: 0 !important; background: #fff !important; box-shadow: none !important; break-after: page; page-break-after: always; }
    .somane-print-root > .somane-invoice-document:last-child { break-after: auto; page-break-after: auto; }
    .somane-invoice-document, .somane-invoice-document * { visibility: visible !important; }
    .somane-print-root button, .somane-print-root input, .somane-print-root select, .somane-print-root textarea { display: none !important; }
  `;
}
