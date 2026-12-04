import React, { useMemo, useState } from 'react';
import {
  Activity,
  Sparkles,
  Database,
  Lock,
  Plus,
  MoreVertical,
  ArrowUpRight,
} from 'lucide-react';
import { AuditLogEntry, Incident, NotificationItem, UserProfile } from '../types';
import { Badge, Button, Card, StatusBadge } from './ui';

interface OverviewDashboardProps {
  incidents: Incident[];
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
  currentUser: UserProfile | null;
  firestoreConnected: boolean;
  onSelectIncident: (id: string) => void;
  onNavigateIncidents: () => void;
  onOpenCreateTicket: () => void;
  onOpenAuth: () => void;
  onOpenCopilot: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  incidents,
  currentUser,
  firestoreConnected,
  onSelectIncident,
  onNavigateIncidents,
  onOpenCreateTicket,
  onOpenAuth,
  onOpenCopilot,
}) => {
  const [trendRange, setTrendRange] = useState<'Weekly' | 'Monthly' | 'Yearly'>('Monthly');
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(4);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const exportSummaryJson = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setOpenMenuId(null);
  };

  const renderCardMenu = (
    id: string,
    actions: Array<{ label: string; onClick: () => void }>
  ) => (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpenMenuId((prev) => (prev === id ? null : id));
        }}
        aria-label={`Card options for ${id}`}
        className="p-1 rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] transition-colors cursor-pointer"
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>
      {openMenuId === id && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 mt-1 w-44 rounded-xl bg-[var(--cm-bg-card)] border border-[var(--cm-border-strong)] shadow-xl p-1.5 z-40 space-y-0.5 text-xs"
        >
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                act.onClick();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] cursor-pointer transition-colors"
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const totalIncidents = incidents.length;
  const activeIncidents = incidents.filter((i) => i.status !== 'RESOLVED');
  const criticalCount = incidents.filter(
    (i) => (i.severity.startsWith('P0') || i.severity.startsWith('P1')) && i.status !== 'RESOLVED'
  ).length;
  const backlogPct =
    totalIncidents > 0 ? Math.round((activeIncidents.length / totalIncidents) * 100) : 0;

  const avgAiConfidence = useMemo(() => {
    if (incidents.length === 0) return 0;
    const sum = incidents.reduce((acc, i) => acc + i.cognitiveSynthesis.confidenceScore, 0);
    return Math.round(sum / incidents.length);
  }, [incidents]);

  const isSampleOnly = !firestoreConnected || incidents.every((i) => i.isSampleData !== false);

  // System Health Score (0 - 1000) computed from active criticals & resolved ratio
  const healthScore = useMemo(() => {
    const base = 920 - criticalCount * 75 - (activeIncidents.length - criticalCount) * 25;
    return Math.max(320, Math.min(990, base));
  }, [criticalCount, activeIncidents.length]);

  const healthLabel =
    healthScore >= 800 ? 'Healthy' : healthScore >= 600 ? 'Elevated' : 'Critical';

  // Smooth SVG Area Line Chart points with distinct X-axis labels per period
  const chartSeries = useMemo(() => {
    if (trendRange === 'Weekly') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const vals = [38, 52, 61, 47, 74, 44, 56 + activeIncidents.length * 2];
      return days.map((label, idx) => ({ label, value: Math.min(98, vals[idx]) }));
    }
    if (trendRange === 'Yearly') {
      const years = ['2021', '2022', '2023', '2024', '2025', '2026'];
      const vals = [32, 46, 58, 69, 77, 84 + activeIncidents.length];
      return years.map((label, idx) => ({ label, value: Math.min(98, vals[idx]) }));
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const vals = [48, 44, 58, 52, 63, 79, 67, 74, 71, 59, 46, 41 + activeIncidents.length * 2];
    return months.map((label, idx) => ({ label, value: Math.min(98, vals[idx]) }));
  }, [trendRange, activeIncidents.length]);

  const svgW = 640;
  const svgH = 190;
  const padX = 24;
  const padY = 20;
  const coords = chartSeries.map((pt, i) => {
    const x = padX + (i / (chartSeries.length - 1)) * (svgW - padX * 2);
    const y = svgH - padY - (pt.value / 100) * (svgH - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, i) => {
      if (i === 0) return `M ${c.x} ${c.y}`;
      const prev = coords[i - 1];
      const cx = (prev.x + c.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${c.y}, ${c.x} ${c.y}`;
    })
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${svgH - padY} L ${coords[0].x} ${svgH - padY} Z`;

  // Donut / Pie Chart slices by Incident Severity
  const severitySlices = useMemo(() => {
    const p0 = incidents.filter((i) => i.severity.startsWith('P0')).length;
    const p1 = incidents.filter((i) => i.severity.startsWith('P1')).length;
    const p2 = incidents.filter((i) => i.severity.startsWith('P2')).length;
    const p3 = incidents.filter((i) => i.severity.startsWith('P3')).length;
    const total = Math.max(1, p0 + p1 + p2 + p3);
    const items = [
      { label: 'P0 Critical', count: p0, color: '#EF4444' },
      { label: 'P1 High', count: p1, color: '#F59E0B' },
      { label: 'P2 Medium', count: p2, color: '#38BDF8' },
      { label: 'P3 Low', count: p3, color: '#22C55E' },
    ];
    let cumulative = 0;
    return items.map((item) => {
      const pct = Math.round((item.count / total) * 100);
      const start = cumulative;
      cumulative += (item.count / total) * 100;
      return { ...item, pct, start };
    });
  }, [incidents]);

  // Gauge arc calculation (180 deg semi-circle)
  const gaugePct = healthScore / 1000;
  const gaugeRadius = 74;
  const gaugeCirc = Math.PI * gaugeRadius;
  const gaugeDashOffset = gaugeCirc * (1 - gaugePct);

  // Responder vs AI Performance bars
  const performanceRows = [
    { label: 'AI RCA Synthesis', score: avgAiConfidence, tone: 'bg-[#38BDF8]' },
    { label: 'Elena Rostova (Admin)', score: 92, tone: 'bg-[#22C55E]' },
    { label: 'Marcus Vance (Lead SRE)', score: 86, tone: 'bg-[#0EA5E9]' },
    { label: 'Runbook Auto-Verify', score: 94, tone: 'bg-[#38BDF8]' },
  ];

  const safeHoveredIdx =
    hoveredPointIdx !== null
      ? Math.min(hoveredPointIdx, coords.length - 1)
      : Math.min(3, coords.length - 1);
  const activePoint = coords[safeHoveredIdx] || coords[0];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)]">
              AI-Powered SRE Operations Suite
            </h1>
            {isSampleOnly ? (
              <Badge variant="warning">
                <Database className="w-3 h-3" />
                Sample Dataset
              </Badge>
            ) : (
              <Badge variant="success">
                <Database className="w-3 h-3" />
                Firestore Connected
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--cm-text-secondary)] mt-0.5">
            Key metrics, AI investigation volume, service health score, and incident triage feed.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {!currentUser && (
            <Button variant="outline" size="sm" onClick={onOpenAuth}>
              <Lock className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Sign In</span>
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onOpenCopilot} data-tour="overview-copilot">
            <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Ask Copilot</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onOpenCreateTicket} data-tour="overview-declare">
            <Plus className="w-3.5 h-3.5" />
            <span>Declare Incident</span>
          </Button>
        </div>
      </div>

      {/* Executive 2-Column Layout (8 cols Left / 4 cols Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT COLUMN */}
        <div className="xl:col-span-8 space-y-5">
          {/* 4 Key Metric Cards */}
          <div>
            <div className="text-xs font-semibold text-[var(--cm-text-secondary)] mb-2.5">
              Key Metrics (Live)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <Card className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--cm-text-secondary)]">
                  <span>Active Incidents</span>
                  {renderCardMenu('active-incidents', [
                    { label: 'View Incidents Queue', onClick: onNavigateIncidents },
                    { label: 'Declare New Incident', onClick: onOpenCreateTicket },
                  ])}
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
                  {activeIncidents.length}
                </div>
              </Card>

              <Card className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--cm-text-secondary)]">
                  <span>AI RCA Confidence</span>
                  {renderCardMenu('ai-confidence', [
                    { label: 'Ask AI Copilot', onClick: onOpenCopilot },
                    ...(incidents[0]
                      ? [{ label: `Inspect ${incidents[0].id}`, onClick: () => onSelectIncident(incidents[0].id) }]
                      : []),
                  ])}
                </div>
                <div className="text-2xl font-bold font-mono text-[#38BDF8]">
                  {avgAiConfidence}%
                </div>
              </Card>

              <Card className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--cm-text-secondary)]">
                  <span>Avg. Response (MTTA)</span>
                  {renderCardMenu('mtta', [
                    { label: 'Open Incidents Queue', onClick: onNavigateIncidents },
                    {
                      label: 'Export Metrics JSON',
                      onClick: () =>
                        exportSummaryJson('casemind-mtta-metrics.json', {
                          mtta: '2.4m',
                          activeIncidents: activeIncidents.length,
                          avgAiConfidence,
                        }),
                    },
                  ])}
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
                  2.4m
                </div>
              </Card>

              <Card className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--cm-text-secondary)]">
                  <span>Open Backlog</span>
                  {renderCardMenu('backlog', [
                    { label: 'View Open Backlog', onClick: onNavigateIncidents },
                    { label: 'Declare Incident', onClick: onOpenCreateTicket },
                  ])}
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold font-mono text-[#F87171]">
                    {backlogPct}%
                  </span>
                  <span className="text-[11px] font-mono text-[#F87171]">
                    ({criticalCount} Crit)
                  </span>
                </div>
              </Card>
            </div>
          </div>

          {/* Smooth Area Line Chart */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                  AI-Assisted Investigations Over Time
                </h2>
                <p className="text-[11px] text-[var(--cm-text-muted)]">
                  Correlated telemetry spans & automated root-cause runs
                </p>
              </div>
              <select
                value={trendRange}
                onChange={(e) => setTrendRange(e.target.value as any)}
                aria-label="Select trend period"
                className="rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-2.5 py-1 text-xs text-[var(--cm-text-primary)]"
              >
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="Yearly">Yearly</option>
              </select>
            </div>

            <div className="relative">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-48 overflow-visible">
                <defs>
                  <linearGradient id="cm-area-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {[0.25, 0.5, 0.75].map((f) => (
                  <line
                    key={f}
                    x1={padX}
                    y1={padY + f * (svgH - padY * 2)}
                    x2={svgW - padX}
                    y2={padY + f * (svgH - padY * 2)}
                    stroke="#1E293B"
                    strokeDasharray="3 3"
                  />
                ))}

                {/* Area + Line */}
                <path d={areaPath} fill="url(#cm-area-grad)" />
                <path d={linePath} fill="none" stroke="#38BDF8" strokeWidth="2.5" />

                {/* Active Vertical Guide & Tooltip */}
                {activePoint && (
                  <>
                    <line
                      x1={activePoint.x}
                      y1={activePoint.y}
                      x2={activePoint.x}
                      y2={svgH - padY}
                      stroke="#38BDF8"
                      strokeOpacity="0.5"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={activePoint.x}
                      cy={activePoint.y}
                      r="5"
                      fill="#05070B"
                      stroke="#38BDF8"
                      strokeWidth="2.5"
                    />
                    <g transform={`translate(${Math.min(svgW - 140, Math.max(20, activePoint.x - 55))}, ${Math.max(4, activePoint.y - 42)})`}>
                      <rect width="124" height="32" rx="6" fill="#0EA5E9" />
                      <text x="62" y="14" textAnchor="middle" className="fill-[#05070B] text-[9px] font-mono font-bold">
                        {activePoint.label} ({trendRange})
                      </text>
                      <text x="62" y="25" textAnchor="middle" className="fill-[#05070B] text-[9px] font-mono">
                        AI Handled: {activePoint.value}
                      </text>
                    </g>
                  </>
                )}

                {/* Hoverable Points & Month Labels */}
                {coords.map((c, idx) => (
                  <g key={c.label}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r="10"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPointIdx(idx)}
                    />
                    <text
                      x={c.x}
                      y={svgH - 4}
                      textAnchor="middle"
                      className={`text-[10px] font-mono ${
                        hoveredPointIdx === idx ? 'fill-[#38BDF8] font-bold' : 'fill-[#64748B]'
                      }`}
                    >
                      {c.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </Card>

          {/* Recent Incidents Table */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between" data-tour="overview-feed">
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                Recent Incidents & Tickets
              </h2>
              <Button variant="ghost" size="sm" onClick={onNavigateIncidents}>
                <span>View All</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--cm-border)] text-[11px] font-mono text-[var(--cm-text-muted)]">
                    <th className="py-2 pr-3">Incident ID</th>
                    <th className="py-2 px-3">Service</th>
                    <th className="py-2 px-3">Issue</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">AI Conf</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cm-border)]">
                  {incidents.slice(0, 5).map((inc) => (
                    <tr
                      key={inc.id}
                      onClick={() => onSelectIncident(inc.id)}
                      className="hover:bg-[var(--cm-bg-elevated)]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#38BDF8] whitespace-nowrap">
                        {inc.id}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[var(--cm-text-secondary)] whitespace-nowrap">
                        {inc.service}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--cm-text-primary)] max-w-[240px] truncate">
                        {inc.title}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-[var(--cm-text-primary)]">
                        {inc.cognitiveSynthesis.confidenceScore}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div className="xl:col-span-4 space-y-5">
          {/* System Health Score Gauge */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#38BDF8]" />
                System Health Score
              </h2>
              {renderCardMenu('health-score', [
                { label: 'View Incidents Impact', onClick: onNavigateIncidents },
                {
                  label: 'Export Health Report',
                  onClick: () =>
                    exportSummaryJson('casemind-health-score.json', {
                      healthScore,
                      healthLabel,
                      criticalCount,
                      activeIncidents: activeIncidents.length,
                    }),
                },
              ])}
            </div>

            <div className="flex flex-col items-center justify-center pt-2">
              <svg viewBox="0 0 200 120" className="w-52 h-32">
                <defs>
                  <linearGradient id="cm-gauge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#F59E0B" />
                    <stop offset="50%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#22C55E" />
                  </linearGradient>
                </defs>
                <path
                  d="M 26 100 A 74 74 0 0 1 174 100"
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M 26 100 A 74 74 0 0 1 174 100"
                  fill="none"
                  stroke="url(#cm-gauge-grad)"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCirc}
                  strokeDashoffset={gaugeDashOffset}
                />
                <text x="100" y="76" textAnchor="middle" className="fill-[var(--cm-text-muted)] text-[10px] font-mono">
                  Score
                </text>
                <text x="100" y="98" textAnchor="middle" className="fill-[var(--cm-text-primary)] text-[24px] font-bold font-mono">
                  {healthScore}
                </text>
                <text x="100" y="114" textAnchor="middle" className="fill-[#F59E0B] text-[10px] font-mono">
                  ({healthLabel})
                </text>
                <text x="20" y="116" textAnchor="middle" className="fill-[var(--cm-text-muted)] text-[10px] font-mono">
                  0
                </text>
                <text x="180" y="116" textAnchor="middle" className="fill-[var(--cm-text-muted)] text-[10px] font-mono">
                  1000
                </text>
              </svg>
            </div>
          </Card>

          {/* Donut / Pie Chart: Incidents by Severity */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                Incidents by Severity
              </h2>
              {renderCardMenu('severity-donut', [
                { label: 'Filter Incidents Queue', onClick: onNavigateIncidents },
                {
                  label: 'Export Breakdown',
                  onClick: () => exportSummaryJson('casemind-severity.json', severitySlices),
                },
              ])}
            </div>

            <div className="flex items-center justify-between gap-4">
              <svg viewBox="0 0 120 120" className="w-32 h-32 shrink-0">
                <circle cx="60" cy="60" r="42" fill="none" stroke="#1E293B" strokeWidth="18" />
                {severitySlices.map((slice) => {
                  const circ = 2 * Math.PI * 42;
                  const dash = (slice.pct / 100) * circ;
                  const offset = -((slice.start / 100) * circ);
                  if (slice.pct === 0) return null;
                  return (
                    <circle
                      key={slice.label}
                      cx="60"
                      cy="60"
                      r="42"
                      fill="none"
                      stroke={slice.color}
                      strokeWidth="18"
                      strokeDasharray={`${dash} ${circ}`}
                      strokeDashoffset={offset}
                      transform="rotate(-90 60 60)"
                    />
                  );
                })}
                <text x="60" y="64" textAnchor="middle" className="fill-[var(--cm-text-primary)] text-[14px] font-bold font-mono">
                  {totalIncidents}
                </text>
              </svg>

              <div className="flex-1 space-y-2 text-xs">
                {severitySlices.map((s) => (
                  <div key={s.label} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[var(--cm-text-secondary)]">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                    <span className="font-mono font-semibold text-[var(--cm-text-primary)]">
                      {s.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Responder vs. AI Performance */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                Responder vs. AI Performance
              </h2>
              {renderCardMenu('performance', [
                { label: 'Open AI Copilot', onClick: onOpenCopilot },
                {
                  label: 'Export Performance JSON',
                  onClick: () => exportSummaryJson('casemind-performance.json', performanceRows),
                },
              ])}
            </div>

            <div className="space-y-3">
              {performanceRows.map((row) => (
                <div key={row.label} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--cm-text-secondary)] truncate">{row.label}</span>
                    <span className="font-mono font-semibold text-[var(--cm-text-primary)]">
                      {row.score}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--cm-bg-secondary)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.tone}`}
                      style={{ width: `${row.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
