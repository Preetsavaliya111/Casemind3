import React, { useState, useEffect } from 'react';
import {
  INITIAL_INCIDENTS,
  TEAM_USERS,
  INITIAL_KNOWLEDGE_ARTICLES,
  INITIAL_NOTIFICATIONS,
  INITIAL_COPILOT_MESSAGES,
} from './data/mockIncidents';
import {
  AppTab,
  Incident,
  IncidentStatus,
  GroundedCitation,
  Organization,
  UserProfile,
  UserRole,
  KnowledgeArticle,
  AuditLogEntry,
  NotificationItem,
  CopilotMessage,
} from './types';
import { browserSessionPersistence, onAuthStateChanged, setPersistence } from 'firebase/auth';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { LandingPage } from './components/LandingPage';
import { OverviewDashboard } from './components/OverviewDashboard';
import { TriageCommandBoard } from './components/TriageCommandBoard';
import { CaseWorkspace } from './components/CaseWorkspace';
import { KnowledgeGraphExplorer } from './components/KnowledgeGraphExplorer';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { OperationsAnalytics } from './components/OperationsAnalytics';
import { AdminDashboard } from './components/AdminDashboard';
import { CopilotView } from './components/CopilotView';
import { SettingsView } from './components/SettingsView';
import { PageGuideBanner } from './components/PageGuideBanner';
import { CitationModal } from './components/CitationModal';
import { SimulateIncidentModal } from './components/SimulateIncidentModal';
import { PostMortemModal } from './components/PostMortemModal';
import { CreateTicketModal } from './components/CreateTicketModal';
import { NotificationsModal } from './components/NotificationsModal';
import { SettingsModal } from './components/SettingsModal';
import { CopilotDrawer } from './components/CopilotDrawer';
import { IntroAnimation } from './components/IntroAnimation';
import { AuthModal } from './components/AuthModal';
import {
  Sparkles,
  AlertTriangle,
  Lock,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  auth,
  completeGoogleRedirectSignIn,
  formatAuthError,
  testFirestoreConnection,
  saveIncidentToFirestore,
  subscribeToIncidents,
  saveKnowledgeArticleToFirestore,
  subscribeToKnowledgeArticles,
  listAuditLogsFromFirestore,
  logAuditToFirestore,
  getOrCreateUserProfile,
  listUserProfiles,
  signOutUser,
  updateUserRoleInFirestore,
} from './lib/firebase';

const DEFAULT_ORGS: Organization[] = [
  { id: 'org-acme-sre', name: 'Acme Cloud Production', slug: 'acme-prod', plan: 'ENTERPRISE' },
  { id: 'org-payments-core', name: 'Payments Core Platform', slug: 'payments-core', plan: 'ENTERPRISE' },
];

