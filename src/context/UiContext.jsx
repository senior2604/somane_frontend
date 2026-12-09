import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useEntity } from './EntityContext';
import { securityService } from '../services/securityAccess';
import { useLanguage } from './LanguageContext';
import { useQuery } from '@tanstack/react-query';
import { bootstrapQueryOptions } from '../services/bootstrapQuery';
import { queryClient } from '../services/queryClient';

const UiContext = createContext(null);

export function UiProvider({ children }) {
  const { activeEntity } = useEntity();
  const { setLanguage, setTranslations } = useLanguage();
  const [configuration, setConfiguration] = useState(null);
  const [security, setSecurity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const bootstrapQuery = useQuery(bootstrapQueryOptions(activeEntity?.id));
  const reload = useCallback(async () => {
    setError(null);
    setSecurity(null);
    try {
      const [bootstrapResult, securityResult] = await Promise.allSettled([
        queryClient.fetchQuery({ ...bootstrapQueryOptions(activeEntity?.id), staleTime: 0 }),
        securityService.fetchMe(),
      ]);
      if (bootstrapResult.status === 'rejected') throw bootstrapResult.reason;
      setConfiguration(bootstrapResult.value);
      setLanguage(bootstrapResult.value?.user?.lang || 'fr_FR', bootstrapResult.value?.user?.language_direction);
      setTranslations(bootstrapResult.value?.translations || {});
      if (securityResult.status === 'fulfilled') setSecurity(securityResult.value);
      else {
        setSecurity(null);
        setError(securityResult.reason?.message || 'Impossible de charger les permissions');
      }
    } catch (exception) {
      setConfiguration(null);
      setSecurity(null);
      setError(exception?.message || 'Impossible de charger la configuration UI');
    }
  }, [activeEntity?.id, setLanguage, setTranslations]);

  useEffect(() => {
    if (bootstrapQuery.data) {
      setConfiguration(bootstrapQuery.data);
      setLanguage(bootstrapQuery.data?.user?.lang || 'fr_FR', bootstrapQuery.data?.user?.language_direction);
      setTranslations(bootstrapQuery.data?.translations || {});
    }
    if (bootstrapQuery.error) setError(bootstrapQuery.error.message || 'Impossible de charger la configuration UI');
    setLoading(bootstrapQuery.isPending);
  }, [bootstrapQuery.data, bootstrapQuery.error, bootstrapQuery.isPending, setLanguage, setTranslations]);

  useEffect(() => {
    securityService.fetchMe().then(setSecurity).catch((exception) => {
      setSecurity(null);
      setError(exception?.message || 'Impossible de charger les permissions');
    });
  }, [activeEntity?.id]);

  useEffect(() => {
    const handleLanguageChange = () => reload();
    window.addEventListener('somane:language-changed', handleLanguageChange);
    return () => window.removeEventListener('somane:language-changed', handleLanguageChange);
  }, [reload]);

  return (
    <UiContext.Provider value={{ configuration, security, loading, error, reload }}>
      {children}
    </UiContext.Provider>
  );
}

export function useUi() {
  const value = useContext(UiContext);
  if (!value) throw new Error('useUi doit être utilisé dans UiProvider');
  return value;
}

export function useOptionalUi() {
  return useContext(UiContext);
}
