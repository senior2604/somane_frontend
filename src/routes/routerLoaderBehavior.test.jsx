import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createMemoryRouter,
  Outlet,
  Route,
  RouterProvider,
  Routes,
  useRouteError,
  useLocation,
  useNavigate,
  useNavigation,
  useRevalidator,
  useRouteLoaderData,
} from 'react-router-dom';
import GlobalLoadingIndicator from '../components/GlobalLoadingIndicator';
import GlobalBlocker from '../components/GlobalBlocker';
import NavigationLoadError from '../components/NavigationLoadError';

function NestedDeclarativeRoutes({ nestedLoader }) {
  return (
    <Routes>
      <Route path="/b" loader={nestedLoader} element={<div>Page B</div>} />
    </Routes>
  );
}

describe('React Router 7 data-router behavior', () => {
  it('does not execute a loader declared inside Routes rendered by a wildcard route', async () => {
    const nestedLoader = jest.fn(async () => ({ ready: true }));
    const rootLoader = jest.fn(async () => ({ ready: true }));
    const router = createMemoryRouter([{
      id: 'app-root',
      path: '*',
      loader: rootLoader,
      element: <NestedDeclarativeRoutes nestedLoader={nestedLoader} />,
    }], { initialEntries: ['/b'] });

    render(<RouterProvider router={router} />);
    expect(await screen.findByText('Page B')).toBeInTheDocument();
    expect(rootLoader).toHaveBeenCalledTimes(1);
    expect(nestedLoader).not.toHaveBeenCalled();
  });

  it('commits the destination location and renders its error boundary when a route loader rejects', async () => {
    function RouteError() {
      const error = useRouteError();
      return <div role="alert">Erreur B: {error.message}</div>;
    }
    const router = createMemoryRouter([
      { path: '/a', element: <div>Page A</div> },
      { path: '/b', loader: async () => { throw new Error('backend indisponible'); }, element: <div>Page B</div>, errorElement: <RouteError /> },
    ], { initialEntries: ['/a'] });

    render(<RouterProvider router={router} />);
    expect(screen.getByText('Page A')).toBeInTheDocument();
    await act(async () => { await router.navigate('/b'); });
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur B: backend indisponible');
    await waitFor(() => expect(router.state.location.pathname).toBe('/b'));
  });

  it('keeps A visible until the root destination loader has prepared B', async () => {
    let releaseDestination;
    const destinationReady = new Promise((resolve) => { releaseDestination = resolve; });

    function NavigationHost() {
      const location = useLocation();
      const navigate = useNavigate();
      const navigation = useNavigation();
      return (
        <>
          <GlobalLoadingIndicator navigationPending={navigation.state !== 'idle'} />
          <GlobalBlocker />
          {location.pathname === '/a'
            ? <button type="button" onClick={() => navigate('/b')}>A vers B</button>
            : <div>Page B prête</div>}
        </>
      );
    }

    const router = createMemoryRouter([{
      id: 'app-root',
      path: '*',
      loader: async ({ request }) => {
        if (new URL(request.url).pathname === '/b') await destinationReady;
        return null;
      },
      element: <NavigationHost />,
    }], { initialEntries: ['/a'] });

    render(<RouterProvider router={router} />);
    fireEvent.click(await screen.findByRole('button', { name: 'A vers B' }));
    expect(screen.getByRole('button', { name: 'A vers B' })).toBeInTheDocument();
    expect(screen.queryByText('Page B prête')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/a');

    await screen.findByText('Chargement…');
    expect(screen.getByTestId('global-navigation-blocker')).toBeInTheDocument();
    expect(screen.getByTestId('global-navigation-blocker')).toHaveStyle({ pointerEvents: 'auto' });
    expect(screen.queryByText('Chargement de la page')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'A vers B' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/a');

    await act(async () => { releaseDestination(); });
    expect(await screen.findByText('Page B prête')).toBeInTheDocument();
    expect(screen.queryByTestId('global-navigation-blocker')).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/b'));
  });

  it('shows B loader errors, removes the blocker, and retries the root loader', async () => {
    let attempts = 0;

    function NavigationHost() {
      const location = useLocation();
      const navigation = useNavigation();
      const revalidator = useRevalidator();
      const data = useRouteLoaderData('app-root');
      return (
        <>
          <GlobalLoadingIndicator navigationPending={navigation.state !== 'idle' || revalidator.state !== 'idle'} />
          <GlobalBlocker />
          {location.pathname === '/a' && <p>Page A</p>}
          {location.pathname === '/b' && (data?.navigationError
            ? <NavigationLoadError error={data.navigationError} onRetry={() => revalidator.revalidate()} retrying={revalidator.state !== 'idle'} />
            : <p>Page B prête</p>)}
        </>
      );
    }

    const router = createMemoryRouter([{
      id: 'app-root',
      path: '*',
      loader: async ({ request }) => {
        if (new URL(request.url).pathname === '/b' && attempts++ === 0) {
          return { navigationError: { message: 'Service indisponible', code: 'HTTP_500' } };
        }
        return {};
      },
      element: <NavigationHost />,
    }], { initialEntries: ['/a'] });

    render(<RouterProvider router={router} />);
    await act(async () => { await router.navigate('/b'); });

    expect(await screen.findByRole('alert')).toHaveTextContent('Service indisponible');
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByTestId('global-navigation-blocker')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Page B prête')).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
