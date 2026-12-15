import {
  Activity,
  BarChart3,
  Bot,
  BrainCircuit,
  ChevronDown,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Table2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DataMindMark } from '../components/brand/DataMindMark';
import { Button } from '../components/ui/Button';
import {
  DatasetUploadProvider,
  useDatasetUpload,
} from '../components/upload/DatasetUploadContext';
import { useThemeSync } from '../hooks/useTheme';
import { logoutUser } from '../services/authApi';
import { useAuthStore } from '../stores/useAuthStore';
import { useUiStore } from '../stores/useUiStore';
import { cn } from '../utils/cn';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard },
  { label: 'Datasets', to: '/app/datasets', icon: Database },
  { label: 'Data Explorer', to: '/app/explorer', icon: Table2 },
  { label: 'AI Analyst', to: '/app/analyst', icon: Bot },
  { label: 'Analytics', to: '/app/analytics', icon: Activity },
  { label: 'Predictive Models', to: '/app/models', icon: BrainCircuit },
  { label: 'Visualization Studio', to: '/app/visualizations', icon: BarChart3 },
  { label: 'Reports', to: '/app/reports', icon: FileSpreadsheet },
  { label: 'Settings', to: '/app/settings', icon: Settings },
];

function AppShellInner() {
  useThemeSync();
  const location = useLocation();
  const navigate = useNavigate();
  const { openFilePicker } = useDatasetUpload();
  const { user, clearSession } = useAuthStore();
  const {
    theme,
    sidebarCollapsed,
    mobileNavOpen,
    toggleTheme,
    toggleSidebarCollapsed,
    setMobileNavOpen,
  } = useUiStore();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.to === '/app'
        ? location.pathname === '/app'
        : location.pathname.startsWith(item.to),
    ) ?? NAV_ITEMS[0];

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logoutUser();
    clearSession();
    navigate('/');
  };

  const displayName = user?.display_name || user?.email?.split('@')[0] || 'Account';

  const renderNavLinks = (collapsed: boolean) => (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-0.5 px-2.5 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/app'}
            onClick={() => setMobileNavOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors',
                isActive
                  ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]',
                collapsed && 'justify-center px-2',
              )
            }
            title={collapsed ? item.label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            {!collapsed ? <span className="truncate">{item.label}</span> : null}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] transition-all duration-150',
          sidebarCollapsed ? 'w-16' : 'w-56',
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-3.5">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <DataMindMark size={24} />
            {!sidebarCollapsed ? (
              <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                DataMind
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} />
            )}
          </button>
        </div>

        {renderNavLinks(sidebarCollapsed)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-60 flex-col border-r border-[var(--border)] bg-[var(--bg-surface)]">
            <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
              <Link
                to="/"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5"
              >
                <DataMindMark size={22} />
                <span className="text-sm font-semibold tracking-tight">DataMind</span>
              </Link>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false)}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={openFilePicker}>
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Upload Dataset</span>
            </Button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-expanded={profileMenuOpen}
                aria-label="User profile menu"
                className="flex h-8 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.6} />
                <span className="hidden max-w-28 truncate sm:inline">{displayName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </button>

              {profileMenuOpen ? (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="dm-surface absolute right-0 z-20 mt-1.5 w-56 rounded-md p-1">
                    <div className="border-b border-[var(--border)] px-3 py-2">
                      <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {displayName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                        {user?.email}
                      </p>
                    </div>
                    <Link
                      to="/app/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-sm px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                      Settings
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs text-[var(--error)] hover:bg-[var(--error-soft)] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0.92, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}

export function AppShell() {
  return (
    <DatasetUploadProvider>
      <AppShellInner />
    </DatasetUploadProvider>
  );
}
