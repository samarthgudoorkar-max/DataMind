import { useEffect, useState, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom';
import { Skeleton } from '../components/ui/Skeleton';
import { AppShell } from '../layouts/AppShell';
import { AnalystPage } from '../pages/AnalystPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { AuthPage } from '../pages/AuthPage';
import { DataExplorerPage } from '../pages/DataExplorerPage';
import { DatasetsPage } from '../pages/DatasetsPage';
import { LandingPage } from '../pages/LandingPage';
import { OverviewPage } from '../pages/OverviewPage';
import { PredictiveModelsPage } from '../pages/PredictiveModelsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { VisualizationStudioPage } from '../pages/VisualizationStudioPage';
import { fetchCurrentUser } from '../services/authApi';
import { useAuthStore } from '../stores/useAuthStore';

export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { token, user, setUser, clearSession } = useAuthStore();
  const [verifying, setVerifying] = useState(Boolean(token && !user));

  useEffect(() => {
    let active = true;
    if (!token) {
      setVerifying(false);
      return;
    }
    if (user) {
      setVerifying(false);
    }
    fetchCurrentUser()
      .then((freshUser) => {
        if (active) {
          setUser(freshUser);
          setVerifying(false);
        }
      })
      .catch(() => {
        if (active) {
          clearSession();
          setVerifying(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (!token) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (verifying) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export const appRoutes = [
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <AuthPage mode="login" />,
  },
  {
    path: '/signup',
    element: <AuthPage mode="signup" />,
  },
  {
    path: '/app',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'datasets', element: <DatasetsPage /> },
      { path: 'datasets/:datasetId', element: <DataExplorerPage /> },
      { path: 'explorer', element: <DataExplorerPage /> },
      { path: 'explorer/:datasetId', element: <DataExplorerPage /> },
      { path: 'analyst', element: <AnalystPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'models', element: <PredictiveModelsPage /> },
      { path: 'visualizations', element: <VisualizationStudioPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
];

export const router = createBrowserRouter(appRoutes, {
  basename: import.meta.env.BASE_URL,
});
