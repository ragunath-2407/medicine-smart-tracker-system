import React, { useState } from 'react';
import {
  Activity,
  AlarmClock,
  BookOpen,
  Cpu,
  CreditCard,
  GitBranch,
  History,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Network,
  Settings,
  Target,
  Workflow,
  X,
} from 'lucide-react';
import { PageId } from '../types/meditrack';
import { useMediTrack } from '../context/MediTrackContext';
import { MediTrackLogo, ModeBanner } from './StatusPrimitives';

interface NavGroup {
  label: string;
  items: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'IoT Platform',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'dashboard', label: 'Live IoT Dashboard', icon: LayoutDashboard },
      { id: 'reminders', label: 'Reminder Schedule', icon: AlarmClock },
      { id: 'rfid', label: 'RFID Card Management', icon: CreditCard, adminOnly: true },
      { id: 'monitoring', label: 'Hardware Monitoring', icon: Activity },
      { id: 'history', label: 'Event History', icon: History },
      { id: 'admin', label: 'Admin Settings', icon: Settings },
    ],
  },
  {
    label: 'Engineering Project',
    items: [
      { id: 'overview', label: 'Project Overview', icon: BookOpen },
      { id: 'objectives', label: 'Project Objectives', icon: Target },
      { id: 'components', label: 'Components', icon: Cpu },
      { id: 'architecture', label: 'System Architecture', icon: Network },
      { id: 'working', label: 'Working Principle', icon: Workflow },
      { id: 'circuit', label: 'Circuit Diagram', icon: GitBranch },
      { id: 'about', label: 'About Project', icon: Info },
    ],
  },
];

const PAGE_TITLES: Record<PageId, string> = {
  home: 'Home',
  overview: 'Project Overview',
  objectives: 'Project Objectives',
  components: 'Hardware Components',
  architecture: 'System Architecture',
  working: 'Working Principle',
  circuit: 'Circuit Diagram',
  dashboard: 'Live IoT Dashboard',
  reminders: 'Medicine Reminder Management',
  rfid: 'RFID Card Management',
  monitoring: 'Hardware Monitoring',
  history: 'Event History',
  admin: 'Admin Settings',
  about: 'About Project',
};

interface SidebarLayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  children: React.ReactNode;
}

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activePage,
  onNavigate,
  children,
}) => {
  const { mode, setMode, user, isAdmin, signInAdmin, signOutAdmin } = useMediTrack();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-navy-950 text-slate-200">
      <div className="h-16 px-5 border-b border-navy-800/80 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded"
        >
          <MediTrackLogo light compact />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white p-1 cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto subtle-scroll px-3 py-4 space-y-6" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-300 hover:bg-navy-800/70 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-navy-800/80 shrink-0 space-y-2.5">
        {user ? (
          <div className="space-y-2">
            <div className="px-1">
              <p className="text-xs font-medium text-white truncate">
                {user.displayName || user.email}
              </p>
              <p className="text-[11px] text-teal-300">
                {isAdmin ? 'Administrator' : 'Standard User'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-navy-800 hover:bg-navy-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void signInAdmin()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-navy-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            Admin Sign In
          </button>
        )}
      </div>
    </div>
  );

  const showModeBanner = ['dashboard', 'reminders', 'rfid', 'monitoring', 'history', 'admin'].includes(activePage);

  return (
    <div className="min-h-screen flex bg-slate-50 text-navy-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-navy-900 rounded-lg cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">MediTrack</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-navy-900 truncate whitespace-nowrap">
                {PAGE_TITLES[activePage]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
              role="group"
              aria-label="Operating mode"
            >
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'demo'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                Demo
              </button>
              <button
                type="button"
                onClick={() => setMode('live')}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'live'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                Live
              </button>
            </div>
          </div>
        </header>

        {showModeBanner && <ModeBanner />}

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div key={activePage} className="animate-panel">
            {children}
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-5 mt-auto">
          <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-navy-900">MediTrack</span>
              <span aria-hidden="true">·</span>
              <span>Intelligent Medicine Reminder and Dispensing System</span>
              <span aria-hidden="true">·</span>
              <span>Asia/Kolkata (IST)</span>
            </div>
            <div>ESP32 · DS3231 RTC · MFRC522 RFID · Firebase</div>
          </div>
        </footer>
      </div>
    </div>
  );
};
