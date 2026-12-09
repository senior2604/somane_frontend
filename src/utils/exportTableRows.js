import React from 'react';

function plainText(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(plainText).join(' ');
  if (React.isValidElement(value)) return plainText(value.props?.children);
  return '';
}

function columnLabel(column) {
  return plainText(column?.label).replace(/\s+/g, ' ').trim()
    || plainText(column?.title).replace(/\s+/g, ' ').trim()
    || String(column?.id || '');
}

function cellValue(row, column) {
  if (typeof column.value === 'function') return column.value(row);
  return row?.[column.dataIndex || column.id];
}

export function exportRowsToCsv(rows, columns, title) {
  const escapeCell = (value) => {
    const text = plainText(value).replace(/\s+/g, ' ').trim();
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = [
    columns.map((column) => escapeCell(columnLabel(column))).join(';'),
    ...rows.map((row) => columns.map((column) => escapeCell(cellValue(row, column))).join(';')),
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${String(title || 'export').trim().replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'export'}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
