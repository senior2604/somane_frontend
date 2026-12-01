import React, { useMemo } from 'react';
import UnifiedIndexPage from '../UnifiedIndexPage';
import EntityCard from './EntityCard';
import { validateEntityDefinition } from '../../entities/entityDefinition';

export default function EntityListPage({ entity, t, onOpen, onCardAction, rowPreview, ...pageProps }) {
  const validatedEntity = useMemo(() => validateEntityDefinition(entity), [entity]);
  const preview = useMemo(() => rowPreview || ({
    delay: 600,
    width: 380,
    label: `${t(validatedEntity.label.singular)} · ${t('Aperçu')}`,
    render: ({ row }) => <EntityCard entity={validatedEntity} record={row} onAction={onCardAction || (onOpen ? { open: onOpen } : {})} t={t} />,
  }), [onCardAction, onOpen, rowPreview, t, validatedEntity]);

  return <UnifiedIndexPage {...pageProps} modelName={validatedEntity.model} rowPreview={preview} />;
}
