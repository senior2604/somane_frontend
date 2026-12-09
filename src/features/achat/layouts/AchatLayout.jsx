// src/features/achat/layouts/AchatLayout.jsx
import { Outlet } from 'react-router-dom';
import ApplicationRouteLayout from '../../../components/ApplicationRouteLayout';

export default function AchatLayout() {
  return (
    <ApplicationRouteLayout contentClassName="somane-app-shell__main--padded">
      <Outlet />
    </ApplicationRouteLayout>
  );
}
