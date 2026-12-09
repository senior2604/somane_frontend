// src/features/vente/layouts/VenteLayout.jsx
import { Outlet } from 'react-router-dom';
import ApplicationRouteLayout from '../../../components/ApplicationRouteLayout';

export default function VenteLayout() {
  return (
    <ApplicationRouteLayout contentClassName="somane-app-shell__main--padded">
      <Outlet />
    </ApplicationRouteLayout>
  );
}
