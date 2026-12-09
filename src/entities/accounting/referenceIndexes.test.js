import { INDEX_DEFINITIONS } from '../indexDefinitions';
import { LOT_1_INDEX_DEFINITIONS } from './referenceIndexes';
import { LOT_2_INDEX_DEFINITIONS } from './lot2Indexes';
import { LOT_3_INDEX_DEFINITIONS } from './lot3Indexes';
import manifest from './accountingIndexManifest.json';
import { listDisabledIndexFeatures } from '../indexDefinition';

describe('contrats des index comptables du Lot 1', () => {
  test('chaque index du Lot 1 est présent une seule fois dans le registre', () => {
    const keys = LOT_1_INDEX_DEFINITIONS.map((definition) => definition.entity);
    expect(keys).toHaveLength(7);
    expect(new Set(keys).size).toBe(7);
    keys.forEach((key) => expect(INDEX_DEFINITIONS.some((definition) => definition.entity === key)).toBe(true));
  });

  test('le suivi contient 20 index comptables uniques avec 19 conformes structurellement', () => {
    expect(manifest).toHaveLength(20);
    expect(new Set(manifest.map((item) => item.key)).size).toBe(20);
    expect(manifest.filter((item) => item.status === 'conforming')).toHaveLength(19);
  });

  test('le Lot 2 est déclaré et enregistré avec les sept index demandés', () => {
    expect(LOT_2_INDEX_DEFINITIONS).toHaveLength(7);
    LOT_2_INDEX_DEFINITIONS.forEach((definition) => {
      expect(INDEX_DEFINITIONS.filter((item) => item.entity === definition.entity)).toHaveLength(1);
      expect(manifest.find((item) => item.definition === definition.entity)?.status).toBe('conforming');
    });
    const terms = LOT_2_INDEX_DEFINITIONS.find((definition) => definition.entity === 'comptabilite.AccountPaymentTerm');
    expect(terms.features.views.modes).toEqual(['list']);
    expect(terms.features.bulkActions).toMatchObject({ enabled: false, reason: expect.any(String) });
  });

  test('les désactivations du Lot 1 ont une raison non vide', () => {
    const disabled = listDisabledIndexFeatures([...LOT_1_INDEX_DEFINITIONS, ...LOT_2_INDEX_DEFINITIONS]);
    expect(disabled.length).toBeGreaterThan(0);
    disabled.forEach((item) => expect(item.reason.trim().length).toBeGreaterThan(0));
  });

  test('le Lot 3 déclare les trois index compatibles; Lettrage reste documenté hors preset', () => {
    expect(LOT_3_INDEX_DEFINITIONS).toHaveLength(3);
    LOT_3_INDEX_DEFINITIONS.forEach((definition) => {
      expect(INDEX_DEFINITIONS.filter((item) => item.entity === definition.entity)).toHaveLength(1);
      expect(manifest.find((item) => item.definition === definition.entity)?.status).toBe('conforming');
    });
    expect(manifest.find((item) => item.key === 'reconciliation')).toMatchObject({ status: 'pending', reason: expect.stringContaining('Hors preset') });
  });
});
