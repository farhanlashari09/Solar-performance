import React, { useEffect, useState } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SolarProvider, useSolar } from './context/SolarContext';
import { MaintenanceProvider, useMaintenance } from './context/MaintenanceContext';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { AuthFlow } from './components/auth/AuthFlow';
import { LandingPage } from './components/landing/LandingPage';
import { SolarSetupScreen } from './components/onboarding/SolarSetupScreen';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { DashboardView } from './components/dashboard/DashboardView';
import { PerformanceView } from './components/performance/PerformanceView';
import { MySolarSystemsView } from './components/systems/MySolarSystemsView';
import { AlertsView } from './components/alerts/AlertsView';
import { MaintenanceHub } from './components/maintenance/MaintenanceHub';
import { TechniciansView } from './components/technicians/TechniciansView';
import { SolarAssistantChatbot } from './components/assistant/SolarAssistantChatbot';
import { ProfileSettingsView } from './components/profile/ProfileSettingsView';
import { AdminPortal, AdminPortalSection } from './components/admin/AdminPortal';
import { Technician } from './types';
import { translatePortalText } from './i18n/portal';

const CLIENT_ROUTES = ['dashboard', 'performance', 'systems', 'alerts', 'maintenance', 'technicians', 'assistant', 'profile'];
const ADMIN_SECTIONS: Record<string, AdminPortalSection> = {
  'admin-overview': 'overview',
  'admin-systems': 'fleet',
  'admin-approvals': 'approvals',
  'admin-technicians': 'technicians',
  'admin-requests': 'tickets',
  'admin-data': 'database',
};
const ADMIN_ROUTES = [...Object.keys(ADMIN_SECTIONS), 'profile'];
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 20_000, retry: 1, refetchOnWindowFocus: true },
  },
});
const ROUTE_PATHS: Record<string, string> = {
  dashboard: '/dashboard',
  performance: '/performance',
  systems: '/systems',
  alerts: '/alerts',
  maintenance: '/maintenance',
  technicians: '/technicians',
  assistant: '/assistant',
  profile: '/profile',
  'admin-overview': '/admin',
  'admin-systems': '/admin/systems',
  'admin-approvals': '/admin/approvals',
  'admin-technicians': '/admin/technicians',
  'admin-requests': '/admin/requests',
  'admin-data': '/admin/data',
};

const routeForPath = (pathname: string): string => {
  if (pathname.startsWith('/systems/')) return 'systems';
  const entry = Object.entries(ROUTE_PATHS).find(([, path]) => path === pathname);
  return entry?.[0] || '';
};

