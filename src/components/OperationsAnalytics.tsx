import React, { useMemo, useState } from 'react';
import { Incident } from '../types';
import {
  Activity,
  Cpu,
  HardDrive,
  Database,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Server,
  Unplug,
} from 'lucide-react';
import { Badge, Card, Select } from './ui';

interface OperationsAnalyticsProps {
  incidents?: Incident[];
  telemetryConnected?: boolean;
}

export const OperationsAnalytics: React.FC<OperationsAnalyticsProps> = ({
  incidents = [],
  telemetryConnected = false,
}) => {
  const [timeRange, setTimeRange] = useState<'15m' | '1h' | '6h' | '24h' | '7d'>('1h');
  const [selectedService, setSelectedService] = useState<string>('ALL');

  // Derive service fleet health from actual incidents when available
  const serviceFleet = useMemo(() => {
    const base = [
      { name: 'auth-gateway-v2', tier: 'Tier-1', cpu: 78, mem: 82, rps: '14,200/s', errRate: '4.2%', p99: '1,840ms', dbHealth: 'DEGRADED' },
      { name: 'billing-checkout', tier: 'Tier-1', cpu: 41, mem: 54, rps: '6,850/s', errRate: '0.02%', p99: '84ms', dbHealth: 'HEALTHY' },
      { name: 'payment-consumer', tier: 'Tier-1', cpu: 64, mem: 71, rps: '9,120/s', errRate: '1.15%', p99: '620ms', dbHealth: 'HEALTHY' },
      { name: 'pg-replica-eu-03', tier: 'Tier-2', cpu: 86, mem: 89, rps: '4,300/s', errRate: '0.80%', p99: '480ms', dbHealth: 'DEGRADED' },
      { name: 'user-profile-svc', tier: 'Tier-2', cpu: 28, mem: 44, rps: '11,400/s', errRate: '0.01%', p99: '42ms', dbHealth: 'HEALTHY' },
      { name: 'cdn-ingress-api', tier: 'Tier-1', cpu: 33, mem: 39, rps: '42,100/s', errRate: '0.00%', p99: '18ms', dbHealth: 'HEALTHY' },
    ];

    return base.map((svc) => {
      const activeInc = incidents.find(
        (i) => i.service === svc.name && i.status !== 'RESOLVED'
      );
      const status = activeInc
        ? activeInc.severity.startsWith('P0')
          ? 'CRITICAL'
          : 'DEGRADED'
        : 'HEALTHY';
      const availability =
        status === 'CRITICAL' ? '99.42%' : status === 'DEGRADED' ? '99.85%' : '99.99%';
      return { ...svc, status, availability, activeIncidentId: activeInc?.id };
    });
  }, [incidents]);

  const filteredFleet =
    selectedService === 'ALL'
      ? serviceFleet
      : serviceFleet.filter((s) => s.name === selectedService);

  // Deterministic time-series points scaled by timeRange
  const multiplier = timeRange === '15m' ? 1 : timeRange === '1h' ? 1.05 : timeRange === '6h' ? 1.15 : 0.95;
  const chartPoints = [
    { label: '-6t', cpu: Math.round(52 * multiplier), mem: 61, latency: 140, err: 0.4 },
    { label: '-5t', cpu: Math.round(56 * multiplier), mem: 63, latency: 185, err: 0.7 },
    { label: '-4t', cpu: Math.round(68 * multiplier), mem: 69, latency: 410, err: 1.9 },
    { label: '-3t', cpu: Math.round(79 * multiplier), mem: 76, latency: 920, err: 3.4 },
    { label: '-2t', cpu: Math.round(74 * multiplier), mem: 74, latency: 640, err: 2.1 },
    { label: '-1t', cpu: Math.round(61 * multiplier), mem: 68, latency: 290, err: 0.9 },
    { label: 'Now', cpu: Math.round(55 * multiplier), mem: 64, latency: 210, err: 0.5 },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#38BDF8]" />
              Enterprise Telemetry & Observability
            </h1>
            {telemetryConnected ? (
              <Badge variant="success">Live Collector Connected</Badge>
            ) : (
              <Badge variant="warning">
                <Unplug className="w-3 h-3" />
                External Collectors Disconnected (Baseline Sample)
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--cm-text-secondary)] mt-1">
            Cluster resource utilization, request throughput, error budgets, latency percentiles, and database health.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            aria-label="Filter service"
          >
            <option value="ALL">All Services</option>
            {serviceFleet.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
          </Select>

          <div className="flex items-center p-1 rounded-lg bg-[var(--cm-bg-card)] border border-[var(--cm-border)]">
            {(['15m', '1h', '6h', '24h', '7d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`px-2.5 py-1 rounded text-xs font-mono font-semibold cursor-pointer ${
                  timeRange === r
                    ? 'bg-[#6366F1] text-white'
                    : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Integration Notice */}
      {!telemetryConnected && (
        <div className="p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-[#FBBF24]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Notice:</strong> Prometheus, OpenTelemetry OTLP, and Datadog webhooks are not configured in this environment. Charts below reflect baseline sample telemetry correlated with active incidents.
            </span>
          </div>
        </div>
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>CPU Utilization</span>
            <Cpu className="w-4 h-4 text-[#6366F1]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            55.2%
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">Peak 79% ({timeRange})</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Memory Utilization</span>
            <HardDrive className="w-4 h-4 text-[#38BDF8]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            64.8%
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">184 GB / 284 GB</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Request Rate</span>
            <Activity className="w-4 h-4 text-[#22C55E]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            87.9k/s
          </div>
          <div className="text-[11px] text-[#4ADE80] mt-1">+4.1% vs baseline</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Error Rate</span>
            <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#F87171]">0.52%</div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">SLO Budget: 1.00%</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>P99 Latency</span>
            <Clock className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            210ms
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">Database: 2/6 Degraded</div>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                CPU & Memory Utilization ({timeRange})
              </h2>
              <p className="text-[11px] text-[var(--cm-text-muted)]">Cluster-wide compute pressure</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--cm-text-secondary)]">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#6366F1]" /> CPU %
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]" /> Mem %
              </span>
            </div>
          </div>
          <div className="h-44 flex items-end justify-between gap-2 pt-4 border-b border-[var(--cm-border)]">
            {chartPoints.map((pt) => (
              <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5">
                <div className="flex items-end gap-1 h-32">
                  <div
                    className="w-3.5 rounded-t bg-[#6366F1]"
                    style={{ height: `${pt.cpu}%` }}
                    title={`CPU: ${pt.cpu}%`}
                  />
                  <div
                    className="w-3.5 rounded-t bg-[#38BDF8]"
                    style={{ height: `${pt.mem}%` }}
                    title={`Memory: ${pt.mem}%`}
                  />
                </div>
                <span className="text-[10px] font-mono text-[var(--cm-text-muted)] pb-1">
                  {pt.label}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                P99 Latency & Error Rate ({timeRange})
              </h2>
              <p className="text-[11px] text-[var(--cm-text-muted)]">Tail latency spike correlation</p>
            </div>
            <Badge variant="info">ms / %</Badge>
          </div>
          <div className="h-44 flex items-end justify-between gap-2 pt-4 border-b border-[var(--cm-border)]">
            {chartPoints.map((pt) => {
              const latHeight = Math.min(100, Math.round((pt.latency / 1000) * 100));
              const errHeight = Math.min(100, Math.round(pt.err * 22));
              return (
                <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5">
                  <div className="flex items-end gap-1 h-32">
                    <div
                      className="w-3.5 rounded-t bg-[#F59E0B]"
                      style={{ height: `${latHeight}%` }}
                      title={`P99: ${pt.latency}ms`}
                    />
                    <div
                      className="w-3.5 rounded-t bg-[#EF4444]"
                      style={{ height: `${Math.max(4, errHeight)}%` }}
                      title={`Error: ${pt.err}%`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[var(--cm-text-muted)] pb-1">
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Service Health & Database Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--cm-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#6366F1]" />
            Service & Database Health Matrix
          </h2>
          <span className="text-xs font-mono text-[var(--cm-text-muted)]">
            {filteredFleet.length} services
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] text-[11px] font-mono uppercase text-[var(--cm-text-muted)]">
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4">CPU / Mem</th>
                <th className="py-3 px-4">Req Rate</th>
                <th className="py-3 px-4">Error Rate</th>
                <th className="py-3 px-4">P99 Latency</th>
                <th className="py-3 px-4">Database Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cm-border)] font-mono">
              {filteredFleet.map((svc) => (
                <tr key={svc.name} className="hover:bg-[var(--cm-bg-elevated)]/60">
                  <td className="py-3 px-4 font-semibold text-[var(--cm-text-primary)]">
                    {svc.name}
                    <span className="ml-2 text-[10px] text-[var(--cm-text-muted)]">{svc.tier}</span>
                  </td>
                  <td className="py-3 px-4">
                    <Badge
                      variant={
                        svc.status === 'CRITICAL'
                          ? 'danger'
                          : svc.status === 'DEGRADED'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {svc.status === 'HEALTHY' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      {svc.status}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-[var(--cm-text-primary)]">{svc.availability}</td>
                  <td className="py-3 px-4 text-[var(--cm-text-secondary)]">
                    {svc.cpu}% / {svc.mem}%
                  </td>
                  <td className="py-3 px-4 text-[var(--cm-text-secondary)]">{svc.rps}</td>
                  <td className="py-3 px-4 text-[#F87171]">{svc.errRate}</td>
                  <td className="py-3 px-4 text-[#38BDF8]">{svc.p99}</td>
                  <td className="py-3 px-4">
                    <Badge variant={svc.dbHealth === 'HEALTHY' ? 'success' : 'warning'}>
                      <Database className="w-3 h-3" />
                      {svc.dbHealth}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
