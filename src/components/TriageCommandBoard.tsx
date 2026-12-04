import React, { useMemo, useState } from 'react';
import { Incident, IncidentStatus, UserProfile } from '../types';
import {
  Search,
  Plus,
  Zap,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  Eye,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  SeverityBadge,
  StatusBadge,
} from './ui';

interface TriageCommandBoardProps {
  incidents: Incident[];
  onSelectIncident: (id: string) => void;
  onOpenSimulate: () => void;
  onOpenCreateTicket: () => void;
  onQuickRunbook: (incident: Incident) => void;
  onBulkUpdateStatus?: (ids: string[], status: IncidentStatus) => void;
  onAssignIncident?: (id: string, assigneeName: string) => void;
  availableAssignees?: UserProfile[];
  currentUser: UserProfile;
}

export const TriageCommandBoard: React.FC<TriageCommandBoardProps> = ({
  incidents,
  onSelectIncident,
  onOpenSimulate,
  onOpenCreateTicket,
  onQuickRunbook,
  onBulkUpdateStatus,
  onAssignIncident,
  availableAssignees = [],
  currentUser,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedService, setSelectedService] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'SLA' | 'SEVERITY' | 'CONFIDENCE' | 'CREATED'>('SLA');
  const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('ASC');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailIncidentId, setDetailIncidentId] = useState<string | null>(null);

  const canMutate = currentUser.role !== 'VIEWER';

  const servicesList = useMemo(
    () => Array.from(new Set(incidents.map((i) => i.service))),
    [incidents]
  );

  const filteredIncidents = useMemo(() => {
    const order: Record<string, number> = { P0: 0, P1: 1, P2: 2, P3: 3 };
    return incidents
      .filter((inc) => {
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          inc.title.toLowerCase().includes(q) ||
          inc.id.toLowerCase().includes(q) ||
          inc.service.toLowerCase().includes(q) ||
          inc.cluster.toLowerCase().includes(q) ||
          inc.assignee.name.toLowerCase().includes(q);
        const matchesSeverity =
          selectedSeverity === 'ALL' || inc.severity.startsWith(selectedSeverity);
        const matchesStatus = selectedStatus === 'ALL' || inc.status === selectedStatus;
        const matchesService = selectedService === 'ALL' || inc.service === selectedService;
        return matchesSearch && matchesSeverity && matchesStatus && matchesService;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'SLA') {
          cmp = (a.slaRemainingMinutes || 999) - (b.slaRemainingMinutes || 999);
        } else if (sortBy === 'SEVERITY') {
          cmp =
            (order[a.severity.slice(0, 2)] ?? 9) - (order[b.severity.slice(0, 2)] ?? 9);
        } else if (sortBy === 'CONFIDENCE') {
          cmp = b.cognitiveSynthesis.confidenceScore - a.cognitiveSynthesis.confidenceScore;
        } else if (sortBy === 'CREATED') {
          cmp = new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime();
        }
        return sortDir === 'ASC' ? cmp : -cmp;
      });
  }, [incidents, searchQuery, selectedSeverity, selectedStatus, selectedService, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredIncidents.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedIncidents = filteredIncidents.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const detailIncident = detailIncidentId
    ? incidents.find((i) => i.id === detailIncidentId) || null
    : null;

  const toggleSelectAll = () => {
    const pageIds = paginatedIncidents.map((i) => i.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const formatOpenedAt = (val: string) => {
    if (!val) return 'Just now';
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime()) && val.includes('-')) {
      return parsed.toLocaleDateString();
    }
    return val;
  };

  const handleBulkAction = (status: IncidentStatus) => {
    if (!canMutate || selectedIds.length === 0) return;
    onBulkUpdateStatus?.(selectedIds, status);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)]">
            Incidents Queue
          </h1>
          <p className="text-xs text-[var(--cm-text-secondary)] mt-0.5">
            {filteredIncidents.length} matching incidents · {incidents.filter((i) => i.status !== 'RESOLVED').length} active
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canMutate && (
            <Button variant="secondary" size="sm" onClick={onOpenSimulate} data-tour="incidents-simulate">
              <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Simulate Failure</span>
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenCreateTicket}
            disabled={!canMutate}
            data-tour="incidents-create"
            title={!canMutate ? 'VIEWER role is read-only' : 'Create a new incident'}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Incident</span>
          </Button>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <Search className="w-3.5 h-3.5 text-[var(--cm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, title, service, cluster, assignee..."
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              value={selectedSeverity}
              onChange={(e) => {
                setSelectedSeverity(e.target.value);
                setPage(1);
              }}
              className="w-full"
              aria-label="Filter by severity"
            >
              <option value="ALL">All Severities</option>
              <option value="P0">P0 - Critical</option>
              <option value="P1">P1 - High</option>
              <option value="P2">P2 - Medium</option>
              <option value="P3">P3 - Low</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full"
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="TRIAGING">Triaging</option>
              <option value="INVESTIGATING">Investigating</option>
              <option value="MITIGATING">Mitigating</option>
              <option value="MONITORING">Monitoring</option>
              <option value="RESOLVED">Resolved</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={selectedService}
              onChange={(e) => {
                setSelectedService(e.target.value);
                setPage(1);
              }}
              className="w-full"
              aria-label="Filter by service"
            >
              <option value="ALL">All Services</option>
              {servicesList.map((svc) => (
                <option key={svc} value={svc}>
                  {svc}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2 flex items-center gap-1.5">
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full"
              aria-label="Sort incidents"
            >
              <option value="SLA">Sort: SLA</option>
              <option value="SEVERITY">Sort: Severity</option>
              <option value="CONFIDENCE">Sort: AI Conf</option>
              <option value="CREATED">Sort: Created</option>
            </Select>
            <button
              onClick={() => setSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'))}
              className="p-2 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)] cursor-pointer"
              title={`Direction: ${sortDir}`}
              aria-label="Toggle sort direction"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {canMutate && selectedIds.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[var(--cm-border)] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-[#818CF8]">
              {selectedIds.length} incident{selectedIds.length > 1 ? 's' : ''} selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleBulkAction('INVESTIGATING')}
              >
                Mark Investigating
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleBulkAction('MITIGATING')}
              >
                Mark Mitigating
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleBulkAction('RESOLVED')}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Resolve Selected
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Main Content Split: Table + Optional Quick Detail Panel */}
      <div className={`grid grid-cols-1 ${detailIncident ? 'xl:grid-cols-3' : ''} gap-4`}>
        <Card className={`${detailIncident ? 'xl:col-span-2' : ''} overflow-hidden`}>
          {paginatedIncidents.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<ShieldAlert className="w-5 h-5" />}
                title="No incidents match your filters"
                description="Try clearing search terms or switching severity and status filters."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedSeverity('ALL');
                      setSelectedStatus('ALL');
                      setSelectedService('ALL');
                    }}
                  >
                    Reset Filters
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto" data-tour="incidents-table">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] text-[11px] font-mono uppercase tracking-wider text-[var(--cm-text-muted)]">
                    {canMutate && (
                      <th className="py-3 px-4 w-10">
                        <input
                          type="checkbox"
                          checked={
                            paginatedIncidents.length > 0 &&
                            paginatedIncidents.every((i) => selectedIds.includes(i.id))
                          }
                          onChange={toggleSelectAll}
                          aria-label="Select all incidents on page"
                          className="rounded border-[var(--cm-border-strong)] accent-[#6366F1]"
                        />
                      </th>
                    )}
                    <th className="py-3 px-4">Incident</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Service</th>
                    <th className="py-3 px-4">Assignee</th>
                    <th className="py-3 px-4">SLA / Updated</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cm-border)] text-xs">
                  {paginatedIncidents.map((inc) => (
                    <tr
                      key={inc.id}
                      className={`hover:bg-[var(--cm-bg-elevated)]/60 transition-colors ${
                        detailIncident?.id === inc.id ? 'bg-[#6366F1]/10' : ''
                      }`}
                    >
                      {canMutate && (
                        <td className="py-3.5 px-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(inc.id)}
                            onChange={() => toggleSelectOne(inc.id)}
                            aria-label={`Select ${inc.id}`}
                            className="rounded border-[var(--cm-border-strong)] accent-[#6366F1]"
                          />
                        </td>
                      )}
                      <td className="py-3.5 px-4 max-w-[260px] w-[260px]">
                        <button
                          onClick={() => onSelectIncident(inc.id)}
                          className="w-full min-w-0 block text-left group cursor-pointer"
                          title={inc.title}
                        >
                          <div className="font-mono text-[11px] font-bold text-[#38BDF8] group-hover:underline">
                            {inc.id}
                          </div>
                          <div className="font-semibold text-[var(--cm-text-primary)] truncate mt-0.5">
                            {inc.title}
                          </div>
                          <div className="text-[11px] text-[var(--cm-text-muted)] font-mono truncate mt-0.5">
                            Created {formatOpenedAt(inc.openedAt)}
                          </div>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono text-[var(--cm-text-primary)]">{inc.service}</span>
                        <div className="text-[10px] text-[var(--cm-text-muted)] font-mono">
                          {inc.cluster}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {canMutate && availableAssignees.length > 0 && onAssignIncident ? (
                          <select
                            value={inc.assignee.name}
                            onChange={(e) => onAssignIncident(inc.id, e.target.value)}
                            aria-label={`Assign ${inc.id}`}
                            className="bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] rounded-md px-2 py-1 text-[11px] text-[var(--cm-text-primary)] cursor-pointer"
                          >
                            {availableAssignees.map((u) => (
                              <option key={u.id} value={u.name}>
                                {u.name}
                              </option>
                            ))}
                            {!availableAssignees.some((u) => u.name === inc.assignee.name) && (
                              <option value={inc.assignee.name}>{inc.assignee.name}</option>
                            )}
                          </select>
                        ) : (
                          <span className="text-[var(--cm-text-secondary)]">{inc.assignee.name}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                        <div
                          className={`flex items-center gap-1 ${
                            inc.slaRemainingMinutes <= 20 && inc.status !== 'RESOLVED'
                              ? 'text-[#F87171] font-bold'
                              : 'text-[var(--cm-text-secondary)]'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{inc.status === 'RESOLVED' ? 'Met' : `${inc.slaRemainingMinutes}m`}</span>
                        </div>
                        <div className="text-[10px] text-[var(--cm-text-muted)]">
                          {inc.updatedAt
                            ? `Upd ${new Date(inc.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                            : `${inc.cognitiveSynthesis.confidenceScore}% AI`}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setDetailIncidentId(detailIncidentId === inc.id ? null : inc.id)
                            }
                            title="Quick Preview"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onSelectIncident(inc.id)}
                          >
                            <span>Investigate</span>
                            <ExternalLink className="w-3 h-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {filteredIncidents.length > pageSize && (
            <div className="px-4 py-3 border-t border-[var(--cm-border)] flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
              <span>
                Page {safePage} of {totalPages} ({filteredIncidents.length} total)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Quick Incident Detail Panel */}
        {detailIncident && (
          <Card elevated className="p-5 space-y-4 h-fit sticky top-20">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#818CF8]">
                    {detailIncident.id}
                  </span>
                  <SeverityBadge severity={detailIncident.severity} />
                </div>
                <h3 className="text-sm font-bold text-[var(--cm-text-primary)] mt-1">
                  {detailIncident.title}
                </h3>
              </div>
              <button
                onClick={() => setDetailIncidentId(null)}
                className="text-xs text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--cm-text-muted)]">Service</span>
                <span className="font-mono text-[var(--cm-text-primary)]">{detailIncident.service}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--cm-text-muted)]">Blast Radius</span>
                <span className="font-mono text-[#F87171]">
                  {detailIncident.blastRadius.affectedUsers.toLocaleString()} users
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--cm-text-muted)]">AI Confidence</span>
                <Badge variant="primary">{detailIncident.cognitiveSynthesis.confidenceScore}%</Badge>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-mono uppercase text-[var(--cm-text-muted)]">
                Probable Root Cause
              </span>
              <p className="text-xs text-[var(--cm-text-secondary)] leading-relaxed">
                {detailIncident.cognitiveSynthesis.probableRootCause}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[var(--cm-border)]">
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={() => onSelectIncident(detailIncident.id)}
              >
                Open Workspace
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onQuickRunbook(detailIncident)}
              >
                Runbook
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};