const AppContent: React.FC = () => {
  const { currentUser, isAuthenticated, isSessionLoading, setAuthScreen, logout } = useAuth();
  const { isRtl, language } = useLanguage();
  const { setSelectedTechnicianForBooking } = useMaintenance();
  const { activeSystem, isNewUser, isSystemsLoading, systemsError, systemsLoadedForUserId, refreshSystems } = useSolar();
  const location = useLocation();
  const navigate = useNavigate();
  const userId = currentUser?.id;
  const userRole = currentUser?.role;

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [selectedTechForService, setSelectedTechForService] = useState<Technician | null>(null);
  const [technicianBrandFilter, setTechnicianBrandFilter] = useState('All');
  const [verifiedTechniciansOnly, setVerifiedTechniciansOnly] = useState(false);
  const [showAuthFlow, setShowAuthFlow] = useState(false);

  const role = currentUser?.role;
  const isAdmin = role === 'admin';
  const isCustomer = role === 'customer';
  const roleRoutes = isAdmin ? ADMIN_ROUTES : isCustomer ? CLIENT_ROUTES : [];
  const fallbackRoute = isAdmin ? 'admin-overview' : 'dashboard';
  const matchedRoute = routeForPath(location.pathname);
  const route = roleRoutes.includes(matchedRoute) ? matchedRoute : fallbackRoute;

  useEffect(() => {
    if (!userId || isSessionLoading || !isAuthenticated) return;
    if (!roleRoutes.includes(matchedRoute)) {
      navigate(ROUTE_PATHS[fallbackRoute], { replace: true });
    }
  }, [userId, userRole, isSessionLoading, isAuthenticated, matchedRoute, fallbackRoute, navigate]);

  const navigateTo = (destination: string) => {
    if (!currentUser) return;
    const availableRoutes = currentUser.role === 'admin' ? ADMIN_ROUTES : currentUser.role === 'customer' ? CLIENT_ROUTES : [];
    const landingRoute = currentUser.role === 'admin' ? 'admin-overview' : 'dashboard';
    const nextRoute = availableRoutes.includes(destination) ? destination : landingRoute;
    const search = activeSystem.id !== '__empty__' ? `?system=${encodeURIComponent(activeSystem.id)}` : '';
    navigate(`${ROUTE_PATHS[nextRoute]}${search}`);
  };

  if (isSessionLoading) {
    return <div className="min-h-screen bg-surface-page" aria-busy="true" aria-label="Loading session" />;
  }

  if (!isAuthenticated) {
    if (showAuthFlow) {
      return <AuthFlow onBackToLanding={() => setShowAuthFlow(false)} />;
    }
    return (
      <LandingPage
        onLogin={() => {
          setAuthScreen('login');
          setShowAuthFlow(true);
        }}
        onSignUp={() => {
          setAuthScreen('signup');
          setShowAuthFlow(true);
        }}
      />
    );
  }

  if (!isAdmin && !isCustomer) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-page p-6">
        <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm" role="alert">
          <h1 className="text-xl font-bold text-slate-900">{translatePortalText(language, 'Portal unavailable')}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">{translatePortalText(language, 'Your account role is not supported by this frontend. Please contact the platform administrator.')}</p>
          <button type="button" onClick={logout} className="mt-6 min-h-11 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
            {translatePortalText(language, 'Log out')}
          </button>
        </section>
      </main>
    );
  }

  if (isCustomer && (isSystemsLoading || systemsLoadedForUserId !== currentUser?.id)) {
    return <div className="min-h-screen bg-surface-page" aria-busy="true" aria-label={translatePortalText(language, 'Loading solar systems')} />;
  }

  if (isCustomer && systemsError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-page p-6">
        <section className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm" role="alert">
          <h1 className="text-xl font-bold text-slate-900">{translatePortalText(language, 'Could not load your solar systems')}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">{translatePortalText(language, systemsError)}</p>
          <button
            type="button"
            onClick={() => { void refreshSystems().catch(() => undefined); }}
            className="mt-6 min-h-11 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
          >
            {translatePortalText(language, 'Retry')}
          </button>
        </section>
      </main>
    );
  }

  if (isNewUser && isCustomer) {
    return <SolarSetupScreen />;
  }

  const handleSelectTechnicianForService = (tech: Technician) => {
    setSelectedTechForService(tech);
    setSelectedTechnicianForBooking(tech);
    navigateTo('maintenance');
  };

  const handleOpenNewServiceRequest = () => {
    setSelectedTechForService(null);
    navigateTo('maintenance');
  };

  const handleNavigateToFaultTechnicians = (brand: string) => {
    setTechnicianBrandFilter(brand || 'All');
    setVerifiedTechniciansOnly(true);
    navigateTo('technicians');
  };

  return (
    <div className={`solar-portal flex min-h-screen flex-col bg-surface-page ${isRtl ? 'font-urdu' : ''}`}>
      <a href="#main-content" className="skip-link">{translatePortalText(language, 'Skip to main content')}</a>
      <Header
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onNavigate={navigateTo}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <Sidebar
          currentRoute={route}
          onNavigate={(destination) => {
            if (destination === 'assistant' && isCustomer) {
              setIsAssistantOpen(true);
              setIsMobileMenuOpen(false);
              return;
            }
            navigateTo(destination);
          }}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {isAdmin && ADMIN_SECTIONS[route] && <AdminPortal section={ADMIN_SECTIONS[route]} />}
          {isCustomer && route === 'dashboard' && (
            <DashboardView
              onNavigate={navigateTo}
              onNavigateToTechnicians={handleNavigateToFaultTechnicians}
              onOpenAssistant={() => setIsAssistantOpen(true)}
              onOpenNewServiceRequest={handleOpenNewServiceRequest}
            />
          )}
          {isCustomer && route === 'performance' && (
            <PerformanceView
              onNavigateToMaintenance={() => navigateTo('maintenance')}
              onNavigateToTechnicians={() => navigateTo('technicians')}
            />
          )}
          {isCustomer && route === 'systems' && (
            <MySolarSystemsView
              onOpenOnboarding={() => setIsOnboardingOpen(true)}
              onNavigateToPerformance={() => navigateTo('performance')}
            />
          )}
          {isCustomer && route === 'alerts' && <AlertsView onNavigate={navigateTo} />}
          {isCustomer && route === 'technicians' && (
            <TechniciansView
              onSelectTechnicianForService={handleSelectTechnicianForService}
              initialBrandFilter={technicianBrandFilter}
              initialVerifiedOnly={verifiedTechniciansOnly}
            />
          )}
          {isCustomer && route === 'maintenance' && (
            <MaintenanceHub
              initialTab={selectedTechForService ? 'newRequest' : 'tracking'}
              preSelectedTechnician={selectedTechForService}
              onClearPreSelectedTechnician={() => setSelectedTechForService(null)}
            />
          )}
          {route === 'profile' && <ProfileSettingsView onOpenOnboarding={() => setIsOnboardingOpen(true)} />}
        </main>
      </div>

      {isCustomer && (
        <SolarAssistantChatbot
          isOpen={isAssistantOpen}
          onToggle={() => setIsAssistantOpen(!isAssistantOpen)}
          onNavigateToTechnicians={() => {
            setIsAssistantOpen(false);
            navigateTo('technicians');
          }}
        />
      )}

      {isCustomer && (
        <OnboardingModal
          isOpen={isOnboardingOpen}
          onClose={() => setIsOnboardingOpen(false)}
        />
      )}

    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AuthProvider>
            <SolarProvider>
              <MaintenanceProvider>
                <AppContent />
              </MaintenanceProvider>
            </SolarProvider>
          </AuthProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}
