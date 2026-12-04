import React, { useState } from 'react';
import { UserProfile, UserRole, AuditLogEntry } from '../types';
import {
  ShieldCheck,
  Users,
  FileText,
  Lock,
  Search,
  Download,
  UserX,
  KeyRound,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, Input, Select } from './ui';

interface AdminDashboardProps {
  users: UserProfile[];
  currentUser: UserProfile;
  auditLogs: AuditLogEntry[];
  onUpdateUserRole: (userId: string, newRole: UserRole) => void;
  onDeactivateUser?: (userId: string) => void;
  onRevokeSessions?: (userId: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  users,
  currentUser,
  auditLogs,
  onUpdateUserRole,
  onDeactivateUser,
  onRevokeSessions,
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'audit' | 'security'>('users');
  const [searchUser, setSearchUser] = useState('');
  const [auditFilter, setAuditFilter] = useState<string>('ALL');

  const [pendingAction, setPendingAction] = useState<{
    type: 'ROLE' | 'DEACTIVATE' | 'REVOKE';
    user: UserProfile;
    newRole?: UserRole;
  } | null>(null);

  const isAdmin = currentUser.role === 'ADMIN';

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchUser.toLowerCase()) ||
      u.email.toLowerCase().includes(searchUser.toLowerCase()) ||
      u.team.toLowerCase().includes(searchUser.toLowerCase())
  );

  const filteredAudit = auditLogs.filter(
    (log) => auditFilter === 'ALL' || log.severity === auditFilter
  );

  const handleConfirmDangerousAction = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'ROLE' && pendingAction.newRole) {
      onUpdateUserRole(pendingAction.user.id, pendingAction.newRole);
    } else if (pendingAction.type === 'DEACTIVATE') {
      onDeactivateUser?.(pendingAction.user.id);
    } else if (pendingAction.type === 'REVOKE') {
      onRevokeSessions?.(pendingAction.user.id);
    }
    setPendingAction(null);
  };

  const handleExportAuditCsv = () => {
    const headers = 'id,timestamp,actor,role,action,target,severity,details\n';
    const rows = filteredAudit
      .map(
        (l) =>
          `"${l.id}","${l.timestamp}","${l.actor}","${l.role}","${l.action}","${l.target}","${l.severity}","${l.details.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `casemind-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#6366F1]" />
            Admin & Governance Console
          </h1>
          <p className="text-xs text-[var(--cm-text-secondary)] mt-0.5">
            Enterprise RBAC directory, organization membership, session revocation, and append-only audit trail.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--cm-bg-card)] border border-[var(--cm-border)]" data-tour="admin-tabs">
          {[
            { id: 'users', label: 'User Directory', icon: Users },
            { id: 'audit', label: 'Audit History', icon: FileText },
            { id: 'security', label: 'Security & RBAC', icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#6366F1] text-white'
                    : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'users' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-[var(--cm-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[var(--cm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchUser}
                onChange={(e) => setSearchUser(e.target.value)}
                placeholder="Search users by name, email, team..."
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--cm-text-muted)]">
              <Building2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{filteredUsers.length} members in organization</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] text-[11px] font-mono uppercase text-[var(--cm-text-muted)]">
                  <th className="py-3 px-4">Operator</th>
                  <th className="py-3 px-4">Team / Org</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">MFA / Status</th>
                  <th className="py-3 px-4 text-right">Administrative Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cm-border)]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--cm-bg-elevated)]/60">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[var(--cm-text-primary)]">{u.name}</div>
                      <div className="text-[11px] font-mono text-[var(--cm-text-muted)]">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[var(--cm-text-secondary)]">
                      {u.team} · {u.orgId || 'org-default'}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.role === 'ADMIN' || u.id === currentUser.id ? (
                        <Badge variant="danger" className="font-mono">
                          {u.role} {u.id === currentUser.id ? '(You)' : '(Locked)'}
                        </Badge>
                      ) : (
                        <Select
                          disabled={!isAdmin}
                          value={u.role}
                          onChange={(e) => {
                            const newRole = e.target.value as UserRole;
                            if (newRole === 'ADMIN') return;
                            onUpdateUserRole(u.id, newRole);
                          }}
                          aria-label={`Role for ${u.name}`}
                        >
                          <option value="MANAGER">MANAGER</option>
                          <option value="AGENT">AGENT</option>
                          <option value="VIEWER">VIEWER</option>
                        </Select>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={u.status === 'DEACTIVATED' ? 'danger' : 'success'}>
                          {u.status || 'ACTIVE'}
                        </Badge>
                        {u.mfaEnabled && <Badge variant="info">MFA</Badge>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {isAdmin && u.id !== currentUser.id && u.role !== 'ADMIN' && (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPendingAction({ type: 'REVOKE', user: u })}
                            title="Revoke Refresh Tokens & Sessions"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Revoke Sessions</span>
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setPendingAction({ type: 'DEACTIVATE', user: u })}
                            title="Deactivate Account"
                          >
                            <UserX className="w-3 h-3" />
                            <span>Deactivate</span>
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'audit' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-[var(--cm-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Select
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                aria-label="Filter audit severity"
              >
                <option value="ALL">All Severities</option>
                <option value="SECURITY">SECURITY</option>
                <option value="MUTATION">MUTATION</option>
                <option value="OVERRIDE">OVERRIDE</option>
                <option value="INFO">INFO</option>
              </Select>
              <span className="text-xs font-mono text-[var(--cm-text-muted)]">
                Append-only · {filteredAudit.length} events
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={handleExportAuditCsv}>
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
          </div>

          <div className="divide-y divide-[var(--cm-border)] max-h-[520px] overflow-y-auto">
            {filteredAudit.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--cm-text-muted)]">
                No audit events match this filter.
              </div>
            ) : (
              filteredAudit.map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-[var(--cm-bg-elevated)]/40"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap font-mono">
                      <Badge
                        variant={
                          log.severity === 'SECURITY' || log.severity === 'OVERRIDE'
                            ? 'danger'
                            : log.severity === 'MUTATION'
                            ? 'warning'
                            : 'info'
                        }
                      >
                        {log.severity}
                      </Badge>
                      <span className="font-bold text-[var(--cm-text-primary)]">{log.action}</span>
                      <span className="text-[#818CF8]">→ {log.target}</span>
                    </div>
                    <p className="text-[var(--cm-text-secondary)]">{log.details}</p>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[var(--cm-text-muted)] shrink-0">
                    <div>{log.actor} ({log.role})</div>
                    <div>{log.timestamp}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {activeTab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#22C55E]" />
              Zero-Trust Controls Status
            </h2>
            <ul className="space-y-2 text-xs text-[var(--cm-text-secondary)]">
              <li className="flex justify-between p-2 rounded bg-[var(--cm-bg-secondary)]">
                <span>Firebase ID Token Verification (Revocation Check)</span>
                <Badge variant="success">ENFORCED</Badge>
              </li>
              <li className="flex justify-between p-2 rounded bg-[var(--cm-bg-secondary)]">
                <span>Organization-Level Data Isolation</span>
                <Badge variant="success">ENFORCED</Badge>
              </li>
              <li className="flex justify-between p-2 rounded bg-[var(--cm-bg-secondary)]">
                <span>API Rate Limiting & Zod Schema Validation</span>
                <Badge variant="success">ENFORCED</Badge>
              </li>
              <li className="flex justify-between p-2 rounded bg-[var(--cm-bg-secondary)]">
                <span>Append-Only Server Audit Logs</span>
                <Badge variant="success">ENFORCED</Badge>
              </li>
            </ul>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
              RBAC Permission Matrix
            </h2>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded bg-[var(--cm-bg-secondary)]">
                <strong className="text-[#F87171] font-mono">ADMIN</strong>: Full user, role, org, safety-gate, and audit governance.
              </div>
              <div className="p-2.5 rounded bg-[var(--cm-bg-secondary)]">
                <strong className="text-[#FBBF24] font-mono">MANAGER</strong>: Approve production safety gates, manage incidents & KB.
              </div>
              <div className="p-2.5 rounded bg-[var(--cm-bg-secondary)]">
                <strong className="text-[#38BDF8] font-mono">AGENT</strong>: Investigate, create/update incidents, run dry-run runbooks.
              </div>
              <div className="p-2.5 rounded bg-[var(--cm-bg-secondary)]">
                <strong className="text-[var(--cm-text-secondary)] font-mono">VIEWER</strong>: Read-only access to dashboards and incident timelines.
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Dangerous Action Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!pendingAction}
        title={
          pendingAction?.type === 'DEACTIVATE'
            ? `Deactivate ${pendingAction.user.name}?`
            : pendingAction?.type === 'REVOKE'
            ? `Revoke all active sessions for ${pendingAction.user.name}?`
            : `Confirm Role Change for ${pendingAction?.user.name}`
        }
        description={
          pendingAction?.type === 'DEACTIVATE'
            ? 'This will immediately disable account access and revoke active refresh tokens.'
            : pendingAction?.type === 'REVOKE'
            ? 'The user will be forced to re-authenticate on all devices.'
            : `You are changing ${pendingAction?.user.name}'s role to ${pendingAction?.newRole}. This grants elevated organizational privileges.`
        }
        confirmLabel={
          pendingAction?.type === 'DEACTIVATE'
            ? 'Deactivate Account'
            : pendingAction?.type === 'REVOKE'
            ? 'Revoke Sessions'
            : 'Confirm Role Change'
        }
        onConfirm={handleConfirmDangerousAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};
