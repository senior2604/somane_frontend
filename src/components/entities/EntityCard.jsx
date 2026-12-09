import React from 'react';
import { FiArrowRight, FiEdit2, FiEye, FiTrash2 } from 'react-icons/fi';
import MetadataFieldDisplay from '../MetadataFieldDisplay';
import StatusBadge from '../StatusBadge';
import { FIELD_TYPE_REGISTRY } from '../../entities/fieldTypes';

const ACTION_ICONS = Object.freeze({ open: FiEye, edit: FiEdit2, delete: FiTrash2 });

function optionLabel(field, value) {
  return field.options?.find((option) => String(option.value) === String(value))?.label || String(value ?? '');
}

function renderMetadata(value, field, record) {
  return <MetadataFieldDisplay value={value} field={{ ...field, type: FIELD_TYPE_REGISTRY[field.type].metadataType }} record={record} />;
}

function renderOption(value, field, record, t) {
  return <span>{t(optionLabel(field, value))}</span>;
}

function renderBoolean(value, field, record, t) {
  const truthy = value === true || value === 1 || value === '1' || value === 'true';
  const label = optionLabel(field, truthy);
  return <StatusBadge status={truthy ? 'completed' : 'neutral'} label={t(label || (truthy ? 'Oui' : 'Non'))} />;
}

function renderStatus(value, field, record, t) {
  return <StatusBadge status={value} label={t(optionLabel(field, value))} />;
}

function formatAccountAmount(value) {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(value) || 0);
}

function renderMoney(value, field, record) {
  if (value === null || value === undefined || value === '') return null;
  const currencyValue = (field.currencyField && record?.[field.currencyField])
    || record?.currency_detail || record?.currency || record?.currency_code;
  const currency = typeof currencyValue === 'string' ? currencyValue : currencyValue?.code || currencyValue?.name || '';
  return <span className="somane-entity-card__amount">{formatAccountAmount(value)}{currency ? ` ${currency}` : ''}</span>;
}

function renderAccountList(value, field, record, t) {
  const entries = Array.isArray(value) ? value : value?.entries || [];
  const debitTotal = Number.isFinite(Number(value?.totalDebit))
    ? Number(value.totalDebit)
    : entries.reduce((sum, entry) => sum + (Number(entry.debit) || 0), 0);
  const creditTotal = Number.isFinite(Number(value?.totalCredit))
    ? Number(value.totalCredit)
    : entries.reduce((sum, entry) => sum + (Number(entry.credit) || 0), 0);
  const entryCurrency = entries[0]?.currency;
  const currency = typeof entryCurrency === 'string' ? entryCurrency : entryCurrency?.code || 'XOF';
  const difference = Math.abs(debitTotal - creditTotal);
  const balanced = difference < 0.01;
  const totalCount = Number.isFinite(Number(value?.totalCount)) ? Number(value.totalCount) : entries.length;
  const summary = balanced
    ? `${totalCount} ${totalCount === 1 ? 'écriture comptable' : 'écritures comptables'} · Équilibrée`
    : `${totalCount} écritures comptables · Écart ${formatAccountAmount(difference)} ${currency}`;

  return (
    <section className="somane-account-list" aria-label={t(field.label)}>
      <p
        className={`somane-hover-preview__summary${balanced ? '' : ' somane-hover-preview__summary--unbalanced'}`}
        role={balanced ? undefined : 'alert'}
        aria-live="polite"
      >{summary}</p>
      <div className="somane-hover-preview__items">
        {!entries.length && <span className="somane-account-list__empty">
          {Array.isArray(value) ? 'Aucune écriture détaillée disponible' : 'Aucune contrepartie à afficher'}
        </span>}
        {entries.map((entry, index) => {
          const entryCurrency = typeof entry.currency === 'string' ? entry.currency : entry.currency?.code || currency;
          const title = [entry.number, entry.label].filter(Boolean).join(' · ');
          return (
            <article className="somane-hover-preview__item" key={`${entry.number || 'account'}-${index}`}>
              <strong className="somane-hover-preview__item-title">{title || 'Compte non renseigné'}</strong>
              {entry.description && <span className="somane-hover-preview__item-meta">{entry.description}</span>}
              <span className="somane-hover-preview__item-meta">
                Débit {formatAccountAmount(entry.debit)} {entryCurrency} · Crédit {formatAccountAmount(entry.credit)} {entryCurrency}
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

const CARD_RENDERERS = Object.freeze({ metadata: renderMetadata, money: renderMoney, option: renderOption, boolean: renderBoolean, status: renderStatus, accountList: renderAccountList });

function FieldValue({ field, value, record, t }) {
  if (value === null || value === undefined || value === '') return null;
  const rendererKey = FIELD_TYPE_REGISTRY[field.type]?.cardRenderer;
  const renderer = CARD_RENDERERS[rendererKey];
  if (!renderer) throw new Error(`Type de champ sans rendu de carte : ${field.type}`);
  return renderer(value, field, record, t);
}

export default function EntityCard({ entity, record, onAction, t = (value) => value }) {
  if (entity.card.render) {
    const CustomCard = entity.card.render.component;
    return <CustomCard entity={entity} record={record} onAction={onAction} t={t} />;
  }

  const fields = new Map(entity.fields.map((field) => [field.name, field]));
  const readField = (name) => {
    const definition = name ? fields.get(name) : null;
    return definition ? { definition, value: record?.[definition.name] } : null;
  };
  const title = typeof entity.card.title === 'string'
    ? readField(entity.card.title)
    : { literal: entity.card.title.literal };
  const subtitle = readField(entity.card.subtitle);
  const badge = readField(entity.card.badge);
  const metadata = entity.card.meta.map(readField).filter(Boolean);
  const actions = entity.card.actions
    .map((key) => entity.actions.find((action) => action.key === key))
    .filter((action) => action && typeof onAction?.[action.key] === 'function');

  return (
    <article className="somane-entity-card" data-entity-card={entity.key}>
      <div className="somane-entity-card__heading">
        <div className="somane-entity-card__identity">
          <strong>{title && ('literal' in title ? t(title.literal) : <FieldValue field={title.definition} value={title.value} record={record} t={t} />)}</strong>
          {subtitle && <span><FieldValue field={subtitle.definition} value={subtitle.value} record={record} t={t} /></span>}
        </div>
        {badge && <FieldValue field={badge.definition} value={badge.value} record={record} t={t} />}
      </div>
      {metadata.length > 0 && (
        <dl className="somane-entity-card__meta">
          {metadata.map(({ definition, value }) => (
            <div key={definition.name} className={definition.type === 'accountList' ? 'somane-entity-card__meta-wide' : ''}>
              {definition.type !== 'accountList' && <dt>{t(definition.label)}</dt>}
              <dd>{value !== null && value !== undefined && value !== ''
                ? <FieldValue field={definition} value={value} record={record} t={t} />
                : '—'}</dd>
            </div>
          ))}
        </dl>
      )}
      {actions.length > 0 && (
        <footer className="somane-entity-card__actions">
          {actions.map((action) => {
            const Icon = ACTION_ICONS[action.key] || FiArrowRight;
            return (
              <button key={action.key} type="button" className="somane-hover-preview__action" onClick={() => onAction[action.key](record)}>
                <Icon size={14} aria-hidden="true" />
                {t(action.label)}
                <FiArrowRight size={13} aria-hidden="true" />
              </button>
            );
          })}
        </footer>
      )}
    </article>
  );
}
