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

  const serviceFleet = useMemo(() => {
    const base = [
      { name: 'auth-gateway-v2', tier: 'Tier-1', cpu: 78, mem: 82, rpsNum: 14.2, errNum: 4.2, p99Num: 1840, dbHealth: 'DEGRADED', profile: [62, 68, 74, 88, 84, 79, 78] },
      { name: 'billing-checkout', tier: 'Tier-1', cpu: 41, mem: 54, rpsNum: 6.85, errNum: 0.02, p99Num: 84, dbHealth: 'HEALTHY', profile: [38, 40, 42, 46, 44, 40, 41] },
      { name: 'payment-consumer', tier: 'Tier-1', cpu: 64, mem: 71, rpsNum: 9.12, errNum: 1.15, p99Num: 620, dbHealth: 'HEALTHY', profile: [51, 55, 62, 74, 69, 65, 64] },
      { name: 'pg-replica-eu-03', tier: 'Tier-2', cpu: 86, mem: 89, rpsNum: 4.3, errNum: 0.8, p99Num: 480, dbHealth: 'DEGRADED', profile: [72, 76, 81, 92, 88, 87, 86] },
      { name: 'user-profile-svc', tier: 'Tier-2', cpu: 28, mem: 44, rpsNum: 11.4, errNum: 0.01, p99Num: 42, dbHealth: 'HEALTHY', profile: [24, 26, 30, 34, 29, 27, 28] },
      { name: 'cdn-ingress-api', tier: 'Tier-1', cpu: 33, mem: 39, rpsNum: 42.1, errNum: 0.0, p99Num: 18, dbHealth: 'HEALTHY', profile: [30, 31, 35, 38, 34, 32, 33] },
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
      return {
        ...svc,
        rps: `${svc.rpsNum.toFixed(1)}k/s`,
        errRate: `${svc.errNum.toFixed(2)}%`,
        p99: `${svc.p99Num.toLocaleString()}ms`,
        status,
        availability,
        activeIncidentId: activeInc?.id,
      };
    });
  }, [incidents]);

  const filteredFleet =
    selectedService === 'ALL'
      ? serviceFleet
      : serviceFleet.filter((s) => s.name === selectedService);

  // Dynamically compute KPI metrics and chart series from selectedService + timeRange
  const rangeFactor =
    timeRange === '15m' ? 0.96 : timeRange === '1h' ? 1.0 : timeRange === '6h' ? 1.06 : timeRange === '24h' ? 1.12 : 1.04;

  const summary = useMemo(() => {
    const count = Math.max(1, filteredFleet.length);
    const avgCpu = filteredFleet.reduce((acc, s) => acc + s.cpu, 0) / count;
    const avgMem = filteredFleet.reduce((acc, s) => acc + s.mem, 0) / count;
    const totalRps = filteredFleet.reduce((acc, s) => acc + s.rpsNum, 0);
    const avgErr = filteredFleet.reduce((acc, s) => acc + s.errNum, 0) / count;
    const maxP99 = Math.max(...filteredFleet.map((s) => s.p99Num));
    const degradedCount = filteredFleet.filter((s) => s.dbHealth !== 'HEALTHY').length;
    return {
      cpu: (avgCpu * rangeFactor).toFixed(1),
      mem: Math.min(99, avgMem * rangeFactor).toFixed(1),
      rps: totalRps.toFixed(1),
      err: (avgErr * rangeFactor).toFixed(2),
      p99: Math.round(maxP99 * rangeFactor),
      degradedCount,
      totalCount: count,
    };
  }, [filteredFleet, rangeFactor]);

  const labels =
    timeRange === '7d'
      ? ['D-6', 'D-5', 'D-4', 'D-3', 'D-2', 'D-1', 'Today']
      : timeRange === '24h'
      ? ['-24h', '-20h', '-16h', '-12h', '-8h', '-4h', 'Now']
      : ['-6t', '-5t', '-4t', '-3t', '-2t', '-1t', 'Now'];

  const chartPoints = useMemo(() => {
    const count = Math.max(1, filteredFleet.length);
    const maxP99 = Math.max(...filteredFleet.map((s) => s.p99Num), 100);
    const avgErr = filteredFleet.reduce((acc, s) => acc + s.errNum, 0) / count;
    const avgMem = filteredFleet.reduce((acc, s) => acc + s.mem, 0) / count;

    return labels.map((label, idx) => {
      const avgCpuAtIdx =
        filteredFleet.reduce((acc, s) => acc + s.profile[idx], 0) / count;
      const spikeFactor = idx === 3 ? 1.25 : idx === 4 ? 1.1 : 0.85;
      return {
        label,
        cpu: Math.min(100, Math.round(avgCpuAtIdx * rangeFactor)),
        mem: Math.min(100, Math.round(avgMem * (0.9 + idx * 0.015) * rangeFactor)),
        latency: Math.round(maxP99 * spikeFactor * rangeFactor),
        latencyPct: Math.min(100, Math.max(8, Math.round((maxP99 * spikeFactor) / 20))),
        err: +(avgErr * spikeFactor * rangeFactor).toFixed(2),
        errPct: Math.min(100, Math.max(4, Math.round(avgErr * spikeFactor * 20))),
      };
    });
  }, [filteredFleet, labels, rangeFactor]);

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
            Scope: <strong className="font-mono text-[#38BDF8]">{selectedService === 'ALL' ? 'All 6 Tracked Services' : selectedService}</strong> · Window: <strong className="font-mono">{timeRange}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            aria-label="Filter service"
            data-tour="telemetry-service"
          >
            <option value="ALL">All Services (Fleet)</option>
            {serviceFleet.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
          </Select>

          <div className="flex items-center p-1 rounded-lg bg-[var(--cm-bg-card)] border border-[var(--cm-border)]" data-tour="telemetry-range">
            {(['15m', '1h', '6h', '24h', '7d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`px-2.5 py-1 rounded text-xs font-mono font-semibold cursor-pointer ${
                  timeRange === r
                    ? 'bg-[#0EA5E9] text-[#05070B]'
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
              <strong>Notice:</strong> Prometheus, OpenTelemetry OTLP, and Datadog webhooks are not configured in this environment. Metrics below show baseline sample telemetry scoped to <strong>{selectedService === 'ALL' ? 'all services' : selectedService}</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Top Metric Cards (Dynamically scoped to selectedService + timeRange) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>CPU Utilization</span>
            <Cpu className="w-4 h-4 text-[#38BDF8]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            {summary.cpu}%
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">
            Scope: {selectedService === 'ALL' ? 'Fleet Avg' : selectedService}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Memory Utilization</span>
            <HardDrive className="w-4 h-4 text-[#0EA5E9]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            {summary.mem}%
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">Window: {timeRange}</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Request Rate</span>
            <Activity className="w-4 h-4 text-[#22C55E]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            {summary.rps}k/s
          </div>
          <div className="text-[11px] text-[#4ADE80] mt-1">Active ingress load</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Error Rate</span>
            <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#F87171]">
            {summary.err}%
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">SLO Budget: 1.00%</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
            <span>Peak P99 Latency</span>
            <Clock className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[var(--cm-text-primary)]">
            {summary.p99.toLocaleString()}ms
          </div>
          <div className="text-[11px] text-[var(--cm-text-muted)] mt-1">
            DB Degraded: {summary.degradedCount}/{summary.totalCount}
          </div>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--cm-text-primary)]">
                CPU & Memory Utilization ({selectedService === 'ALL' ? 'Fleet' : selectedService} · {timeRange})
              </h2>
              <p className="text-[11px] text-[var(--cm-text-muted)]">Compute pressure across time buckets</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--cm-text-secondary)]">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0EA5E9]" /> CPU %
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
                    className="w-4 rounded-t bg-[#0EA5E9] transition-all duration-300"
                    style={{ height: `${pt.cpu}%` }}
                    title={`CPU: ${pt.cpu}%`}
                  />
                  <div
                    className="w-4 rounded-t bg-[#38BDF8]/75 transition-all duration-300"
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
                P99 Latency & Error Rate ({selectedService === 'ALL' ? 'Fleet' : selectedService} · {timeRange})
              </h2>
              <p className="text-[11px] text-[var(--cm-text-muted)]">Tail latency & error ratio</p>
            </div>
            <Badge variant="info">ms / %</Badge>
          </div>
          <div className="h-44 flex items-end justify-between gap-2 pt-4 border-b border-[var(--cm-border)]">
            {chartPoints.map((pt) => (
              <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5">
                <div className="flex items-end gap-1 h-32">
                  <div
                    className="w-4 rounded-t bg-[#F59E0B] transition-all duration-300"
                    style={{ height: `${pt.latencyPct}%` }}
                    title={`P99: ${pt.latency}ms`}
                  />
                  <div
                    className="w-4 rounded-t bg-[#EF4444] transition-all duration-300"
                    style={{ height: `${pt.errPct}%` }}
                    title={`Error: ${pt.err}%`}
                  />
                </div>
                <span className="text-[10px] font-mono text-[var(--cm-text-muted)] pb-1">
                  {pt.label}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Service Health & Database Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--cm-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#38BDF8]" />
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
