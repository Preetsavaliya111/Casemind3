import React, { useState } from 'react';
import { Organization, UserProfile } from '../types';
import {
  User,
  Building2,
  Shield,
  Bell,
  Plug,
  Sparkles,
  Palette,
  KeyRound,
  LogOut,
  LogIn,
  Sun,
  Moon,
  CheckCircle2,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select } from './ui';

interface SettingsViewProps {
  currentUser: UserProfile | null;
  organizations: Organization[];
  selectedOrgId: string;
  onSelectOrg: (orgId: string) => void;
  onCreateOrg?: (name: string, plan: Organization['plan']) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  telemetryInterval: number;
  onChangeTelemetryInterval: (sec: number) => void;
  reducedMotion: boolean;
  onToggleReducedMotion: (val: boolean) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onReplayIntro: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  organizations,
  selectedOrgId,
  onSelectOrg,
  onCreateOrg,
  theme,
  onToggleTheme,
  telemetryInterval,
  onChangeTelemetryInterval,
  reducedMotion,
  onToggleReducedMotion,
  onOpenAuth,
  onLogout,
  onReplayIntro,
}) => {
  const [section, setSection] = useState<
    'profile' | 'organization' | 'security' | 'notifications' | 'integrations' | 'ai' | 'appearance' | 'sessions'
  >('profile');
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgPlan, setNewOrgPlan] = useState<Organization['plan']>('ENTERPRISE');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const notifySaved = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const nav = [
    { id: 'profile', label: 'Profile & Account', icon: User },
    { id: 'organization', label: 'Organization', icon: Building2 },
    { id: 'security', label: 'Authentication & Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'integrations', label: 'Integrations', icon: Plug },
    { id: 'ai', label: 'AI Configuration', icon: Sparkles },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'sessions', label: 'Session Management', icon: KeyRound },
  ] as const;

  const currentOrg = organizations.find((o) => o.id === selectedOrgId) || organizations[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)]">
          Platform Settings
        </h1>
        <p className="text-xs text-[var(--cm-text-secondary)] mt-0.5">
          Manage your profile, organization context, security posture, integrations, and appearance.
        </p>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/30 text-xs text-[#4ADE80] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Settings Nav */}
        <Card className="p-2.5 h-fit space-y-1">
          <div data-tour="settings-nav" className="space-y-1">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#6366F1]/15 text-[#818CF8] border border-[#6366F1]/30'
                    : 'text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          </div>
        </Card>

        {/* Settings Panel */}
        <Card className="lg:col-span-3 p-6 space-y-5">
          {section === 'profile' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">Profile & Account</h2>
              {currentUser ? (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[var(--cm-text-muted)] mb-1">Full Name</label>
                      <Input defaultValue={currentUser.name} readOnly />
                    </div>
                    <div>
                      <label className="block text-[var(--cm-text-muted)] mb-1">Email</label>
                      <Input defaultValue={currentUser.email} readOnly />
                    </div>
                    <div>
                      <label className="block text-[var(--cm-text-muted)] mb-1">Team</label>
                      <Input defaultValue={currentUser.team} readOnly />
                    </div>
                    <div>
                      <label className="block text-[var(--cm-text-muted)] mb-1">Assigned Role</label>
                      <div className="pt-1.5">
                        <Badge variant="primary">{currentUser.role}</Badge>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between">
                  <span className="text-xs text-[var(--cm-text-secondary)]">
                    You are viewing CaseMind in read-only guest mode.
                  </span>
                  <Button variant="primary" size="sm" onClick={onOpenAuth}>
                    <LogIn className="w-3.5 h-3.5" />
                    Sign In
                  </Button>
                </div>
              )}
            </div>
          )}

          {section === 'organization' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">Organization</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--cm-text-muted)] mb-1">Active Organization</label>
                  <Select
                    value={selectedOrgId}
                    onChange={(e) => {
                      onSelectOrg(e.target.value);
                      notifySaved('Switched active organization workspace.');
                    }}
                    className="w-full"
                  >
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.plan})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[var(--cm-text-muted)] mb-1">Tenant Isolation ID</label>
                  <Input value={currentOrg?.id || 'org-default'} readOnly className="font-mono" />
                </div>
              </div>

              {onCreateOrg && (
                <div className="pt-4 border-t border-[var(--cm-border)] space-y-3">
                  <h3 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                    Create New Organization
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-[var(--cm-text-muted)] mb-1">
                        Organization Name
                      </label>
                      <Input
                        value={newOrgName}
                        onChange={(e) => setNewOrgName(e.target.value)}
                        placeholder="e.g. FinTech Core SRE"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--cm-text-muted)] mb-1">Plan Tier</label>
                      <Select
                        value={newOrgPlan}
                        onChange={(e) => setNewOrgPlan(e.target.value as Organization['plan'])}
                        className="w-full"
                      >
                        <option value="ENTERPRISE">ENTERPRISE</option>
                        <option value="PRO">PRO</option>
                        <option value="STARTER">STARTER</option>
                      </Select>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={newOrgName.trim().length < 3}
                    onClick={() => {
                      onCreateOrg(newOrgName.trim(), newOrgPlan);
                      notifySaved(`Created organization "${newOrgName.trim()}".`);
                      setNewOrgName('');
                    }}
                  >
                    Create & Switch Organization
                  </Button>
                </div>
              )}
            </div>
          )}

          {section === 'security' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">
                Authentication & Security
              </h2>
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[var(--cm-text-primary)]">Email Verification Gate</div>
                    <div className="text-[var(--cm-text-muted)]">Required for all Firebase Auth sessions</div>
                  </div>
                  <Badge variant="success">Verified</Badge>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[var(--cm-text-primary)]">Multi-Factor Authentication (MFA)</div>
                    <div className="text-[var(--cm-text-muted)]">Recommended for ADMIN & MANAGER roles</div>
                  </div>
                  <Badge variant={currentUser?.mfaEnabled ? 'success' : 'warning'}>
                    {currentUser?.mfaEnabled ? 'Enabled' : 'Configure in Firebase Console'}
                  </Badge>
                </div>
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">Notifications</h2>
              <div className="space-y-2.5">
                {['P0 Critical Incident Alerts', 'Safety Gate Approval Requests', 'AI Post-Mortem Ready'].map(
                  (label) => (
                    <label
                      key={label}
                      className="p-3.5 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between cursor-pointer"
                    >
                      <span className="text-[var(--cm-text-primary)]">{label}</span>
                      <input
                        type="checkbox"
                        defaultChecked
                        onChange={() => notifySaved('Notification preference updated.')}
                        className="accent-[#6366F1]"
                      />
                    </label>
                  )
                )}
              </div>
            </div>
          )}

          {section === 'integrations' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">
                Telemetry & External Integrations
              </h2>
              <div className="space-y-2.5">
                {[
                  { name: 'Firebase Auth & Cloud Firestore', status: 'CONNECTED' },
                  { name: 'Google Gemini AI Backend', status: 'SERVER_CONFIGURED' },
                  { name: 'Prometheus / OpenTelemetry OTLP', status: 'DISCONNECTED' },
                  { name: 'PagerDuty / Slack Webhooks', status: 'DISCONNECTED' },
                ].map((intg) => (
                  <div
                    key={intg.name}
                    className="p-3.5 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between"
                  >
                    <span className="font-medium text-[var(--cm-text-primary)]">{intg.name}</span>
                    <Badge
                      variant={
                        intg.status === 'CONNECTED'
                          ? 'success'
                          : intg.status === 'SERVER_CONFIGURED'
                          ? 'info'
                          : 'warning'
                      }
                    >
                      {intg.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'ai' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">AI Configuration</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--cm-text-muted)] mb-1">Gemini Model</label>
                  <Select
                    value={aiModel}
                    onChange={(e) => {
                      setAiModel(e.target.value);
                      notifySaved('AI model preference saved.');
                    }}
                    className="w-full"
                  >
                    <option value="gemini-3.8-flash">Gemini Flash (Fast SRE Synthesis)</option>
                    <option value="gemini-2.5-pro">Gemini Pro (Deep RCA)</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-[var(--cm-text-muted)] mb-1">
                    Telemetry Polling Interval
                  </label>
                  <Select
                    value={telemetryInterval}
                    onChange={(e) => {
                      onChangeTelemetryInterval(Number(e.target.value));
                      notifySaved('Telemetry interval updated.');
                    }}
                    className="w-full"
                  >
                    <option value={0}>Paused (Manual)</option>
                    <option value={15}>Every 15s</option>
                    <option value={30}>Every 30s</option>
                    <option value={60}>Every 60s</option>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {section === 'appearance' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">Appearance</h2>
              <div className="p-4 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[var(--cm-text-primary)]">Color Theme</div>
                  <div className="text-[var(--cm-text-muted)]">
                    Dark-first SRE command center or polished light mode
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={onToggleTheme}>
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>
                </Button>
              </div>

              <label className="p-4 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-semibold text-[var(--cm-text-primary)]">Reduced Motion</div>
                  <div className="text-[var(--cm-text-muted)]">Minimize UI transitions and animations</div>
                </div>
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => onToggleReducedMotion(e.target.checked)}
                  className="accent-[#6366F1]"
                />
              </label>

              <Button variant="outline" size="sm" onClick={onReplayIntro}>
                Replay Boot Sequence
              </Button>
            </div>
          )}

          {section === 'sessions' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--cm-text-primary)]">Session Management</h2>
              <div className="p-4 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[var(--cm-text-primary)]">Current Browser Session</div>
                  <div className="text-[var(--cm-text-muted)]">
                    Persistence: browserSessionPersistence (auto-clears on browser close)
                  </div>
                </div>
                {currentUser ? (
                  <Button variant="danger" size="sm" onClick={onLogout}>
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" onClick={onOpenAuth}>
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
