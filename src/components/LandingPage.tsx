import React, { lazy, Suspense, useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Terminal,
  Sparkles,
  BookOpen,
  Network,
  Activity,
  Lock,
  GitBranch,
  RotateCcw,
  ChevronDown,
  LogIn,
} from 'lucide-react';
import { Incident, KnowledgeArticle, UserProfile } from '../types';
import { DEMO_INFRA_NODES, InfraNodeMeta } from './LandingThreeHero';

const LazyLandingThreeHero = lazy(() =>
  import('./LandingThreeHero').then((m) => ({ default: m.LandingThreeHero }))
);

interface LandingPageProps {
  onExploreCaseMind: () => void;
  onOpenAuth: () => void;
  currentUser: UserProfile | null;
  sampleIncident: Incident;
  knowledgeArticles: KnowledgeArticle[];
  reducedMotion?: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onExploreCaseMind,
  onOpenAuth,
  currentUser,
  sampleIncident,
  knowledgeArticles,
  reducedMotion = false,
}) => {
  const [demoIncidentActive, setDemoIncidentActive] = useState(false);
  const [selectedNode, setSelectedNode] = useState<InfraNodeMeta | null>(null);
  const [activeCopilotPrompt, setActiveCopilotPrompt] = useState<0 | 1 | 2>(0);

  const handleToggleDemoIncident = () => {
    const next = !demoIncidentActive;
    setDemoIncidentActive(next);
    if (next) {
      const failedNode = DEMO_INFRA_NODES.find((n) => n.id === 'auth-gateway-v2') || null;
      setSelectedNode(failedNode);
    } else {
      setSelectedNode(null);
    }
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const copilotDemos = [
    {
      prompt: 'What is causing the 504 cascade on auth-gateway-v2?',
      facts: [
        'auth-gateway-v2 error rate spiked to 14.8% at 14:22 UTC (cluster us-east-prod-01).',
        'redis-session-cluster connection pool utilization reached 100% (512/512 active leases).',
      ],
      explanations: [
        'JWT refresh burst triggered connection pool exhaustion, blocking downstream checkout-api calls.',
      ],
      missing: ['Kernel somaxconn backlog metrics from ingress nodes in zone-b.'],
      actions: [
        'Execute Runbook RB-402 Step 2 (Dry-Run) to recycle stale Redis leases with MANAGER approval.',
      ],
    },
    {
      prompt: 'Which past incidents match this failure signature?',
      facts: [
        'Historical incident INC-7102 (96.4% vector similarity) had identical Redis pool starvation.',
      ],
      explanations: [
        'Unbounded retry loops in token-signer amplified tail latency by 12x during cache miss.',
      ],
      missing: ['Recent deployment diff for token-signer v2.14.3.'],
      actions: [
        'Apply circuit-breaker fallback documented in KB-204 and raise REDIS_MAX_POOL.',
      ],
    },
    {
      prompt: 'Summarize blast radius for executive stakeholders.',
      facts: [
        '142,500 active sessions impacted across us-east-prod-01 (18.4% of edge traffic).',
        'Core database pg-primary-eu remains healthy with zero data loss.',
      ],
      explanations: ['Impact is isolated to stateless auth token validation and checkout session lookup.'],
      missing: ['Final customer recovery timestamp pending canary verification.'],
      actions: ['Publish status page update and hold non-critical deployments for 30 minutes.'],
    },
  ];

  const activeDemo = copilotDemos[activeCopilotPrompt];

  return (
    <div className="min-h-screen bg-[#05070B] text-[#F8FAFC] font-sans selection:bg-[#38BDF8] selection:text-[#05070B]">
      {/* Minimal Editorial Navigation */}
      <header className="sticky top-0 z-40 bg-[#05070B]/85 backdrop-blur-md border-b border-[#1E293B]/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#0F172A] border border-[#38BDF8]/40 flex items-center justify-center text-[#38BDF8]">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm tracking-tight text-white">CaseMind</span>
            <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-widest text-[#64748B] border-l border-[#1E293B] pl-3">
              Incident Intelligence
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-[#94A3B8]">
            <button onClick={() => scrollToSection('complexity')} className="hover:text-white transition-colors cursor-pointer">
              Infrastructure
            </button>
            <button onClick={() => scrollToSection('workspace-preview')} className="hover:text-white transition-colors cursor-pointer">
              Workspace
            </button>
            <button onClick={() => scrollToSection('copilot-demo')} className="hover:text-white transition-colors cursor-pointer">
              AI Copilot
            </button>
            <button onClick={() => scrollToSection('security')} className="hover:text-white transition-colors cursor-pointer">
              Security
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {!currentUser ? (
              <button
                onClick={onOpenAuth}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#CBD5E1] hover:text-white border border-[#1E293B] hover:border-[#334155] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            ) : (
              <span className="hidden sm:inline text-xs font-mono text-[#38BDF8]">
                {currentUser.name} ({currentUser.role})
              </span>
            )}
            <button
              onClick={onExploreCaseMind}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#F8FAFC] text-[#05070B] hover:bg-[#E2E8F0] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Explore CaseMind</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: Full-Screen Hero with Signature 3D Infrastructure */}
      <section className="relative min-h-[90vh] flex flex-col justify-between overflow-hidden border-b border-[#1E293B]">
        {/* Interactive 3D Infrastructure Background */}
        <div className="absolute inset-0 z-0">
          <Suspense
            fallback={
              <div className="w-full h-full bg-[#05070B] flex items-center justify-center text-xs font-mono text-[#64748B]">
                Initializing 3D Infrastructure Topology...
              </div>
            }
          >
            <LazyLandingThreeHero
              className="w-full h-full"
              demoIncidentActive={demoIncidentActive}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={setSelectedNode}
              reducedMotion={reducedMotion}
            />
          </Suspense>
          {/* Subtle editorial vignette for legibility without hiding the 3D centerpiece */}
          <div className="absolute inset-0 bg-linear-to-r from-[#05070B]/95 via-[#05070B]/35 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-[#05070B] to-transparent pointer-events-none" />
        </div>

        {/* Hero Content Overlay */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-6 pt-16 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center flex-1 pointer-events-none">
          <div className="lg:col-span-6 space-y-7 pointer-events-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B111C]/90 border border-[#1E293B] text-[11px] font-mono text-[#38BDF8]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
              <span>ENTERPRISE INCIDENT INTELLIGENCE</span>
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-bold tracking-tight leading-[1.04] text-white">
              When systems fail, find clarity faster.
            </h1>

            <p className="text-base sm:text-lg text-[#94A3B8] max-w-xl leading-relaxed font-normal">
              Investigate incidents, understand infrastructure, and turn operational chaos into confident decisions with CaseMind.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={onExploreCaseMind}
                className="px-6 py-3 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#05070B] text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>Explore CaseMind</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => scrollToSection('complexity')}
                className="px-5 py-3 rounded-lg bg-[#0B111C]/90 hover:bg-[#111A29] text-white border border-[#1E293B] text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>See how it works</span>
                <ChevronDown className="w-4 h-4 text-[#64748B]" />
              </button>

              <button
                onClick={handleToggleDemoIncident}
                className={`px-4 py-3 rounded-lg text-xs font-mono font-semibold border transition-colors flex items-center gap-2 cursor-pointer ${
                  demoIncidentActive
                    ? 'bg-[#EF4444]/15 border-[#EF4444]/50 text-[#F87171]'
                    : 'bg-[#0B111C]/90 border-[#334155] text-[#CBD5E1] hover:border-[#38BDF8]'
                }`}
              >
                {demoIncidentActive ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Demo Incident</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>Trigger Demo Incident</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Interactive Demo Incident / Selected Node Inspector Panel */}
          <div className="lg:col-span-6 flex lg:justify-end pointer-events-auto">
            {(demoIncidentActive || selectedNode) && (
              <div className="w-full max-w-md rounded-2xl bg-[#090D16]/95 border border-[#1E293B] p-5 shadow-2xl backdrop-blur-md space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        demoIncidentActive ? 'bg-[#EF4444] animate-pulse' : 'bg-[#38BDF8]'
                      }`}
                    />
                    <span className="font-mono text-xs font-bold text-white">
                      {selectedNode ? selectedNode.label : 'auth-gateway-v2'}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#1E293B] text-[10px] font-mono text-[#94A3B8]">
                    ILLUSTRATIVE DEMO
                  </span>
                </div>

                {demoIncidentActive ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#F87171] font-mono">
                      P0 CASCADE: Connection pool saturation on auth-gateway-v2 propagating to redis-session-cluster & checkout-api.
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <div className="p-2.5 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                        <div className="text-[10px] text-[#64748B]">IMPACTED NODES</div>
                        <div className="text-white font-bold mt-0.5">4 / 9 services</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                        <div className="text-[10px] text-[#64748B]">MEMORY MATCH</div>
                        <div className="text-[#38BDF8] font-bold mt-0.5">INC-7102 (96.4%)</div>
                      </div>
                    </div>
                    <button
                      onClick={onExploreCaseMind}
                      className="w-full py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-[#05070B] font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Open Full Investigation Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  selectedNode && (
                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex justify-between text-[#94A3B8]">
                        <span>Kind</span>
                        <span className="text-white">{selectedNode.kind}</span>
                      </div>
                      <div className="flex justify-between text-[#94A3B8]">
                        <span>Cluster</span>
                        <span className="text-white">{selectedNode.cluster}</span>
                      </div>
                      <div className="flex justify-between text-[#94A3B8]">
                        <span>P95 Latency</span>
                        <span className="text-[#38BDF8]">{selectedNode.latencyMs}ms</span>
                      </div>
                      <div className="flex justify-between text-[#94A3B8]">
                        <span>Dependencies</span>
                        <span className="text-white">
                          {selectedNode.dependencies.length > 0
                            ? selectedNode.dependencies.join(', ')
                            : 'Leaf node'}
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: Infrastructure Complexity (Asymmetric Editorial Band) */}
      <section id="complexity" className="py-24 px-6 border-b border-[#1E293B] bg-[#05070B]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
              01 / INFRASTRUCTURE COMPLEXITY
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-white">
              Modern outages rarely happen in a single service.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-8">
            <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed">
              Distributed microservices, shared cache meshes, and multi-region databases create hidden coupling. When an upstream gateway stalls, alerts fire across dozens of downstream teams simultaneously—obscuring the true origin.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#1E293B] border border-[#1E293B] rounded-xl overflow-hidden">
              <div className="bg-[#090D16] p-6 space-y-1">
                <div className="text-2xl font-bold font-mono text-white">9-Layer</div>
                <div className="text-xs text-[#64748B]">Dependency topology mapping across gateways & DBs</div>
              </div>
              <div className="bg-[#090D16] p-6 space-y-1">
                <div className="text-2xl font-bold font-mono text-[#38BDF8]">100%</div>
                <div className="text-xs text-[#64748B]">Evidence-grounded synthesis with source provenance</div>
              </div>
              <div className="bg-[#090D16] p-6 space-y-1">
                <div className="text-2xl font-bold font-mono text-white">Zero</div>
                <div className="text-xs text-[#64748B]">Unvalidated autonomous production mutations</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Incident Propagation Visualization */}
      <section className="py-24 px-6 border-b border-[#1E293B] bg-[#080B12]">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#6366F1]">
                02 / CAUSALITY & PROPAGATION
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Trace the blast radius before it compounds.
              </h2>
            </div>
            <span className="text-xs font-mono text-[#64748B]">
              ILLUSTRATIVE PROPAGATION SEQUENCE
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              {
                step: 'T+00s',
                node: 'redis-session-cluster',
                state: 'SATURATED',
                detail: 'Connection pool hits 512/512 active leases during token refresh spike.',
                tone: 'border-[#F59E0B]/40 text-[#FBBF24]',
              },
              {
                step: 'T+18s',
                node: 'auth-gateway-v2',
                state: 'FAILED',
                detail: 'Worker threads block waiting on Redis sockets; 504 timeouts reach 14.8%.',
                tone: 'border-[#EF4444]/50 text-[#F87171]',
              },
              {
                step: 'T+42s',
                node: 'checkout-api',
                state: 'DEGRADED',
                detail: 'Downstream session verification fails; retry storm amplifies latency.',
                tone: 'border-[#F59E0B]/40 text-[#FBBF24]',
              },
              {
                step: 'T+65s',
                node: 'CaseMind Synthesis',
                state: 'ISOLATED',
                detail: 'Correlates logs, traces & INC-7102 memory match; recommends RB-402.',
                tone: 'border-[#38BDF8]/40 text-[#38BDF8]',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-6 rounded-xl bg-[#0B111C] border border-[#1E293B] space-y-3"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#64748B]">{item.step}</span>
                  <span className={`px-2 py-0.5 rounded border ${item.tone}`}>{item.state}</span>
                </div>
                <div className="font-mono text-sm font-bold text-white">{item.node}</div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: Incident Investigation Workspace Preview */}
      <section id="workspace-preview" className="py-24 px-6 border-b border-[#1E293B] bg-[#05070B]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
              03 / INVESTIGATION WORKSPACE
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              One command center for logs, traces, hypotheses, and runbooks.
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Stop switching between six observability tabs. CaseMind unifies incident timelines, evaluated root-cause hypotheses, grounded citations, and RBAC-gated runbook execution in a single workspace.
            </p>
            <button
              onClick={onExploreCaseMind}
              className="px-5 py-2.5 rounded-lg bg-[#0D1421] hover:bg-[#162235] border border-[#1E293B] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Launch Investigation Workspace</span>
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#090D16] border border-[#1E293B] overflow-hidden shadow-2xl">
            <div className="px-5 py-3 border-b border-[#1E293B] bg-[#0B111C] flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="text-[#818CF8] font-bold">{sampleIncident.id}</span>
                <span className="px-2 py-0.5 rounded bg-[#EF4444]/15 text-[#F87171] border border-[#EF4444]/30">
                  {sampleIncident.severity}
                </span>
              </div>
              <span className="text-[#64748B]">{sampleIncident.service}</span>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-base font-bold text-white">{sampleIncident.title}</div>
              <div className="p-4 rounded-xl bg-[#0D1421] border border-[#1E293B] space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-[#38BDF8]">
                  Probable Root Cause ({sampleIncident.cognitiveSynthesis.confidenceScore}% confidence)
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {sampleIncident.cognitiveSynthesis.probableRootCause}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                  <div className="text-[10px] text-[#64748B]">BLAST RADIUS</div>
                  <div className="text-[#F87171] font-bold mt-1">
                    {sampleIncident.blastRadius.affectedUsers.toLocaleString()} users
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                  <div className="text-[10px] text-[#64748B]">VERIFIED RUNBOOK</div>
                  <div className="text-[#4ADE80] font-bold mt-1">{sampleIncident.runbook.id}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: AI Copilot Demonstration */}
      <section id="copilot-demo" className="py-24 px-6 border-b border-[#1E293B] bg-[#080B12]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#6366F1]">
              04 / EVIDENCE-GROUNDED AI COPILOT
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Answers that separate verified facts from hypotheses.
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              CaseMind Copilot never guesses silently. Every response explicitly distinguishes verified telemetry, potential explanations, missing information, and safe next actions.
            </p>
            <div className="space-y-2 pt-2">
              {copilotDemos.map((d, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveCopilotPrompt(idx as 0 | 1 | 2)}
                  className={`w-full text-left p-3.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                    activeCopilotPrompt === idx
                      ? 'bg-[#111A29] border-[#38BDF8]/50 text-white'
                      : 'bg-[#0B111C] border-[#1E293B] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {d.prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#090D16] border border-[#1E293B] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3 text-xs font-mono">
              <span className="flex items-center gap-2 text-[#38BDF8]">
                <Sparkles className="w-3.5 h-3.5" />
                CaseMind Copilot Synthesis
              </span>
              <span className="text-[#64748B]">Prompt-Injection Guarded</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/25 space-y-1.5">
                <div className="font-mono font-bold text-[#4ADE80]">VERIFIED FACTS</div>
                {activeDemo.facts.map((f, i) => (
                  <p key={i} className="text-[#CBD5E1] leading-relaxed">
                    • {f}
                  </p>
                ))}
              </div>
              <div className="p-4 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/25 space-y-1.5">
                <div className="font-mono font-bold text-[#38BDF8]">POTENTIAL EXPLANATIONS</div>
                {activeDemo.explanations.map((f, i) => (
                  <p key={i} className="text-[#CBD5E1] leading-relaxed">
                    • {f}
                  </p>
                ))}
              </div>
              <div className="p-4 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/25 space-y-1.5">
                <div className="font-mono font-bold text-[#FBBF24]">MISSING INFORMATION</div>
                {activeDemo.missing.map((f, i) => (
                  <p key={i} className="text-[#CBD5E1] leading-relaxed">
                    • {f}
                  </p>
                ))}
              </div>
              <div className="p-4 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/25 space-y-1.5">
                <div className="font-mono font-bold text-[#818CF8]">RECOMMENDED ACTIONS</div>
                {activeDemo.actions.map((f, i) => (
                  <p key={i} className="text-[#CBD5E1] leading-relaxed">
                    • {f}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 & 7: Knowledge Intelligence & Memory Graph (Split Asymmetric Showcase) */}
      <section className="py-24 px-6 border-b border-[#1E293B] bg-[#05070B]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Knowledge Intelligence */}
          <div className="p-8 rounded-2xl bg-[#090D16] border border-[#1E293B] space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
                05 / KNOWLEDGE INTELLIGENCE
              </span>
              <BookOpen className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <h3 className="text-2xl font-bold text-white">
              Post-mortems and runbooks indexed for instant retrieval.
            </h3>
            <div className="space-y-2.5">
              {knowledgeArticles.slice(0, 3).map((art) => (
                <div
                  key={art.id}
                  className="p-3.5 rounded-xl bg-[#0D1421] border border-[#1E293B] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{art.title}</div>
                    <div className="text-[11px] font-mono text-[#64748B] mt-0.5">
                      {art.category} · {art.tags.slice(0, 3).join(', ')}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#4ADE80] font-mono text-[10px] shrink-0">
                    INDEXED
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Memory Graph */}
          <div className="p-8 rounded-2xl bg-[#090D16] border border-[#1E293B] space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#6366F1]">
                06 / ORGANIZATIONAL MEMORY GRAPH
              </span>
              <Network className="w-4 h-4 text-[#6366F1]" />
            </div>
            <h3 className="text-2xl font-bold text-white">
              Every past outage becomes institutional defense.
            </h3>
            <div className="p-5 rounded-xl bg-[#0D1421] border border-[#1E293B] space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between text-[#94A3B8]">
                <span className="flex items-center gap-2">
                  <GitBranch className="w-3.5 h-3.5 text-[#38BDF8]" />
                  INC-8942 → INC-7102
                </span>
                <span className="text-[#4ADE80]">96.4% match</span>
              </div>
              <p className="text-[#CBD5E1] font-sans leading-relaxed">
                Links current symptoms on <span className="text-[#38BDF8]">auth-gateway-v2</span> directly to verified historical resolutions, runbooks, and deployment records.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: Telemetry & Observability */}
      <section className="py-24 px-6 border-b border-[#1E293B] bg-[#080B12]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
              07 / TELEMETRY & OBSERVABILITY
            </div>
            <h2 className="text-3xl font-bold text-white">
              Transparent metrics without fabricated live claims.
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Monitor CPU, memory, request throughput, error budgets, and P99 latency across your service fleet—with explicit integration status when external collectors are disconnected.
            </p>
          </div>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-[#090D16] border border-[#1E293B] space-y-4">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="flex items-center gap-2 text-white">
                <Activity className="w-4 h-4 text-[#38BDF8]" />
                Service Fleet Preview
              </span>
              <span className="text-[#FBBF24]">SAMPLE BASELINE</span>
            </div>
            <div className="grid grid-cols-3 gap-3 font-mono text-xs">
              <div className="p-3 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                <div className="text-[10px] text-[#64748B]">THROUGHPUT</div>
                <div className="text-lg font-bold text-white mt-1">87.9k/s</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                <div className="text-[10px] text-[#64748B]">ERROR RATE</div>
                <div className="text-lg font-bold text-[#F87171] mt-1">0.52%</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0D1421] border border-[#1E293B]">
                <div className="text-[10px] text-[#64748B]">P99 LATENCY</div>
                <div className="text-lg font-bold text-[#38BDF8] mt-1">210ms</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: Security & Enterprise Capabilities */}
      <section id="security" className="py-24 px-6 border-b border-[#1E293B] bg-[#05070B]">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="max-w-2xl space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#6366F1]">
              08 / ENTERPRISE SECURITY ARCHITECTURE
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">
              Zero-Trust controls built into every layer.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#1E293B] border border-[#1E293B] rounded-xl overflow-hidden">
            {[
              {
                icon: Lock,
                title: 'Server-Side RBAC',
                desc: 'Firebase ID token verification with revocation checks and strict ADMIN / MANAGER / AGENT / VIEWER enforcement.',
              },
              {
                icon: ShieldCheck,
                title: 'Tenant Isolation',
                desc: 'Organization-scoped Firestore & Cloud Storage security rules preventing cross-tenant data access.',
              },
              {
                icon: CheckCircle2,
                title: 'Append-Only Audit',
                desc: 'Every role change, deactivation, and runbook execution is logged immutably on the server.',
              },
              {
                icon: Sparkles,
                title: 'AI Safety Gates',
                desc: 'Prompt-injection filtering and mandatory human approval before any production mutation.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bg-[#090D16] p-6 space-y-3">
                  <Icon className="w-4 h-4 text-[#38BDF8]" />
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 10: Final Call to Action */}
      <section className="py-28 px-6 bg-[#05070B]">
        <div className="max-w-4xl mx-auto text-center space-y-7">
          <h2 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
            Turn operational chaos into confident decisions.
          </h2>
          <p className="text-base text-[#94A3B8] max-w-xl mx-auto">
            Enter the CaseMind SRE Command Console or sign in with your verified enterprise account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={onExploreCaseMind}
              className="px-7 py-3.5 rounded-lg bg-[#F8FAFC] hover:bg-[#E2E8F0] text-[#05070B] text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span>Explore CaseMind</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {!currentUser && (
              <button
                onClick={onOpenAuth}
                className="px-7 py-3.5 rounded-lg bg-[#0D1421] hover:bg-[#162235] text-white border border-[#1E293B] text-sm font-semibold transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
