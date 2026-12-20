import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSolar } from '../../context/SolarContext';
import { useMaintenance } from '../../context/MaintenanceContext';
import { useAuth } from '../../context/AuthContext';
import { translatePortalText } from '../../i18n/portal';
import { adminSystemsApi } from '../../services/api';
import {
  LayoutDashboard,
  Activity,
  SunMedium,
  AlertTriangle,
  Wrench,
  Users,
  MessageSquare,
  Database,
  Layers,
  Radio,
  Settings,
  LogOut,
  X,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';

interface SidebarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRoute,
  onNavigate,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { t, isRtl, language } = useLanguage();
  const { unreadAlertCount } = useSolar();
  const { serviceRequests } = useMaintenance();
  const { logout, currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  const [pendingConnectionCount, setPendingConnectionCount] = useState(0);

  const activeRequestsCount = serviceRequests.filter(r => r.status !== 'Completed').length;

  useEffect(() => {
    if (!isAdmin) {
      setPendingConnectionCount(0);
      return;
    }
    let active = true;
    const refreshCount = async () => {
      const response = await adminSystemsApi.getPendingConnections();
      if (active && response.success && Array.isArray(response.systems)) {
        setPendingConnectionCount(response.systems.length);
      }
    };
    void refreshCount();
    const intervalId = window.setInterval(() => { void refreshCount(); }, 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isAdmin]);

  const clientNavItems: { id: string; label: string; icon: LucideIcon; badge?: number; badgeColor?: string }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'performance', label: t.nav.performance, icon: Activity },
    { id: 'systems', label: t.nav.systems, icon: SunMedium },
    {
      id: 'alerts',
      label: t.nav.alerts,
      icon: AlertTriangle,
      badge: unreadAlertCount > 0 ? unreadAlertCount : undefined,
      badgeColor: 'bg-amber-500',
    },
    {
      id: 'maintenance',
      label: t.nav.maintenance,
      icon: Wrench,
      badge: activeRequestsCount > 0 ? activeRequestsCount : undefined,
      badgeColor: 'bg-emerald-600',
    },
    { id: 'technicians', label: t.nav.technicians, icon: Users },
    { id: 'assistant', label: t.nav.assistant, icon: MessageSquare },
    { id: 'profile', label: t.nav.profile, icon: Settings },
  ];

  const adminNavItems: { id: string; label: string; icon: LucideIcon; badge?: number; badgeColor?: string }[] = [
    { id: 'admin-overview', label: translatePortalText(language, 'Admin overview'), icon: LayoutDashboard },
    { id: 'admin-systems', label: translatePortalText(language, 'Solar systems'), icon: SunMedium },
    {
      id: 'admin-approvals',
      label: translatePortalText(language, 'Connection Approvals'),
      icon: Radio,
      badge: pendingConnectionCount || undefined,
      badgeColor: 'bg-amber-500',
    },
    { id: 'admin-technicians', label: translatePortalText(language, 'Technician management'), icon: Users },
    { id: 'admin-requests', label: translatePortalText(language, 'Service requests'), icon: Layers },
    { id: 'admin-data', label: translatePortalText(language, 'Platform data'), icon: Database },
    { id: 'profile', label: t.nav.profile, icon: Settings },
  ];
  const navItems = isAdmin ? adminNavItems : clientNavItems;

  const handleNavClick = (route: string) => {
    onNavigate(route);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#173e32] text-slate-200 border-r border-[#102f25]">
      {/* Mobile Header */}
      <div className="flex items-center justify-between p-4 lg:hidden border-b border-slate-800">
        <span className="font-extrabold text-white tracking-normal text-base">
          Solar <span className="text-emerald-400">Care</span>
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label={translatePortalText(language, 'Close sidebar navigation')}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation List */}
      <nav
        aria-label={translatePortalText(language, isAdmin ? 'Admin navigation' : 'Client navigation')}
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {translatePortalText(language, isAdmin ? 'Admin workspace' : 'Client portal')}
        </div>
        <div className="space-y-1">
          {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-[#2e5f49] text-white shadow-sm shadow-black/20 font-semibold'
                  : 'hover:bg-white/10 hover:text-white text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white ${item.badgeColor || 'bg-slate-700'}`}
                  >
                    {item.badge}
                  </span>
                )}
                {isActive && (
                  <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                )}
              </div>
            </button>
          );
          })}
        </div>
      </nav>

      {/* Bottom section: Logout */}
      <div className="p-3 border-t border-slate-800/80 space-y-2 bg-slate-950/40">
        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.nav.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-[calc(100vh-4rem)] sticky top-16 z-20">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label={translatePortalText(language, 'Close sidebar navigation')}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className={`relative z-10 h-full w-72 max-w-[80vw] shadow-2xl ${isRtl ? 'mr-auto' : 'ml-auto'}`}>
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
