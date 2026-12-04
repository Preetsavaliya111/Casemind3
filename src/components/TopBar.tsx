import React, { useState } from 'react';
import {
  Search,
  Bell,
  HelpCircle,
  Plus,
  Sparkles,
  Menu,
  Sun,
  Moon,
  ChevronRight,
  LogIn,
  LogOut,
  Settings,
  User,
  Command,
} from 'lucide-react';
import { AppTab, UserProfile } from '../types';
import { Button } from './ui';

interface TopBarProps {
  currentTab: AppTab;
  selectedIncidentId: string;
  currentUser: UserProfile | null;
  unreadNotificationsCount: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onOpenCreateTicket: () => void;
  onOpenCopilotDrawer: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onSelectTab: (tab: AppTab) => void;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
}

const TAB_LABELS: Record<AppTab, string> = {
  overview: 'Overview',
  incidents: 'Incidents',
  workspace: 'Incident Workspace',
  graph: 'Memory Graph',
  knowledge: 'Knowledge Base',
  telemetry: 'Telemetry',
  admin: 'Admin & Audit',
  copilot: 'AI Copilot',
  settings: 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({
  currentTab,
  selectedIncidentId,
  currentUser,
  unreadNotificationsCount,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenCreateTicket,
  onOpenCopilotDrawer,
  onOpenNotifications,
  onOpenAuth,
  onLogout,
  onSelectTab,
  globalSearch,
  onGlobalSearchChange,
}) => {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-16 bg-[var(--cm-bg-secondary)]/90 backdrop-blur-md border-b border-[var(--cm-border)] px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile Menu + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)]"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
          <button
            onClick={() => onSelectTab('overview')}
            className="text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] font-medium transition-colors cursor-pointer hidden sm:inline"
          >
            CaseMind
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--cm-text-muted)] hidden sm:inline shrink-0" />
          <span className="font-semibold text-[var(--cm-text-primary)] truncate">
            {TAB_LABELS[currentTab]}
          </span>
          {currentTab === 'workspace' && selectedIncidentId && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--cm-text-muted)] shrink-0" />
              <span className="px-2 py-0.5 rounded bg-[#6366F1]/15 text-[#818CF8] font-mono text-[11px] font-semibold border border-[#6366F1]/30">
                {selectedIncidentId}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Center: Global Search */}
      <div className="hidden md:flex flex-1 max-w-md relative">
        <Search className="w-3.5 h-3.5 text-[var(--cm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={globalSearch}
          onChange={(e) => onGlobalSearchChange(e.target.value)}
          placeholder="Search incidents, services, runbooks, KB..."
          aria-label="Global search"
          className="w-full pl-9 pr-16 py-1.5 rounded-lg bg-[var(--cm-bg-card)] border border-[var(--cm-border)] text-xs text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:outline-none focus:border-[#6366F1] focus:ring-1 focus:ring-[#6366F1]"
        />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] text-[10px] font-mono text-[var(--cm-text-muted)]">
          <Command className="w-2.5 h-2.5" />K
        </span>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={onOpenCreateTicket}
          className="hidden sm:inline-flex"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Incident</span>
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenCopilotDrawer}
          title="Open Copilot Drawer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span className="hidden xl:inline">Copilot</span>
        </Button>

        <button
          onClick={onToggleTheme}
          className="p-2 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] border border-transparent hover:border-[var(--cm-border)] transition-colors cursor-pointer"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={onOpenNotifications}
          className="relative p-2 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] border border-transparent hover:border-[var(--cm-border)] transition-colors cursor-pointer"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#EF4444]" />
          )}
        </button>

        <div className="relative">
          <button
            onClick={() => setHelpOpen(!helpOpen)}
            className="p-2 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] border border-transparent hover:border-[var(--cm-border)] transition-colors cursor-pointer"
            aria-label="Help & Shortcuts"
            title="Help & Keyboard Shortcuts"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {helpOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[var(--cm-bg-card)] border border-[var(--cm-border-strong)] shadow-2xl p-4 z-50 space-y-2.5 text-xs">
              <div className="font-semibold text-[var(--cm-text-primary)] border-b border-[var(--cm-border)] pb-2">
                Keyboard Shortcuts & Help
              </div>
              <div className="flex justify-between text-[var(--cm-text-secondary)]">
                <span>Focus Search</span>
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--cm-bg-elevated)] font-mono text-[10px]">Ctrl/⌘ K</kbd>
              </div>
              <div className="flex justify-between text-[var(--cm-text-secondary)]">
                <span>Toggle Copilot</span>
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--cm-bg-elevated)] font-mono text-[10px]">Ctrl/⌘ J</kbd>
              </div>
              <div className="pt-2 border-t border-[var(--cm-border)] text-[11px] text-[var(--cm-text-muted)]">
                CaseMind SRE Platform · Zero-Trust RBAC Enforced
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          {currentUser ? (
            <button
              onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg bg-[var(--cm-bg-card)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] transition-colors cursor-pointer"
            >
              {currentUser.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-6 h-6 rounded-md object-cover"
                />
              ) : (
                <div className="w-6 h-6 rounded-md bg-[#6366F1]/20 text-[#818CF8] flex items-center justify-center text-[10px] font-bold">
                  {currentUser.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-medium text-[var(--cm-text-primary)] max-w-[100px] truncate">
                {currentUser.name}
              </span>
            </button>
          ) : (
            <Button variant="outline" size="sm" onClick={onOpenAuth}>
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Button>
          )}

          {profileMenuOpen && currentUser && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[var(--cm-bg-card)] border border-[var(--cm-border-strong)] shadow-2xl p-2 z-50 space-y-1 text-xs">
              <div className="px-2.5 py-2 border-b border-[var(--cm-border)]">
                <p className="font-semibold text-[var(--cm-text-primary)] truncate">{currentUser.name}</p>
                <p className="text-[11px] text-[var(--cm-text-muted)] truncate">{currentUser.email}</p>
                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#6366F1]/15 text-[#818CF8] font-mono text-[10px] font-semibold">
                  {currentUser.role}
                </span>
              </div>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  onSelectTab('settings');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>Profile & Account</span>
              </button>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  onSelectTab('settings');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[#F87171] hover:bg-[#EF4444]/10 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
