import { piecesEntity } from './accounting/pieces.entity';
import { entryLinesEntity } from './accounting/entryLines.entity';
import { partnersEntity } from './partners/partners.entity';
import { registerEntityDefinition } from './entityDefinition';
import { INDEX_DEFINITIONS } from './indexDefinitions';

export const ENTITY_DEFINITIONS = Object.freeze([
  registerEntityDefinition(piecesEntity),
  registerEntityDefinition(entryLinesEntity),
  registerEntityDefinition(partnersEntity),
]);

export { piecesEntity, entryLinesEntity, partnersEntity };
export { INDEX_DEFINITIONS };
