// src/features/comptabilité/layouts/ComptabiliteLayout.jsx
import { Outlet } from 'react-router-dom';
import ApplicationRouteLayout from '../../../components/ApplicationRouteLayout';

export default function ComptabiliteLayout() {
  return (
    <ApplicationRouteLayout contentClassName="somane-app-shell__main--padded">
      <Outlet />
    </ApplicationRouteLayout>
  );
}