interface ProtectedRouteProps {
  tabName: string;
  allowedRoles?: UserRole[];
  requireAuth?: boolean;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onRedirectOverview: () => void;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  tabName,
  allowedRoles,
  requireAuth = true,
  currentUser,
  onOpenAuth,
  onRedirectOverview,
  children,
}) => {
  if (requireAuth && !currentUser) {
    return (
      <div className="py-12 px-4 max-w-xl mx-auto text-center">
        <div className="p-8 rounded-2xl bg-[var(--cm-bg-card)] border border-[var(--cm-border-strong)] shadow-2xl space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#818CF8]">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30 text-xs font-mono">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Authentication Required (HTTP 401)</span>
            </div>
            <h2 className="text-lg font-bold text-[var(--cm-text-primary)]">
              {tabName} is Protected
            </h2>
            <p className="text-xs text-[var(--cm-text-secondary)] max-w-md mx-auto leading-relaxed">
              CaseMind Zero-Trust architecture restricts operational consoles, incident mutations, and AI Copilot to authenticated enterprise operators.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={onOpenAuth}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>Sign In or Create Account</span>
            </button>
            <button
              onClick={onRedirectOverview}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[var(--cm-bg-elevated)] hover:bg-[var(--cm-bg-hover)] text-[var(--cm-text-primary)] text-xs font-semibold border border-[var(--cm-border-strong)] cursor-pointer"
            >
              Return to Overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (allowedRoles && currentUser && !allowedRoles.includes(currentUser.role)) {
    return (
      <div className="py-12 px-4 max-w-xl mx-auto text-center">
        <div className="p-8 rounded-2xl bg-[var(--cm-bg-card)] border border-[#EF4444]/40 shadow-2xl space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#F87171]">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EF4444]/15 text-[#F87171] border border-[#EF4444]/30 text-xs font-mono">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Insufficient Clearance (HTTP 403 Forbidden)</span>
            </div>
            <h2 className="text-lg font-bold text-[var(--cm-text-primary)]">
              Role Clearance Required
            </h2>
            <p className="text-xs text-[var(--cm-text-secondary)] max-w-md mx-auto leading-relaxed">
              The <strong>{tabName}</strong> console requires{' '}
              <strong className="text-[#818CF8] font-mono">{allowedRoles.join(' or ')}</strong> clearance.
              Your current role is <strong className="font-mono">{currentUser.role}</strong>.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={onOpenAuth}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>Switch Account</span>
            </button>
            <button
              onClick={onRedirectOverview}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[var(--cm-bg-elevated)] text-[var(--cm-text-primary)] text-xs font-semibold border border-[var(--cm-border-strong)] cursor-pointer"
            >
              Return to Overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default function App() {
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('INC-8942');
  const [showPublicLanding, setShowPublicLanding] = useState<boolean>(true);
  const [currentTab, setCurrentTab] = useState<AppTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [organizations, setOrganizations] = useState<Organization[]>(DEFAULT_ORGS);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(DEFAULT_ORGS[0].id);
  const [globalSearch, setGlobalSearch] = useState<string>('');

  // RBAC & Users state
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [firestoreConnected, setFirestoreConnected] = useState<boolean>(false);

  // Knowledge, Audit, Notifications, Copilot
  const [knowledgeArticles, setKnowledgeArticles] = useState<KnowledgeArticle[]>(
    INITIAL_KNOWLEDGE_ARTICLES
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [copilotMessages, setCopilotMessages] = useState<CopilotMessage[]>(INITIAL_COPILOT_MESSAGES);
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [isGeneratingCopilot, setIsGeneratingCopilot] = useState<boolean>(false);

  // Sync HTML theme class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
  }, [theme]);

  // Global keyboard shortcuts (Ctrl/Cmd+J for Copilot, Ctrl/Cmd+K for Search)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setIsCopilotOpen((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchEl = document.querySelector<HTMLInputElement>('input[aria-label="Global search"]');
        searchEl?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Firebase Auth state restoration
  useEffect(() => {
    let active = true;
    let authChangeId = 0;
    let unsubscribe = () => {};

    const observeAuthState = () => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        const currentChangeId = ++authChangeId;
        setIsAuthLoading(true);
        setAuthStatusError(null);

        if (!firebaseUser) {
          setCurrentUser(null);
          setUsers([]);
          setFirestoreConnected(false);
          setIsAuthLoading(false);
          return;
        }

        if (!firebaseUser.emailVerified) {
          setCurrentUser(null);
          setUsers([]);
          setAuthStatusError('Verify your email address before accessing CaseMind.');
          setIsAuthLoading(false);
          return;
        }

        try {
          const profile = await getOrCreateUserProfile(firebaseUser);
          if (!active || currentChangeId !== authChangeId) return;
          setCurrentUser(profile);
          setUsers(profile.role === 'ADMIN' ? await listUserProfiles() : [profile]);
          const connected = await testFirestoreConnection();
          if (active && currentChangeId === authChangeId) {
            setFirestoreConnected(connected);
            if (!connected) {
              setAuthStatusError(
                'Signed in, but Firestore access is unavailable. Check deployed database rules and configuration.'
              );
            }
          }
        } catch (error) {
          if (!active || currentChangeId !== authChangeId) return;
          setCurrentUser(null);
          setUsers([]);
          setAuthStatusError(formatAuthError(error, { operation: 'authBootstrap' }));
          try {
            await signOutUser();
          } catch (signOutError) {
            console.error('Could not clear invalid Firebase session:', signOutError);
          }
        } finally {
          if (active && currentChangeId === authChangeId) setIsAuthLoading(false);
        }
      });
    };

    setPersistence(auth, browserSessionPersistence)
      .then(() => completeGoogleRedirectSignIn().catch(() => null))
      .then(observeAuthState)
      .catch((error) => {
        if (!active) return;
        setAuthStatusError(
          error instanceof Error ? error.message : 'Unable to initialize secure browser session.'
        );
        setIsAuthLoading(false);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Hydrate per-account state & subscribe to real-time Firestore collections when authenticated
  useEffect(() => {
    if (!currentUser) return;
    const uid = currentUser.id;

    try {
      const savedInc = localStorage.getItem(`casemind_incidents_${uid}`);
      if (savedInc) {
        const parsed = JSON.parse(savedInc) as Incident[];
        if (Array.isArray(parsed) && parsed.length > 0) setIncidents(parsed);
      }
      const savedKb = localStorage.getItem(`casemind_kb_${uid}`);
      if (savedKb) {
        const parsed = JSON.parse(savedKb) as KnowledgeArticle[];
        if (Array.isArray(parsed) && parsed.length > 0) setKnowledgeArticles(parsed);
      }
      const savedAudit = localStorage.getItem(`casemind_audit_${uid}`);
      if (savedAudit) {
        const parsed = JSON.parse(savedAudit) as AuditLogEntry[];
        if (Array.isArray(parsed)) setAuditLogs(parsed);
      }
      const savedCopilot = localStorage.getItem(`casemind_copilot_${uid}`);
      if (savedCopilot) {
        const parsed = JSON.parse(savedCopilot) as CopilotMessage[];
        if (Array.isArray(parsed)) setCopilotMessages(parsed);
      }
    } catch {
      // ignore malformed local cache
    }

    if (!firestoreConnected) return;

    const unsubInc = subscribeToIncidents((remoteIncidents) => {
      setIncidents((prev) => {
        const merged = new Map<string, Incident>();
        for (const inc of prev) merged.set(inc.id, inc);
        for (const remote of remoteIncidents) merged.set(remote.id, { ...remote, isSampleData: false });
        return Array.from(merged.values());
      });
    });

    const unsubKb = subscribeToKnowledgeArticles((remoteArticles) => {
      setKnowledgeArticles((prev) => {
        const merged = new Map<string, KnowledgeArticle>();
        for (const a of prev) merged.set(a.id, a);
        for (const remote of remoteArticles) merged.set(remote.id, remote);
        return Array.from(merged.values());
      });
    });

    if (currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER') {
      listAuditLogsFromFirestore().then((remoteLogs) => {
        if (remoteLogs.length > 0) {
          setAuditLogs((prev) => {
            const merged = new Map<string, AuditLogEntry>();
            for (const l of remoteLogs) merged.set(l.id, l);
            for (const l of prev) merged.set(l.id, l);
            return Array.from(merged.values());
          });
        }
      });
    }

    return () => {
      unsubInc();
      unsubKb();
    };
  }, [currentUser, firestoreConnected]);

  // Persist account-scoped state across logout/login
  useEffect(() => {
    if (!currentUser) return;
    try {
      localStorage.setItem(`casemind_incidents_${currentUser.id}`, JSON.stringify(incidents));
      localStorage.setItem(`casemind_kb_${currentUser.id}`, JSON.stringify(knowledgeArticles));
      localStorage.setItem(`casemind_audit_${currentUser.id}`, JSON.stringify(auditLogs));
      localStorage.setItem(`casemind_copilot_${currentUser.id}`, JSON.stringify(copilotMessages));
    } catch {
      // ignore storage quota errors
    }
  }, [currentUser, incidents, knowledgeArticles, auditLogs, copilotMessages]);

  // Modals
  const [inspectingCitation, setInspectingCitation] = useState<GroundedCitation | null>(null);
  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState<boolean>(false);
  const [isPostMortemOpen, setIsPostMortemOpen] = useState<boolean>(false);
  const [isCreateTicketOpen, setIsCreateTicketOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const [showIntro, setShowIntro] = useState<boolean>(
    () => !sessionStorage.getItem('casemind_intro_seen')
  );
  const [telemetryInterval, setTelemetryInterval] = useState<number>(15);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId) || incidents[0];
  const activeIncidentsCount = incidents.filter((i) => i.status !== 'RESOLVED').length;
  const unreadNotificationsCount = notifications.filter((n) => n.unread).length;

  const handleAddAuditLog = (entry: AuditLogEntry) => {
    const withOrg = { ...entry, orgId: selectedOrgId };
    setAuditLogs((prev) => [withOrg, ...prev]);
    logAuditToFirestore(withOrg).catch((error) => {
      console.error('Audit log write failed:', error);
    });
  };

  const handleSelectIncident = (id: string) => {
    setSelectedIncidentId(id);
    setCurrentTab('workspace');
  };

  const handleQuickRunbook = (incident: Incident) => {
    setSelectedIncidentId(incident.id);
    setCurrentTab('workspace');
    showToast(`Loaded Runbook ${incident.runbook.id} for ${incident.id}`);
  };

  const handleInjectIncident = (newIncident: Incident) => {
    const inc = { ...newIncident, orgId: selectedOrgId, isSampleData: false, updatedAt: new Date().toISOString() };
    setIncidents((prev) => [inc, ...prev]);
    setSelectedIncidentId(inc.id);
    setCurrentTab('workspace');
    showToast(`Injected ${inc.id} (${inc.cognitiveSynthesis.confidenceScore}% AI confidence).`);
    saveIncidentToFirestore(inc).catch((error) => {
      console.error('Simulated incident write failed:', error);
    });
    handleAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser ? currentUser.name : 'Simulation Engine',
      role: currentUser ? currentUser.role : 'ADMIN',
      action: 'INCIDENT_SIMULATED',
      target: inc.id,
      details: `Injected synthetic failure scenario: ${inc.title}`,
      severity: 'MUTATION',
    });
  };

  const handleCreateIncident = (newIncident: Incident) => {
    const inc = {
      ...newIncident,
      orgId: selectedOrgId,
      isSampleData: false,
      updatedAt: new Date().toISOString(),
    };
    setIncidents((prev) => [inc, ...prev]);
    setSelectedIncidentId(inc.id);
    setCurrentTab('workspace');
    showToast(`Incident ${inc.id} created.`);
    saveIncidentToFirestore(inc).catch((error) => {
      console.error('Incident write failed:', error);
      showToast('Incident saved locally; Firestore sync failed.');
    });
    handleAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser ? currentUser.name : 'Anonymous',
      role: currentUser ? currentUser.role : 'AGENT',
      action: 'INCIDENT_CREATED',
      target: inc.id,
      details: `Created incident on ${inc.service}: ${inc.title}`,
      severity: 'MUTATION',
    });
  };

  const handleUpdateIncident = (updated: Incident) => {
    const withTimestamp = { ...updated, updatedAt: new Date().toISOString() };
    setIncidents((prev) => prev.map((inc) => (inc.id === withTimestamp.id ? withTimestamp : inc)));
    saveIncidentToFirestore(withTimestamp).catch((error) => {
      console.error('Incident update failed:', error);
    });
    if (withTimestamp.status === 'RESOLVED' && selectedIncident.status !== 'RESOLVED') {
      showToast(`Incident ${withTimestamp.id} marked RESOLVED.`);
      handleAddAuditLog({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString() + ' UTC',
        actor: currentUser ? currentUser.name : 'Operator',
        role: currentUser ? currentUser.role : 'AGENT',
        action: 'INCIDENT_RESOLVED',
        target: withTimestamp.id,
        details: `Incident marked as resolved.`,
        severity: 'MUTATION',
      });
    }
  };

  const handleBulkUpdateStatus = (ids: string[], status: IncidentStatus) => {
    if (!currentUser || currentUser.role === 'VIEWER') {
      showToast('Authorization required for bulk incident updates.');
      return;
    }
    setIncidents((prev) =>
      prev.map((inc) => {
        if (!ids.includes(inc.id)) return inc;
        const updated = { ...inc, status, updatedAt: new Date().toISOString() };
        saveIncidentToFirestore(updated).catch(() => {});
        return updated;
      })
    );
    showToast(`Updated ${ids.length} incidents to ${status}.`);
    handleAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser.name,
      role: currentUser.role,
      action: 'INCIDENT_BULK_UPDATE',
      target: ids.join(', '),
      details: `Bulk updated ${ids.length} incidents to ${status}.`,
      severity: 'MUTATION',
    });
  };

  const handleAssignIncident = (id: string, assigneeName: string) => {
    const found = availableAssignees.find((u) => u.name === assigneeName);
    if (!found) return;
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== id) return inc;
        const updated = {
          ...inc,
          updatedAt: new Date().toISOString(),
          assignee: {
            name: found.name,
            avatar: found.avatar,
            role: found.team,
            email: found.email,
          },
        };
        saveIncidentToFirestore(updated).catch(() => {});
        return updated;
      })
    );
    showToast(`Assigned ${id} to ${found.name}.`);
  };

  const handleIngestArticle = (newArticle: KnowledgeArticle) => {
    const art = { ...newArticle, orgId: selectedOrgId };
    setKnowledgeArticles((prev) => [art, ...prev]);
    saveKnowledgeArticleToFirestore(art).catch((err) => {
      console.warn('Knowledge article Firestore write note:', err);
    });
    showToast(`Document "${art.title}" ingested & indexed.`);
    handleAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser ? currentUser.name : 'Ingestion Engine',
      role: currentUser ? currentUser.role : 'AGENT',
      action: 'DOCUMENT_INGESTED',
      target: newArticle.id,
      details: `Indexed ${newArticle.title} into Knowledge Base.`,
      severity: 'MUTATION',
    });
  };

  const handleSendMessageCopilot = async (text: string, useSearchGrounding: boolean = false) => {
    const userMsg: CopilotMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
    };
    setCopilotMessages((prev) => [...prev, userMsg]);
    setIsGeneratingCopilot(true);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Sign in with a verified account to query CaseMind Copilot.');
      }
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      };

      const endpoint = useSearchGrounding ? '/api/search-grounding' : '/api/chat';
      const payload = useSearchGrounding
        ? {
            query: text,
            incidentContext: `Incident ${selectedIncident.id} (${selectedIncident.service}): ${selectedIncident.title}.`,
          }
        : {
            message: text,
            activeIncident: selectedIncident,
            conversationHistory: copilotMessages,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Copilot request failed.');

      const citations = useSearchGrounding
        ? (data.webCitations || []).map((c: any) => ({
            title: c.title,
            source: c.uri,
            confidence: 0.95,
          }))
        : data.citations || [];

      setCopilotMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now() + 1}`,
          sender: 'assistant',
          text: data.text,
          timestamp: new Date().toLocaleTimeString() + ' UTC',
          citations,
        },
      ]);
    } catch (err) {
      setCopilotMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now() + 1}`,
          sender: 'assistant',
          text: err instanceof Error ? `Request failed: ${err.message}` : 'Request failed.',
          timestamp: new Date().toLocaleTimeString() + ' UTC',
        },
      ]);
    } finally {
      setIsGeneratingCopilot(false);
    }
  };

  const handleLogin = (user: UserProfile) => {
    setCurrentUser(user);
    setAuthStatusError(null);
    setShowPublicLanding(false);
    showToast(`Authenticated as ${user.name} (${user.role}).`);
  };

  const handleLogout = async () => {
    try {
      await signOutUser();
      setCurrentUser(null);
      setIncidents(INITIAL_INCIDENTS);
      setKnowledgeArticles(INITIAL_KNOWLEDGE_ARTICLES);
      setAuditLogs([]);
      setCopilotMessages(INITIAL_COPILOT_MESSAGES);
      setCurrentTab('overview');
      setShowPublicLanding(true);
      showToast('Signed out successfully.');
    } catch (error) {
      showToast(error instanceof Error ? `Sign out failed: ${error.message}` : 'Sign out failed.');
    }
  };

  const handleUpdateUserRole = async (userId: string, newRole: UserRole) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      showToast('Security Error: Only ADMIN accounts can modify user roles.');
      return;
    }
    if (userId === currentUser.id) {
      showToast('Security Error: Administrators cannot modify their own role.');
      return;
    }
    if (newRole === 'ADMIN') {
      showToast('Security Error: ADMIN role cannot be assigned from the UI.');
      return;
    }
    const targetUser = users.find((u) => u.id === userId);
    if (targetUser?.role === 'ADMIN') {
      showToast('Security Error: Other ADMIN accounts cannot be modified.');
      return;
    }
    try {
      await updateUserRoleInFirestore(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      showToast(`Updated user role to ${newRole}.`);
      handleAddAuditLog({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString() + ' UTC',
        actor: currentUser.name,
        role: currentUser.role,
        action: 'USER_ROLE_UPDATED',
        target: userId,
        details: `Modified RBAC role for ${userId} to ${newRole}.`,
        severity: 'SECURITY',
      });
    } catch (error) {
      showToast(error instanceof Error ? `Role update failed: ${error.message}` : 'Role update failed.');
    }
  };

  const handleDeactivateUser = async (userId: string) => {
    if (!currentUser || currentUser.role !== 'ADMIN') return;
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        await fetch(`/api/admin/users/${encodeURIComponent(userId)}/deactivate`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: 'DEACTIVATED' } : u))
      );
      showToast(`Account ${userId} deactivated.`);
      handleAddAuditLog({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString() + ' UTC',
        actor: currentUser.name,
        role: currentUser.role,
        action: 'USER_DEACTIVATED',
        target: userId,
        details: `Deactivated account and revoked refresh tokens for ${userId}.`,
        severity: 'SECURITY',
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Deactivation failed.');
    }
  };

  const handleRevokeSessions = async (userId: string) => {
    if (!currentUser || currentUser.role !== 'ADMIN') return;
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        await fetch(`/api/admin/users/${encodeURIComponent(userId)}/revoke`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      }
      showToast(`Revoked all active sessions for ${userId}.`);
      handleAddAuditLog({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString() + ' UTC',
        actor: currentUser.name,
        role: currentUser.role,
        action: 'SESSIONS_REVOKED',
        target: userId,
        details: `Revoked active refresh tokens for ${userId}.`,
        severity: 'SECURITY',
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Session revocation failed.');
    }
  };

  const effectiveUser = currentUser || TEAM_USERS[TEAM_USERS.length - 1];

  const canAccessCurrentTab = React.useMemo(() => {
    if (currentTab === 'overview' || currentTab === 'settings') return true;
    if (!currentUser) return false;
    if (currentTab === 'telemetry') {
      return ['ADMIN', 'MANAGER', 'AGENT'].includes(currentUser.role);
    }
    if (currentTab === 'admin') {
      return currentUser.role === 'ADMIN';
    }
    return true;
  }, [currentTab, currentUser]);

  // Merge live organization users (from Firestore) + baseline TEAM_USERS for incident assignment
  const availableAssignees = React.useMemo(() => {
    const byEmail = new Map<string, UserProfile>();
    for (const u of TEAM_USERS) {
      byEmail.set(u.email.toLowerCase(), u);
    }
    for (const u of users) {
      if (u.status !== 'DEACTIVATED') {
        byEmail.set(u.email.toLowerCase(), u);
      }
    }
    if (currentUser && currentUser.status !== 'DEACTIVATED') {
      byEmail.set(currentUser.email.toLowerCase(), currentUser);
    }
    return Array.from(byEmail.values());
  }, [users, currentUser]);

  // Global search filter for quick navigation
  const searchedIncidents = globalSearch.trim()
    ? incidents.filter(
        (i) =>
          i.id.toLowerCase().includes(globalSearch.toLowerCase()) ||
          i.title.toLowerCase().includes(globalSearch.toLowerCase()) ||
          i.service.toLowerCase().includes(globalSearch.toLowerCase())
      )
    : incidents;

  return (
    <>
      {showPublicLanding ? (
        <LandingPage
          onExploreCaseMind={() => {
            setShowPublicLanding(false);
            setCurrentTab('overview');
          }}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          currentUser={currentUser}
          sampleIncident={selectedIncident}
          knowledgeArticles={knowledgeArticles}
          reducedMotion={reducedMotion}
        />
      ) : (
        <div
          className={`min-h-screen bg-[var(--cm-bg-main)] text-[var(--cm-text-primary)] flex font-sans ${
            reducedMotion ? 'motion-reduce' : ''
          }`}
        >
          {showIntro && (
            <IntroAnimation
              onComplete={() => {
                sessionStorage.setItem('casemind_intro_seen', 'true');
                setShowIntro(false);
              }}
              reducedMotion={reducedMotion}
            />
          )}

      {/* Left Collapsible Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeIncidentsCount={activeIncidentsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        selectedIncidentId={selectedIncidentId}
        currentUser={currentUser}
        organizations={organizations}
        selectedOrgId={selectedOrgId}
        onSelectOrg={(orgId) => {
          setSelectedOrgId(orgId);
          showToast(`Switched organization context to ${orgId}.`);
        }}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
      />

      {/* Right Shell: TopBar + Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          currentTab={currentTab}
          selectedIncidentId={selectedIncidentId}
          currentUser={currentUser}
          unreadNotificationsCount={unreadNotificationsCount}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCreateTicket={() => {
            if (!currentUser) {
              showToast('Sign in required to declare a new incident.');
              setIsAuthModalOpen(true);
            } else {
              setIsCreateTicketOpen(true);
            }
          }}
          onOpenCopilotDrawer={() => setIsCopilotOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onLogout={handleLogout}
          onSelectTab={setCurrentTab}
          globalSearch={globalSearch}
          onGlobalSearchChange={(q) => {
            setGlobalSearch(q);
            if (q.trim() && currentTab === 'overview') {
              setCurrentTab('incidents');
            }
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {canAccessCurrentTab && <PageGuideBanner tab={currentTab} />}
          {isAuthLoading && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg-card)] px-4 py-3 text-xs text-[var(--cm-text-secondary)]"
            >
              Verifying secure Firebase session…
            </div>
          )}
          {authStatusError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FBBF24]"
            >
              {authStatusError}
            </div>
          )}

          {currentTab === 'overview' && (
            <OverviewDashboard
              incidents={incidents}
              auditLogs={auditLogs}
              notifications={notifications}
              currentUser={currentUser}
              firestoreConnected={firestoreConnected}
              onSelectIncident={handleSelectIncident}
              onNavigateIncidents={() => setCurrentTab('incidents')}
              onOpenCreateTicket={() =>
                currentUser ? setIsCreateTicketOpen(true) : setIsAuthModalOpen(true)
              }
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onOpenCopilot={() => setCurrentTab('copilot')}
            />
          )}

          {currentTab === 'incidents' && (
            <ProtectedRoute
              tabName="Incidents Queue"
              requireAuth={true}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <TriageCommandBoard
                incidents={searchedIncidents}
                onSelectIncident={handleSelectIncident}
                onOpenSimulate={() => setIsSimulateModalOpen(true)}
                onOpenCreateTicket={() => setIsCreateTicketOpen(true)}
                onQuickRunbook={handleQuickRunbook}
                onBulkUpdateStatus={handleBulkUpdateStatus}
                onAssignIncident={handleAssignIncident}
                availableAssignees={availableAssignees}
                currentUser={effectiveUser}
              />
            </ProtectedRoute>
          )}

          {currentTab === 'workspace' && (
            <ProtectedRoute
              tabName="Incident Workspace"
              requireAuth={true}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <CaseWorkspace
                incident={selectedIncident}
                currentUser={effectiveUser}
                onBackToTriage={() => setCurrentTab('incidents')}
                onInspectCitation={(cit) => setInspectingCitation(cit)}
                onOpenPostMortemModal={() => setIsPostMortemOpen(true)}
                onUpdateIncident={handleUpdateIncident}
                onAddAuditLog={handleAddAuditLog}
              />
            </ProtectedRoute>
          )}

          {currentTab === 'graph' && (
            <ProtectedRoute
              tabName="Memory Graph"
              requireAuth={true}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <KnowledgeGraphExplorer
                incidents={incidents}
                knowledgeArticles={knowledgeArticles}
                onSelectIncident={handleSelectIncident}
              />
            </ProtectedRoute>
          )}

          {currentTab === 'knowledge' && (
            <ProtectedRoute
              tabName="Knowledge Base"
              requireAuth={true}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <KnowledgeBaseView
                articles={knowledgeArticles}
                onIngestArticle={handleIngestArticle}
                onOpenIncident={handleSelectIncident}
                currentUser={currentUser}
              />
            </ProtectedRoute>
          )}

          {currentTab === 'telemetry' && (
            <ProtectedRoute
              tabName="Telemetry & Observability"
              requireAuth={true}
              allowedRoles={['ADMIN', 'MANAGER', 'AGENT']}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <OperationsAnalytics incidents={incidents} telemetryConnected={false} />
            </ProtectedRoute>
          )}

          {currentTab === 'copilot' && (
            <ProtectedRoute
              tabName="AI Copilot"
              requireAuth={true}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <CopilotView
                incidents={incidents}
                activeIncident={selectedIncident}
                onSelectIncidentContext={setSelectedIncidentId}
                knowledgeArticles={knowledgeArticles}
                messages={copilotMessages}
                onSendMessage={handleSendMessageCopilot}
                onClearMessages={() => {
                  setCopilotMessages([]);
                  showToast('Copilot chat cleared.');
                }}
                isGenerating={isGeneratingCopilot}
              />
            </ProtectedRoute>
          )}

          {currentTab === 'admin' && (
            <ProtectedRoute
              tabName="Admin & Audit"
              requireAuth={true}
              allowedRoles={['ADMIN']}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onRedirectOverview={() => setCurrentTab('overview')}
            >
              <AdminDashboard
                users={users}
                currentUser={effectiveUser}
                auditLogs={auditLogs}
                onUpdateUserRole={handleUpdateUserRole}
                onDeactivateUser={handleDeactivateUser}
                onRevokeSessions={handleRevokeSessions}
              />
            </ProtectedRoute>
          )}

          {currentTab === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              organizations={organizations}
              selectedOrgId={selectedOrgId}
              onSelectOrg={setSelectedOrgId}
              onCreateOrg={(name, plan) => {
                const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                const newOrg: Organization = {
                  id: `org-${slug || Date.now()}`,
                  name,
                  slug: slug || `org-${Date.now()}`,
                  plan,
                };
                setOrganizations((prev) => [...prev, newOrg]);
                setSelectedOrgId(newOrg.id);
                showToast(`Created and switched to organization "${name}".`);
              }}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              telemetryInterval={telemetryInterval}
              onChangeTelemetryInterval={setTelemetryInterval}
              reducedMotion={reducedMotion}
              onToggleReducedMotion={setReducedMotion}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onLogout={handleLogout}
              onReplayIntro={() => setShowIntro(true)}
            />
          )}
        </main>
      </div>
        </div>
      )}

      {/* Floating Copilot Drawer */}
      <CopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        activeIncident={selectedIncident}
        messages={copilotMessages}
        onSendMessage={handleSendMessageCopilot}
        isGenerating={isGeneratingCopilot}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLogin={handleLogin}
      />
      <CitationModal
        citation={inspectingCitation}
        onClose={() => setInspectingCitation(null)}
      />
      <SimulateIncidentModal
        isOpen={isSimulateModalOpen}
        onClose={() => setIsSimulateModalOpen(false)}
        onInjectIncident={handleInjectIncident}
      />
      <CreateTicketModal
        isOpen={isCreateTicketOpen}
        onClose={() => setIsCreateTicketOpen(false)}
        onCreateIncident={handleCreateIncident}
        currentUser={effectiveUser}
        availableAssignees={availableAssignees}
      />
      <PostMortemModal
        incident={selectedIncident}
        isOpen={isPostMortemOpen}
        onClose={() => setIsPostMortemOpen(false)}
        onUpdateIncident={handleUpdateIncident}
      />
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllAsRead={() => {
          setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
          showToast('All notifications marked as read.');
        }}
        onSelectNotification={(item) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n))
          );
          if (item.linkIncidentId) {
            setSelectedIncidentId(item.linkIncidentId);
            setCurrentTab('workspace');
            setIsNotificationsOpen(false);
          }
        }}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentUser={effectiveUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        telemetryInterval={telemetryInterval}
        onChangeTelemetryInterval={setTelemetryInterval}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={setReducedMotion}
        onReplayIntro={() => setShowIntro(true)}
      />

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[var(--cm-bg-elevated)] text-[var(--cm-text-primary)] px-4 py-3 rounded-xl shadow-2xl border border-[#6366F1] flex items-center gap-3">
          <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <span className="text-xs font-mono font-medium">{toastMessage}</span>
        </div>
      )}
    </>
  );
}
