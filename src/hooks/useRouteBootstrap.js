import { useCallback, useRef } from 'react';
import { useLocation, useRouteLoaderData } from 'react-router-dom';

/** Provides navigation-loader data once, without reusing it for later refreshes. */
export default function useRouteBootstrap(requiredKeys = []) {
  const location = useLocation();
  const routeData = useRouteLoaderData('app-root');
  const consumedDataRef = useRef(null);
  const isCurrentRoute = routeData?.pathname === location.pathname
    && (routeData.search === undefined || routeData.search === location.search);
  const data = isCurrentRoute && requiredKeys.every((key) => (
    Object.prototype.hasOwnProperty.call(routeData, key)
  )) ? routeData : null;

  const consume = useCallback(() => {
    if (!data || consumedDataRef.current === data) return false;
    consumedDataRef.current = data;
    return true;
  }, [data]);

  return { data, consume };
}
