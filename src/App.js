// C:\python\django\somane_fronten\somane_frontend\src\App.js
import AppRouter from "./routes/AppRouter";
import { EntityProvider } from './context/EntityContext';
import { AppearancePreferencesProvider } from './context/AppearancePreferencesContext';
import GlobalTooltipLayer from './components/GlobalTooltipLayer';
import { NotificationProvider } from './context/NotificationContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import './entities';

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AppearancePreferencesProvider>
          <NotificationProvider>
            <GlobalTooltipLayer />
            <AuthProvider>
              <EntityProvider>
                <AppRouter />
              </EntityProvider>
            </AuthProvider>
          </NotificationProvider>
        </AppearancePreferencesProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
