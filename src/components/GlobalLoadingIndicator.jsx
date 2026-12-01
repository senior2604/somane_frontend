import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { FiLoader } from 'react-icons/fi';
import { getGlobalLoadingSnapshot, subscribeToGlobalLoading } from '../services/globalLoadingService';

export default function GlobalLoadingIndicator({ navigationPending = false }) {
  const requestLoading = useSyncExternalStore(subscribeToGlobalLoading, getGlobalLoadingSnapshot, () => false);
  const loading = requestLoading || navigationPending;
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let showTimer;
    let hideTimer;

    if (!loading) {
      setShown(false);
      hideTimer = window.setTimeout(() => setMounted(false), 180);
      return () => window.clearTimeout(hideTimer);
    }

    showTimer = window.setTimeout(() => {
      setMounted(true);
      requestAnimationFrame(() => setShown(true));
    }, 250);

    return () => window.clearTimeout(showTimer);
  }, [loading]);

  if (!mounted) return null;

  return (
    <div className={`somane-global-loading${shown ? ' is-visible' : ''}`} role="status" aria-live="polite" aria-busy={loading}>
      <FiLoader className="somane-global-loading__icon" aria-hidden="true" />
      <span>Chargement…</span>
    </div>
  );
}
