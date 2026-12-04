import React, { useState } from 'react';
import {
  Incident,
  GroundedCitation,
  RunbookStep,
  UserProfile,
  AuditLogEntry,
  IncidentStatus,
} from '../types';
import { TEAM_USERS } from '../data/mockIncidents';
import {
  GitBranch,
  FileText,
  CheckCircle2,
  Clock,
  Activity,
  Sparkles,
  Database,
  Terminal,
  Play,
  AlertTriangle,
  MessageSquare,
  Send,
  ThumbsUp,
  ThumbsDown,
  ShieldCheck,
  ArrowLeft,
  Layers,
  Users,
  Search,
} from 'lucide-react';
import { Badge, Button, Card, SeverityBadge, StatusBadge } from './ui';
import { auth } from '../lib/firebase';

interface CaseWorkspaceProps {
  incident: Incident;
  currentUser: UserProfile;
  onBackToTriage: () => void;
  onInspectCitation: (citation: GroundedCitation) => void;
  onOpenPostMortemModal: () => void;
  onUpdateIncident: (updated: Incident) => void;
  onAddAuditLog: (entry: AuditLogEntry) => void;
}

export const CaseWorkspace: React.FC<CaseWorkspaceProps> = ({
  incident,
  currentUser,
  onBackToTriage,
  onInspectCitation,
  onOpenPostMortemModal,
  onUpdateIncident,
  onAddAuditLog,
}) => {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'evidence' | 'telemetry' | 'runbook' | 'resolution'
  >('overview');
  const [logFilter, setLogFilter] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState<string>('');
  const [showAiOnly, setShowAiOnly] = useState<boolean>(false);
  const [newNote, setNewNote] = useState<string>('');
  const [resolutionDraft, setResolutionDraft] = useState<string>(
    incident.resolutionSummary || ''
  );

  const [approvedRemediations, setApprovedRemediations] = useState<
    Record<string, 'APPROVED' | 'REJECTED'>
  >({});
  const [runbookMode, setRunbookMode] = useState<'DRY_RUN' | 'EXECUTE'>('DRY_RUN');
  const [executingStepId, setExecutingStepId] = useState<string | null>(null);
  const [safetyGateModalStep, setSafetyGateModalStep] = useState<RunbookStep | null>(null);

  // AI Investigation state
  const [aiInsight, setAiInsight] = useState<{
    verifiedFacts: string[];
    potentialExplanations: string[];
    missingInformation: string[];
    recommendedActions: string[];
    isFallback?: boolean;
  } | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);

  const isViewer = currentUser.role === 'VIEWER';
  const canApproveSafetyGate = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  const handleRunAiInvestigation = async () => {
    setIsAnalyzingAi(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        const res = await fetch('/api/ai/investigate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ incident }),
        });
        if (res.ok) {
          const data = await res.json();
          setAiInsight(data);
          setIsAnalyzingAi(false);
          return;
        }
      }
      // Deterministic evidence-based synthesis fallback when unauthenticated or offline
      setAiInsight({
        verifiedFacts: [
          `Primary affected service: ${incident.service} in cluster ${incident.cluster}.`,
          `Blast radius: ${incident.blastRadius.affectedUsers.toLocaleString()} users (${incident.blastRadius.pctTraffic}% traffic).`,
          `${incident.telemetryStream.filter((t) => t.level === 'ERROR' || t.level === 'FATAL').length} critical/error telemetry events recorded.`,
        ],
        potentialExplanations: [
          incident.cognitiveSynthesis.probableRootCause,
          ...incident.cognitiveSynthesis.hypotheses
            .filter((h) => !h.refuted)
            .map((h) => `${h.title} (${h.likelihood}% likelihood)`),
        ],
        missingInformation: [
          'Live kernel/cgroup socket metrics from the last 5 minutes require active Prometheus/OpenTelemetry collector.',
          'Sign in with a verified account to run live Gemini AI investigation.',
        ],
        recommendedActions: incident.cognitiveSynthesis.machineSuggestedRemediations.map(
          (r) => `${r.title} (Risk: ${r.risk}, Est: ${r.expectedRecoveryTime})`
        ),
        isFallback: true,
      });
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleReviewRecommendation = (remId: string, status: 'APPROVED' | 'REJECTED') => {
    if (isViewer) return;
    setApprovedRemediations((prev) => ({ ...prev, [remId]: status }));
    onAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser.name,
      role: currentUser.role,
      action: status === 'APPROVED' ? 'RECOMMENDATION_APPROVED' : 'RECOMMENDATION_REJECTED',
      target: remId,
      details: `${currentUser.name} (${currentUser.role}) ${status.toLowerCase()} recommendation ${remId} for ${incident.id}.`,
      severity: 'INFO',
    });
  };

  const handleExecuteStep = (step: RunbookStep) => {
    if (isViewer) return;
    if (step.safetyGate && runbookMode === 'EXECUTE') {
      setSafetyGateModalStep(step);
      return;
    }
    proceedStepExecution(step.id);
  };

  const proceedStepExecution = (stepId: string) => {
    setExecutingStepId(stepId);
    setSafetyGateModalStep(null);

    const updatedSteps = incident.runbook.steps.map((s) =>
      s.id === stepId ? { ...s, status: 'RUNNING' as const } : s
    );
    onUpdateIncident({
      ...incident,
      updatedAt: new Date().toISOString(),
      runbook: { ...incident.runbook, steps: updatedSteps },
    });

    onAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser.name,
      role: currentUser.role,
      action: runbookMode === 'EXECUTE' ? 'RUNBOOK_EXECUTE_STEP' : 'RUNBOOK_DRY_RUN_STEP',
      target: `${incident.runbook.id} / ${stepId}`,
      details: `Initiated ${runbookMode} on cluster ${incident.cluster}.`,
      severity: runbookMode === 'EXECUTE' ? 'MUTATION' : 'INFO',
    });

    setTimeout(() => {
      const output = [
        `[${new Date().toISOString()}] Mode=${runbookMode} Cluster=${incident.cluster}`,
        `[CHECK] Target security context & RBAC gate verified`,
        `[STDOUT] Canary check 200 OK · Zero dropped connections`,
        `[DONE] Step completed cleanly`,
      ];
      const completedSteps = incident.runbook.steps.map((s) =>
        s.id === stepId
          ? {
              ...s,
              status: 'COMPLETED' as const,
              durationMs: 740,
              outputLog: s.outputLog?.length ? [...s.outputLog, ...output] : output,
            }
          : s
      );
      const allDone = completedSteps.every((s) => s.status === 'COMPLETED');
      onUpdateIncident({
        ...incident,
        status: allDone ? 'RESOLVED' : 'MITIGATING',
        updatedAt: new Date().toISOString(),
        runbook: { ...incident.runbook, steps: completedSteps },
      });
      setExecutingStepId(null);
    }, 1100);
  };

  const handleReassign = (newAssigneeId: string) => {
    if (isViewer) return;
    const foundUser = TEAM_USERS.find((u) => u.id === newAssigneeId);
    if (!foundUser) return;

    onUpdateIncident({
      ...incident,
      updatedAt: new Date().toISOString(),
      assignee: {
        name: foundUser.name,
        avatar: foundUser.avatar,
        role: foundUser.team,
        email: foundUser.email,
      },
    });
    onAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser.name,
      role: currentUser.role,
      action: 'INCIDENT_REASSIGNED',
      target: incident.id,
      details: `Reassigned to ${foundUser.name} (${foundUser.role}).`,
      severity: 'INFO',
    });
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer || !newNote.trim()) return;
    const noteObj = {
      id: `note-${Date.now()}`,
      author: currentUser.name,
      role: currentUser.role,
      avatar: currentUser.avatar,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' UTC',
      text: newNote.trim(),
    };
    onUpdateIncident({
      ...incident,
      updatedAt: new Date().toISOString(),
      humanNotes: [...incident.humanNotes, noteObj],
    });
    onAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser.name,
      role: currentUser.role,
      action: 'NOTE_LOGGED',
      target: incident.id,
      details: `Added collaboration note on ${incident.id}.`,
      severity: 'INFO',
    });
    setNewNote('');
  };

  const handleSaveResolution = () => {
    if (isViewer) return;
    onUpdateIncident({
      ...incident,
      resolutionSummary: resolutionDraft,
      updatedAt: new Date().toISOString(),
    });
    onAddAuditLog({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
      actor: currentUser.name,
      role: currentUser.role,
      action: 'RESOLUTION_SUMMARY_UPDATED',
      target: incident.id,
      details: `Updated resolution summary for ${incident.id}.`,
      severity: 'MUTATION',
    });
  };

  const filteredLogs = incident.telemetryStream.filter((ev) => {
    const matchesLevel = logFilter === 'ALL' || ev.level === logFilter;
    const matchesAi = !showAiOnly || ev.aiCorrelated;
    const matchesSearch =
      !logSearch.trim() ||
      ev.message.toLowerCase().includes(logSearch.toLowerCase()) ||
      ev.source.toLowerCase().includes(logSearch.toLowerCase());
    return matchesLevel && matchesAi && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Command Header */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button variant="ghost" size="sm" onClick={onBackToTriage}>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Incidents</span>
            </Button>
            <span className="font-mono text-sm font-bold text-[#818CF8]">{incident.id}</span>
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              disabled={isViewer}
              value={incident.status}
              onChange={(e) =>
                onUpdateIncident({
                  ...incident,
                  status: e.target.value as IncidentStatus,
                  updatedAt: new Date().toISOString(),
                })
              }
              aria-label="Incident Status"
              className="rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-2.5 py-1.5 text-xs font-mono text-[var(--cm-text-primary)] disabled:opacity-50"
            >
              <option value="TRIAGING">TRIAGING</option>
              <option value="INVESTIGATING">INVESTIGATING</option>
              <option value="MITIGATING">MITIGATING</option>
              <option value="MONITORING">MONITORING</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleRunAiInvestigation}
              loading={isAnalyzingAi}
              data-tour="workspace-ai"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>AI RCA Insights</span>
            </Button>

            <Button variant="primary" size="sm" onClick={onOpenPostMortemModal} data-tour="workspace-postmortem">
              <FileText className="w-3.5 h-3.5" />
              <span>Post-Mortem</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-[var(--cm-border)]">
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-bold text-[var(--cm-text-primary)]">
              {incident.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--cm-text-secondary)] font-mono">
              <span>Service: <strong className="text-[var(--cm-text-primary)]">{incident.service}</strong></span>
              <span>·</span>
              <span>Cluster: <strong className="text-[var(--cm-text-primary)]">{incident.cluster}</strong></span>
              <span>·</span>
              <span className="text-[#F87171]">
                Affected: {incident.blastRadius.affectedUsers.toLocaleString()} users
              </span>
              <span>·</span>
              <span>SLA: {incident.status === 'RESOLVED' ? 'Met' : `${incident.slaRemainingMinutes}m`}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-[10px] font-mono uppercase text-[var(--cm-text-muted)]">
                Incident Commander
              </div>
              <select
                disabled={isViewer}
                value={
                  TEAM_USERS.find((u) => u.name === incident.assignee.name)?.id || ''
                }
                onChange={(e) => handleReassign(e.target.value)}
                aria-label="Assign Engineer"
                className="mt-0.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-2.5 py-1 text-xs text-[var(--cm-text-primary)] disabled:opacity-50"
              >
                {!TEAM_USERS.some((u) => u.name === incident.assignee.name) && (
                  <option value="">{incident.assignee.name}</option>
                )}
                {TEAM_USERS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pt-2 border-t border-[var(--cm-border)]" data-tour="workspace-tabs">
          {[
            { id: 'overview', label: 'RCA & AI Insights', icon: Sparkles },
            { id: 'evidence', label: 'Evidence & Memory', icon: Database },
            { id: 'telemetry', label: 'Logs, Metrics & Traces', icon: Activity },
            { id: 'runbook', label: 'Runbooks', icon: Terminal },
            { id: 'resolution', label: 'Resolution & Post-Mortem', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#6366F1]/15 text-[#818CF8] border border-[#6366F1]/30'
                    : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Main Multi-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Left 2 Columns: Active Tab Content */}
        <div className="xl:col-span-2 space-y-5">
          {activeTab === 'overview' && (
            <>
              {/* AI Live Insight Panel (when triggered) */}
              {aiInsight && (
                <Card elevated className="p-5 space-y-4 border-[#6366F1]/40">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[var(--cm-text-primary)] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                      Structured AI Investigation Synthesis
                    </h2>
                    <Badge variant={aiInsight.isFallback ? 'warning' : 'info'}>
                      {aiInsight.isFallback ? 'Local Evidence Synthesis' : 'Gemini Verified'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/25 space-y-1.5">
                      <div className="font-mono font-bold text-[#4ADE80]">VERIFIED FACTS</div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--cm-text-secondary)]">
                        {aiInsight.verifiedFacts.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/25 space-y-1.5">
                      <div className="font-mono font-bold text-[#38BDF8]">POTENTIAL EXPLANATIONS</div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--cm-text-secondary)]">
                        {aiInsight.potentialExplanations.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/25 space-y-1.5">
                      <div className="font-mono font-bold text-[#FBBF24]">MISSING INFORMATION</div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--cm-text-secondary)]">
                        {aiInsight.missingInformation.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-lg bg-[#6366F1]/10 border border-[#6366F1]/25 space-y-1.5">
                      <div className="font-mono font-bold text-[#818CF8]">RECOMMENDED ACTIONS</div>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--cm-text-secondary)]">
                        {aiInsight.recommendedActions.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Card>
              )}

              {/* Root Cause Analysis */}
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                    Cognitive Root Cause Analysis
                  </h2>
                  <Badge variant="primary">
                    {incident.cognitiveSynthesis.confidenceScore}% Confidence
                  </Badge>
                </div>
                <p className="text-xs text-[var(--cm-text-secondary)] leading-relaxed">
                  {incident.cognitiveSynthesis.summary}
                </p>
                <div className="p-3.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border-strong)]">
                  <div className="text-[10px] font-mono uppercase text-[#38BDF8] mb-1">
                    Probable Root Cause
                  </div>
                  <p className="text-xs font-medium text-[var(--cm-text-primary)] leading-relaxed">
                    {incident.cognitiveSynthesis.probableRootCause}
                  </p>
                </div>

                {/* Hypotheses */}
                <div className="space-y-2.5 pt-2">
                  <h3 className="text-xs font-semibold text-[var(--cm-text-primary)]">
                    Evaluated Hypotheses
                  </h3>
                  {incident.cognitiveSynthesis.hypotheses.map((hyp) => (
                    <div
                      key={hyp.id}
                      className="p-3 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--cm-text-primary)]">
                          {hyp.title}
                        </span>
                        <Badge
                          variant={
                            hyp.status === 'CONFIRMED'
                              ? 'success'
                              : hyp.status === 'UNLIKELY'
                              ? 'neutral'
                              : 'warning'
                          }
                        >
                          {hyp.status} · {hyp.likelihood}%
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[var(--cm-text-secondary)]">{hyp.evidence}</p>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Runbook Recommendations */}
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                  Recommended Remediations
                </h2>
                <div className="space-y-2.5">
                  {incident.cognitiveSynthesis.machineSuggestedRemediations.map((rem) => {
                    const reviewState = approvedRemediations[rem.id];
                    return (
                      <div
                        key={rem.id}
                        className="p-3.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[var(--cm-text-primary)]">
                              {rem.title}
                            </span>
                            <Badge variant={rem.risk === 'HIGH' ? 'danger' : rem.risk === 'MEDIUM' ? 'warning' : 'success'}>
                              Risk: {rem.risk}
                            </Badge>
                          </div>
                          <div className="text-[11px] font-mono text-[var(--cm-text-muted)]">
                            Runbook: {rem.runbookId} · Est Recovery: {rem.expectedRecoveryTime} · Confidence: {rem.confidence}%
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!isViewer && (
                            <>
                              <Button
                                variant={reviewState === 'APPROVED' ? 'primary' : 'outline'}
                                size="sm"
                                onClick={() => handleReviewRecommendation(rem.id, 'APPROVED')}
                              >
                                <ThumbsUp className="w-3 h-3" />
                                <span>Approve</span>
                              </Button>
                              <Button
                                variant={reviewState === 'REJECTED' ? 'danger' : 'ghost'}
                                size="sm"
                                onClick={() => handleReviewRecommendation(rem.id, 'REJECTED')}
                              >
                                <ThumbsDown className="w-3 h-3" />
                              </Button>
                            </>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveTab('runbook')}
                          >
                            Open Runbook
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </>
          )}

          {activeTab === 'evidence' && (
            <div className="space-y-5">
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                  Grounded Evidence Citations
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {incident.evidenceProvenance.groundedCitations.map((cit) => (
                    <button
                      key={cit.id}
                      onClick={() => onInspectCitation(cit)}
                      className="text-left p-3.5 rounded-lg bg-[var(--cm-bg-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] transition-colors space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="info">{cit.type}</Badge>
                        <span className="text-[11px] font-mono text-[#4ADE80]">
                          {Math.round(cit.confidenceWeight * 100)}% match
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--cm-text-primary)]">
                        {cit.title}
                      </div>
                      <p className="text-[11px] font-mono text-[var(--cm-text-muted)] line-clamp-2">
                        {cit.snippet}
                      </p>
                    </button>
                  ))}
                </div>
              </Card>

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                  Similar Historical Incidents (Organizational Memory)
                </h2>
                <div className="space-y-2.5">
                  {incident.evidenceProvenance.memoryMatches.map((m) => (
                    <div
                      key={m.incidentId}
                      className="p-3.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#818CF8]">
                          {m.incidentId} · {m.title}
                        </span>
                        <Badge variant="primary">{m.similarityScore}% similarity</Badge>
                      </div>
                      <p className="text-xs text-[var(--cm-text-secondary)]">
                        Resolution: {m.keyResolution}
                      </p>
                      <div className="text-[11px] font-mono text-[var(--cm-text-muted)]">
                        Resolved {m.resolvedDate} in {m.timeToResolve} by {m.author}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {activeTab === 'telemetry' && (
            <div className="space-y-5">
              {/* Metrics Summary */}
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                  Metrics Timeline (Error Rate & P99 Latency)
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {incident.metricsTimeline.slice(-4).map((pt) => (
                    <div
                      key={pt.time}
                      className="p-3 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] font-mono text-xs"
                    >
                      <div className="text-[10px] text-[var(--cm-text-muted)]">{pt.time}</div>
                      <div className="mt-1 text-[#F87171] font-bold">Err: {pt.errorRate}%</div>
                      <div className="text-[#38BDF8]">P99: {pt.latencyP99}ms</div>
                      <div className="text-[var(--cm-text-secondary)]">CPU: {pt.cpuLoad}%</div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Logs & Traces */}
              <Card className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                    Correlated Logs & Traces
                  </h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                      <Search className="w-3 h-3 text-[var(--cm-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={logSearch}
                        onChange={(e) => setLogSearch(e.target.value)}
                        placeholder="Filter logs..."
                        className="pl-7 pr-2.5 py-1 rounded-md bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] text-xs text-[var(--cm-text-primary)]"
                      />
                    </div>
                    <select
                      value={logFilter}
                      onChange={(e) => setLogFilter(e.target.value)}
                      className="rounded-md bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-2 py-1 text-xs text-[var(--cm-text-primary)]"
                    >
                      <option value="ALL">All Levels</option>
                      <option value="FATAL">FATAL</option>
                      <option value="ERROR">ERROR</option>
                      <option value="WARN">WARN</option>
                      <option value="INFO">INFO</option>
                    </select>
                    <label className="flex items-center gap-1.5 text-xs text-[var(--cm-text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showAiOnly}
                        onChange={(e) => setShowAiOnly(e.target.checked)}
                        className="accent-[#6366F1]"
                      />
                      AI Correlated
                    </label>
                  </div>
                </div>

                <div className="space-y-2 max-h-[420px] overflow-y-auto font-mono text-xs">
                  {filteredLogs.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-lg bg-[#090D16] border border-[var(--cm-border)] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              ev.level === 'FATAL' || ev.level === 'ERROR'
                                ? 'danger'
                                : ev.level === 'WARN'
                                ? 'warning'
                                : 'info'
                            }
                          >
                            {ev.level}
                          </Badge>
                          <span className="text-[#38BDF8]">{ev.source}</span>
                          {ev.aiCorrelated && <Badge variant="primary">AI Correlated</Badge>}
                        </div>
                        <span className="text-[10px] text-[#64748B]">{ev.timestamp}</span>
                      </div>
                      <div className="text-[#E2E8F0]">{ev.message}</div>
                      {ev.rawPayload && (
                        <pre className="text-[10px] text-[#94A3B8] overflow-x-auto pt-1">
                          {ev.rawPayload}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {activeTab === 'runbook' && (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                    {incident.runbook.name} ({incident.runbook.id})
                  </h2>
                  <p className="text-[11px] font-mono text-[var(--cm-text-muted)]">
                    Version {incident.runbook.version} · Est {incident.runbook.estimatedMinutes}m · Risk {incident.runbook.riskLevel}
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)]">
                  <button
                    onClick={() => setRunbookMode('DRY_RUN')}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold cursor-pointer ${
                      runbookMode === 'DRY_RUN'
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[var(--cm-text-secondary)]'
                    }`}
                  >
                    DRY RUN
                  </button>
                  <button
                    onClick={() => setRunbookMode('EXECUTE')}
                    disabled={isViewer}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold cursor-pointer disabled:opacity-40 ${
                      runbookMode === 'EXECUTE'
                        ? 'bg-[#EF4444] text-white'
                        : 'text-[var(--cm-text-secondary)]'
                    }`}
                  >
                    LIVE EXECUTE
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {incident.runbook.steps.map((step) => (
                  <div
                    key={step.id}
                    className="p-4 rounded-xl bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-[#6366F1]/15 text-[#818CF8] font-mono text-xs font-bold flex items-center justify-center">
                          {step.stepNumber}
                        </span>
                        <span className="text-xs font-semibold text-[var(--cm-text-primary)]">
                          {step.label}
                        </span>
                        {step.safetyGate && <Badge variant="warning">Safety Gate</Badge>}
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            step.status === 'COMPLETED'
                              ? 'success'
                              : step.status === 'RUNNING'
                              ? 'primary'
                              : 'neutral'
                          }
                        >
                          {step.status}
                        </Badge>
                        {!isViewer && step.status !== 'COMPLETED' && (
                          <Button
                            variant="primary"
                            size="sm"
                            loading={executingStepId === step.id}
                            onClick={() => handleExecuteStep(step)}
                          >
                            <Play className="w-3 h-3" />
                            <span>{runbookMode === 'DRY_RUN' ? 'Simulate' : 'Execute'}</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[var(--cm-text-secondary)]">{step.description}</p>
                    <pre className="p-2.5 rounded-lg bg-[#090D16] border border-[var(--cm-border)] text-[11px] font-mono text-[#38BDF8] overflow-x-auto">
                      $ {step.command}
                    </pre>

                    {step.outputLog && step.outputLog.length > 0 && (
                      <pre className="p-2.5 rounded-lg bg-[#090D16] border border-[var(--cm-border)] text-[11px] font-mono text-[#4ADE80] overflow-x-auto space-y-0.5">
                        {step.outputLog.join('\n')}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {activeTab === 'resolution' && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                  Resolution Summary & Post-Mortem
                </h2>
                <Button variant="primary" size="sm" onClick={onOpenPostMortemModal}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate AI Post-Mortem</span>
                </Button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--cm-text-secondary)]">
                  Official Resolution Summary
                </label>
                <textarea
                  rows={4}
                  disabled={isViewer}
                  value={resolutionDraft}
                  onChange={(e) => setResolutionDraft(e.target.value)}
                  placeholder="Document final root cause verification, mitigation applied, and customer impact window..."
                  className="w-full rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] p-3 text-xs text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
                />
                {!isViewer && (
                  <Button variant="secondary" size="sm" onClick={handleSaveResolution}>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                    <span>Save Resolution Summary</span>
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Right Column: Timeline, Blast Radius & Collaboration */}
        <div className="space-y-5">
          {/* Incident Timeline */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#6366F1]" />
              Causality & Incident Timeline
            </h2>
            <div className="space-y-3">
              {incident.cognitiveSynthesis.causalityFlow.map((item) => (
                <div
                  key={item.step}
                  className="pl-3 border-l-2 border-[#6366F1]/40 space-y-0.5 text-xs"
                >
                  <div className="font-mono text-[10px] text-[#38BDF8]">
                    STEP {item.step} · {item.actor}
                  </div>
                  <div className="font-semibold text-[var(--cm-text-primary)]">{item.action}</div>
                  <div className="text-[11px] text-[var(--cm-text-secondary)]">{item.impact}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Blast Radius */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#EF4444]" />
              Blast Radius & Affected Services
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)]">
                <div className="text-[10px] text-[var(--cm-text-muted)]">Traffic Impact</div>
                <div className="font-mono font-bold text-[#F87171]">
                  {incident.blastRadius.pctTraffic}%
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)]">
                <div className="text-[10px] text-[var(--cm-text-muted)]">Revenue / Hr</div>
                <div className="font-mono font-bold text-[#FBBF24]">
                  {incident.blastRadius.revenueImpactPerHour}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {incident.blastRadius.downstreamServices.map((svc) => (
                <Badge key={svc} variant="neutral">
                  {svc}
                </Badge>
              ))}
            </div>
          </Card>

          {/* Collaboration Comments */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#38BDF8]" />
              Engineering Notes ({incident.humanNotes.length})
            </h2>

            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {incident.humanNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--cm-text-primary)]">
                      {note.author}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--cm-text-muted)]">
                      {note.time}
                    </span>
                  </div>
                  <p className="text-[var(--cm-text-secondary)] leading-relaxed">{note.text}</p>
                </div>
              ))}
            </div>

            {!isViewer && (
              <form onSubmit={handleAddNote} className="flex gap-2 pt-2 border-t border-[var(--cm-border)]">
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add investigation note..."
                  className="flex-1 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-3 py-1.5 text-xs text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
                />
                <Button type="submit" variant="primary" size="sm">
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>

      {/* Safety Gate Confirmation Modal */}
      {safetyGateModalStep && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <Card elevated className="max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#FBBF24]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-[var(--cm-text-primary)]">
                  Production Safety Gate Required
                </h3>
                <p className="text-xs text-[var(--cm-text-secondary)]">
                  Step {safetyGateModalStep.stepNumber}: {safetyGateModalStep.label}
                </p>
              </div>
            </div>
            <pre className="p-3 rounded-lg bg-[#090D16] border border-[var(--cm-border)] text-[11px] font-mono text-[#38BDF8] overflow-x-auto">
              {safetyGateModalStep.command}
            </pre>
            {!canApproveSafetyGate ? (
              <div className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/30 text-xs text-[#F87171]">
                Insufficient role clearance: MANAGER or ADMIN role is required to approve live production mutations.
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSafetyGateModalStep(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => proceedStepExecution(safetyGateModalStep.id)}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Approve & Execute
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
