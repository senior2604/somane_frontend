import React from 'react';
import { useOptionalEntity } from '../context/EntityContext';
import { toNumber } from '../utils/format';

export function getEntityCurrencyCode(entity, fallback = 'XOF') {
  const rawCurrency = typeof entity?.devise === 'string' ? entity.devise
    : (typeof entity?.currency === 'string' ? entity.currency : null);
  const currency = entity?.devise_details
    || (typeof entity?.devise === 'object' ? entity.devise : null)
    || (typeof entity?.currency === 'object' ? entity.currency : null);
  const code = currency?.code || entity?.currency_code || entity?.devise_code || rawCurrency;
  return /^[A-Z]{3}$/i.test(String(code || '')) ? String(code).toUpperCase() : fallback;
}

export default function Monetary({ value, currency, locale = 'fr-FR', className = '', ...props }) {
  const entity = useOptionalEntity()?.activeEntity;
  const requestedCurrency = String(currency || '').toUpperCase();
  const currencyCode = /^[A-Z]{3}$/.test(requestedCurrency)
    ? requestedCurrency
    : getEntityCurrencyCode(entity);
  const amount = toNumber(value);

  if (amount === null) return <span className={`somane-monetary ${className}`.trim()} {...props}>—</span>;

  const parts = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    currencyDisplay: 'code',
    minimumFractionDigits: currencyCode === 'XOF' || currencyCode === 'XAF' ? 0 : undefined,
    maximumFractionDigits: currencyCode === 'XOF' || currencyCode === 'XAF' ? 0 : undefined,
  }).formatToParts(amount);
  const integer = parts.filter((part) => ['minusSign', 'plusSign', 'integer', 'group'].includes(part.type)).map((part) => part.value).join('');
  const fraction = parts.filter((part) => ['decimal', 'fraction'].includes(part.type)).map((part) => part.value).join('');
  const renderedCurrency = parts.find((part) => part.type === 'currency')?.value || currencyCode;

  return (
    <span
      className={`somane-monetary somane-column--numeric ${className}`.trim()}
      data-currency={currencyCode}
      {...props}
    >
      <span className="somane-monetary__integer">{integer}</span>
      <span className="somane-monetary__fraction">{fraction}</span>
      <span className="somane-monetary__currency"> {renderedCurrency}</span>
    </span>
  );
}
