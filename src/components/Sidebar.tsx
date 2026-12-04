import React from 'react';
import {
  LayoutDashboard,
  ShieldAlert,
  Terminal,
  Network,
  BookOpen,
  Activity,
  ShieldCheck,
  Sparkles,
  Settings,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Building2,
  Bell,
  LogIn,
  X,
} from 'lucide-react';
import { AppTab, Organization, UserProfile } from '../types';

interface SidebarProps {
  currentTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeIncidentsCount: number;
  unreadNotificationsCount: number;
  selectedIncidentId: string;
  currentUser: UserProfile | null;
  organizations: Organization[];
  selectedOrgId: string;
  onSelectOrg: (orgId: string) => void;
  onOpenAuth: () => void;
  onOpenNotifications: () => void;
}

interface NavItem {
  id: AppTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: string | number;
  badgeTone?: 'danger' | 'primary' | 'info';
  roles?: string[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  activeIncidentsCount,
  unreadNotificationsCount,
  selectedIncidentId,
  currentUser,
  organizations,
  selectedOrgId,
  onSelectOrg,
  onOpenAuth,
  onOpenNotifications,
}) => {
  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'incidents',
      label: 'Incidents',
      icon: ShieldAlert,
      badge: activeIncidentsCount > 0 ? activeIncidentsCount : undefined,
      badgeTone: 'danger',
    },
    {
      id: 'workspace',
      label: 'Workspace',
      icon: Terminal,
      badge: selectedIncidentId,
      badgeTone: 'primary',
    },
    { id: 'graph', label: 'Memory Graph', icon: Network },
    { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
    { id: 'telemetry', label: 'Telemetry', icon: Activity },
    { id: 'copilot', label: 'AI Copilot', icon: Sparkles, badge: 'AI', badgeTone: 'info' },
    { id: 'admin', label: 'Admin & Audit', icon: ShieldCheck },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNav = (tab: AppTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside
      className={`h-full flex flex-col bg-[var(--cm-bg-sidebar)] border-r border-[var(--cm-border)] transition-all duration-200 select-none ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--cm-border)] shrink-0">
        <button
          onClick={() => handleNav('overview')}
          className="flex items-center gap-2.5 text-left group cursor-pointer overflow-hidden"
          title="CaseMind Overview"
        >
          <div className="w-9 h-9 rounded-xl bg-linear-to-br from-[#6366F1] to-[#38BDF8] flex items-center justify-center text-white shadow-md shadow-[#6366F1]/25 shrink-0">
            <BrainCircuit className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-[var(--cm-text-primary)] truncate">
                  CaseMind
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#6366F1]/15 text-[#818CF8] font-mono font-semibold border border-[#6366F1]/30">
                  SRE
                </span>
              </div>
              <p className="text-[10px] text-[var(--cm-text-muted)] font-mono truncate">
                Incident Intelligence
              </p>
            </div>
          )}
        </button>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-lg text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] transition-colors cursor-pointer"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)]"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Organization Selector */}
      {!collapsed && (
        <div className="px-3 py-3 border-b border-[var(--cm-border)]">
          <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--cm-text-muted)] mb-1.5 px-1">
            Organization
          </label>
          <div className="relative flex items-center">
            <Building2 className="w-3.5 h-3.5 text-[#38BDF8] absolute left-2.5 pointer-events-none" />
            <select
              value={selectedOrgId}
              onChange={(e) => onSelectOrg(e.target.value)}
              aria-label="Select Organization"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] text-xs font-medium text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1] cursor-pointer"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.plan})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Primary Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all cursor-pointer group ${
                isActive
                  ? 'bg-[#6366F1]/15 text-[#818CF8] border border-[#6366F1]/30 shadow-xs'
                  : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[#6366F1]'
                      : 'text-[var(--cm-text-muted)] group-hover:text-[var(--cm-text-primary)]'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </div>

              {!collapsed && item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                    item.badgeTone === 'danger'
                      ? 'bg-[#EF4444]/15 text-[#F87171]'
                      : item.badgeTone === 'info'
                      ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                      : 'bg-[#6366F1]/20 text-[#A5B4FC]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Status & User Section */}
      <div className="p-3 border-t border-[var(--cm-border)] space-y-2 shrink-0">
        {!collapsed && (
          <button
            onClick={onOpenNotifications}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--cm-bg-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] text-xs text-[var(--cm-text-secondary)] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Alerts & Signals</span>
            </span>
            {unreadNotificationsCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-mono font-bold">
                {unreadNotificationsCount}
              </span>
            ) : (
              <span className="text-[10px] font-mono text-[var(--cm-text-muted)]">0</span>
            )}
          </button>
        )}

        {currentUser ? (
          <button
            onClick={() => handleNav('settings')}
            className={`w-full flex items-center gap-2.5 p-2 rounded-xl bg-[var(--cm-bg-card)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] transition-colors cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
            title={`${currentUser.name} (${currentUser.role})`}
          >
            {currentUser.avatar ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-8 h-8 rounded-lg object-cover border border-[#6366F1]/40 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#6366F1]/20 text-[#818CF8] flex items-center justify-center text-xs font-bold shrink-0">
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 text-left flex-1">
                <p className="text-xs font-semibold text-[var(--cm-text-primary)] truncate">
                  {currentUser.name}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono text-[#38BDF8] font-semibold">
                    {currentUser.role}
                  </span>
                  <span className="text-[10px] text-[var(--cm-text-muted)] truncate">
                    · {currentUser.team}
                  </span>
                </div>
              </div>
            )}
          </button>
        ) : (
          <button
            onClick={onOpenAuth}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] text-white text-xs font-semibold transition-colors cursor-pointer`}
          >
            <LogIn className="w-3.5 h-3.5" />
            {!collapsed && <span>Sign In</span>}
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-screen sticky top-0 shrink-0">{sidebarContent}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
