import React from 'react';
import { UiProvider } from '../context/UiContext';
import { ContextualPanelProvider } from '../context/ContextualPanelContext';
import MainLayout from '../layouts/MainLayout';

export default function ApplicationRouteLayout({ children, contentClassName }) {
  return (
    <UiProvider>
      <ContextualPanelProvider>
        <MainLayout contentClassName={contentClassName}>{children}</MainLayout>
      </ContextualPanelProvider>
    </UiProvider>
  );
}
