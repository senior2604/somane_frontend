import { buildPrintPageCss, getPageDimensions } from './printPageSettings';

test('calculates A5 landscape preview dimensions', () => {
  expect(getPageDimensions({ paperFormat: 'A5', orientation: 'landscape' })).toEqual({ width: 210, height: 148 });
});

test('builds print rules from the selected format, orientation and margins', () => {
  const css = buildPrintPageCss({ paperFormat: 'A5', orientation: 'landscape', margins: 'narrow' });
  expect(css).toContain('@page { size: A5 landscape; margin: 6mm; }');
  expect(css).toContain('min-height: 136mm');
});

test('defaults print CSS to A4 portrait and normal margins', () => {
  const css = buildPrintPageCss({});
  expect(css).toContain('@page { size: A4 portrait; margin: 12mm; }');
  expect(css).toContain('min-height: 273mm');
});
