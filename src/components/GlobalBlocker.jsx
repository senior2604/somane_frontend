import React from 'react';
import { useNavigation, useRevalidator } from 'react-router-dom';
import './GlobalBlocker.css';

export default function GlobalBlocker() {
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  if (navigation.state === 'idle' && revalidator.state === 'idle') return null;

  return (
    <div
      className="somane-global-blocker"
      data-testid="global-navigation-blocker"
      role="status"
      aria-live="polite"
      aria-label="Chargement de la page"
      aria-busy="true"
      style={{ pointerEvents: 'auto' }}
    />
  );
}
