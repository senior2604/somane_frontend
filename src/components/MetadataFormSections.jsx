import React, { useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import MetadataFieldDisplay from './MetadataFieldDisplay';
import MetadataFieldInput from './MetadataFieldInput';
import { getConfiguredModelView } from '../services/metadataViews';

/** Renders metadata-defined form groups inside the shared form-section containers. */
export default function MetadataFormSections({
  groups,
  configuration,
  modelName,
  viewKey,
  record = {},
  onFieldChange,
  fieldErrors = {},
  currencyEntity = null,
  renderField,
  disabled = false,
  className = '',
  children,
}) {
  const { t } = useLanguage();
  const resolvedGroups = useMemo(() => {
    if (Array.isArray(groups)) return groups;
    if (!configuration || !modelName) return [];
    return getConfiguredModelView(configuration, modelName, 'form', {
      preferredViewKey: viewKey,
    })?.groups || [];
  }, [configuration, groups, modelName, viewKey]);

  if (resolvedGroups.length === 0) return null;

  const renderMetadataField = (field, group) => {
    if (renderField) return renderField(field, group);

    const error = fieldErrors[field.name];
    const fieldDisabled = disabled || field.readonly;
    const value = record[field.name];
    const control = onFieldChange ? (
      <MetadataFieldInput
        field={field}
        value={value}
        record={record}
        currencyEntity={currencyEntity}
        disabled={fieldDisabled}
        className="somane-input w-full"
        onChange={(event) => onFieldChange(field.name, event.target.value, event)}
      />
    ) : (
      <MetadataFieldDisplay value={value} field={field} record={record} entity={currencyEntity} />
    );

    return (
      <div key={field.name} className="somane-metadata-form__field" data-field-name={field.name}>
        <label className="somane-metadata-form__label" htmlFor={`metadata-${modelName}-${field.name}`}>
          {t(field.label || field.name)}{field.required && <span aria-hidden="true"> *</span>}
        </label>
        {onFieldChange && control && React.isValidElement(control)
          ? React.cloneElement(control, { id: `metadata-${modelName}-${field.name}`, 'aria-invalid': Boolean(error) })
          : control}
        {error && <span className="somane-metadata-form__error" role="alert">{t(error)}</span>}
        {field.help && <span className="somane-metadata-form__help">{t(field.help)}</span>}
      </div>
    );
  };

  return (
    <fieldset
      disabled={disabled}
      className={`somane-metadata-form w-full min-w-0 border-0 p-0 m-0 space-y-4 ${className}`}
    >
      {children}
      {resolvedGroups.map((group, index) => (
        <section
          key={`${group.title || 'section'}-${index}`}
          className="somane-form-section somane-form-section--metadata"
        >
          <header className="somane-form-section__header">
            <h3 className="somane-form-section__title">{t(group.title)}</h3>
          </header>
          <div className="somane-form-section__content somane-form-section-grid somane-metadata-form__fields">
            {group.fields.filter((field) => !field.invisible).map((field) => renderMetadataField(field, group))}
          </div>
        </section>
      ))}
    </fieldset>
  );
}
