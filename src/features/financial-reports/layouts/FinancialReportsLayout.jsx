// src/features/financial-reports/layouts/FinancialReportsLayout.jsx
import { Outlet } from 'react-router-dom';
import ApplicationRouteLayout from '../../../components/ApplicationRouteLayout';

export default function FinancialReportsLayout() {
  return (
    <ApplicationRouteLayout contentClassName="somane-app-shell__main--padded">
      <Outlet />
    </ApplicationRouteLayout>
  );
}
