import { businessCacheKey, getCurrentEntityCacheId } from './businessCacheScope';
import { uiService } from './uiService';

export const bootstrapQueryOptions = (entityId = getCurrentEntityCacheId()) => ({
  queryKey: [businessCacheKey('ui:bootstrap', entityId)],
  queryFn: () => uiService.loadBootstrap(),
  staleTime: 30_000,
});
