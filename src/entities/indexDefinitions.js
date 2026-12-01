import { piecesIndex } from './accounting/pieces.index';
import { entryLinesIndex } from './accounting/entryLines.index';
import { LOT_1_INDEX_DEFINITIONS } from './accounting/referenceIndexes';
import { LOT_2_INDEX_DEFINITIONS } from './accounting/lot2Indexes';
import { LOT_3_INDEX_DEFINITIONS } from './accounting/lot3Indexes';
import { listDisabledIndexFeatures, validateIndexDefinition } from './indexDefinition';

export const INDEX_DEFINITIONS = Object.freeze([piecesIndex, entryLinesIndex, ...LOT_1_INDEX_DEFINITIONS, ...LOT_2_INDEX_DEFINITIONS, ...LOT_3_INDEX_DEFINITIONS]);

export function registerIndexDefinition(definition, entityDefinition) {
  return validateIndexDefinition(definition, entityDefinition);
}

export { listDisabledIndexFeatures };
