import { listDisabledIndexFeatures, validateIndexDefinition } from './indexDefinition';
import { piecesIndex } from './accounting/pieces.index';
import { piecesEntity } from './accounting/pieces.entity';
import { INDEX_DEFINITIONS } from './indexDefinitions';

describe('index definition contract', () => {
  test('validates the Pieces Comptables reference definition', () => {
    expect(piecesIndex.entity).toBe(piecesEntity.key);
    expect(piecesIndex.features.views.modes).toHaveLength(6);
  });

  test('accepts a single configured view without requiring a reason', () => {
    const singleView = {
      ...piecesIndex,
      features: {
        ...piecesIndex.features,
        views: { enabled: true, modes: ['list'], defaultMode: 'list' },
      },
    };
    expect(validateIndexDefinition(singleView, piecesEntity).features.views.modes).toEqual(['list']);
  });

  test('requires a reason for every disabled feature', () => {
    const disabled = {
      ...piecesIndex,
      features: {
        ...piecesIndex.features,
        hoverPreview: { enabled: false, reason: 'Aucun détail complémentaire déclaré.' },
      },
    };
    expect(listDisabledIndexFeatures([disabled])).toEqual([{
      entity: piecesEntity.key,
      feature: 'hoverPreview',
      reason: 'Aucun détail complémentaire déclaré.',
    }]);
    expect(() => validateIndexDefinition({
      ...disabled,
      features: { ...disabled.features, hoverPreview: { enabled: false, reason: ' ' } },
    }, piecesEntity)).toThrow();
  });

  test('rejects an omitted feature and a view mode outside the closed registry', () => {
    const missingFeatures = { ...piecesIndex.features };
    delete missingFeatures.hoverPreview;
    expect(() => validateIndexDefinition({ ...piecesIndex, features: missingFeatures }, piecesEntity)).toThrow();
    expect(() => validateIndexDefinition({
      ...piecesIndex,
      features: { ...piecesIndex.features, views: { enabled: true, modes: ['timeline'], defaultMode: 'timeline' } },
    }, piecesEntity)).toThrow();
  });

  test('reports all disabled features and their reasons for CI review', () => {
    const disabled = listDisabledIndexFeatures(INDEX_DEFINITIONS);
    console.log('[INDEX-DISABLED-FEATURES]', JSON.stringify(disabled));
    expect(disabled.every(({ reason }) => reason.trim().length > 0)).toBe(true);
  });

});
