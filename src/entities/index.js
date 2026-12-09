import { piecesEntity } from './accounting/pieces.entity';
import { partnersEntity } from './partners/partners.entity';
import { registerEntityDefinition } from './entityDefinition';
import { INDEX_DEFINITIONS } from './indexDefinitions';

export const ENTITY_DEFINITIONS = Object.freeze([
  registerEntityDefinition(piecesEntity),
  registerEntityDefinition(partnersEntity),
]);

export { piecesEntity, partnersEntity };
export { INDEX_DEFINITIONS };
