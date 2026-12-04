import React, { useEffect, useState } from 'react';
import { AppTab } from '../types';
import { ArrowRight, ChevronLeft, Compass, SkipForward, X } from 'lucide-react';
import { Button } from './ui';

interface GuideStep {
  target: string;
  title: string;
  description: string;
}

const PAGE_GUIDES: Record<AppTab, GuideStep[]> = {
  overview: [
    {
      target: 'overview-declare',
      title: 'Declare Incident',
      description: 'Click here to file a new production incident, assign a lead engineer, and trigger initial RCA synthesis.',
    },
    {
      target: 'overview-copilot',
      title: 'Ask AI Copilot',
      description: 'Open CaseMind Copilot to investigate active incidents with evidence-grounded answers and web search.',
    },
    {
      target: 'overview-feed',
      title: 'Active Incident Feed',
      description: 'Click any incident in this feed to jump straight into its full Investigation Workspace.',
    },
  ],
  incidents: [
    {
      target: 'incidents-create',
      title: 'Create Incident',
      description: 'File a new incident and assign any organization member (including newly signed-up users).',
    },
    {
      target: 'incidents-simulate',
      title: 'Simulate Failure',
      description: 'Inject a realistic failure scenario to test triage, Memory Graph linkage, and runbook execution.',
    },
    {
      target: 'incidents-table',
      title: 'Incidents Queue',
      description: 'Select rows for bulk status updates, preview details, or click Investigate to open the Workspace.',
    },
  ],
  workspace: [
    {
      target: 'workspace-ai',
      title: 'AI RCA Insights',
      description: 'Run Gemini/Groq analysis to separate Verified Facts, Potential Explanations, Missing Info, and Recommended Actions.',
    },
    {
      target: 'workspace-tabs',
      title: 'Investigation Tabs',
      description: 'Switch between RCA, Evidence & Memory, Logs/Metrics/Traces, Runbooks (Dry-Run & Safety Gates), and Resolution.',
    },
    {
      target: 'workspace-postmortem',
      title: 'Generate Post-Mortem',
      description: 'Open the Post-Mortem dialog to generate an AI blameless report and export it as Markdown.',
    },
  ],
  graph: [
    {
      target: 'graph-mode',
      title: '2D Architecture Map & 3D WebGL',
      description: 'Switch between the curved 2D dependency map (with zoom/pan) and the interactive 3D WebGL view.',
    },
    {
      target: 'graph-inspector',
      title: 'Node Inspector',
      description: 'Click any node on the graph to inspect its metadata and traverse connected relationships.',
    },
  ],
  knowledge: [
    {
      target: 'kb-ingest',
      title: 'Ingest Document',
      description: 'Upload .md, .txt, .json, or .yaml runbooks and post-mortems with ORG or RESTRICTED permissions.',
    },
    {
      target: 'kb-search',
      title: 'Search Knowledge Base',
      description: 'Filter indexed engineering documents by keyword, tag, or category.',
    },
  ],
  telemetry: [
    {
      target: 'telemetry-service',
      title: 'Filter by Service',
      description: 'Select any microservice to dynamically update all 5 KPI cards and both utilization/latency charts.',
    },
    {
      target: 'telemetry-range',
      title: 'Time Window',
      description: 'Switch between 15m, 1h, 6h, 24h, and 7d intervals to inspect spikes and trends.',
    },
  ],
  copilot: [
    {
      target: 'copilot-context',
      title: 'Active Incident Context',
      description: 'Choose which incident Copilot should ground its reasoning and citations on.',
    },
    {
      target: 'copilot-grounding',
      title: 'Web Grounding Toggle',
      description: 'Enable Web Grounding to search external vendor documentation and CVEs alongside internal memory.',
    },
    {
      target: 'copilot-clear',
      title: 'Clear or Delete Chats',
      description: 'Delete individual threads in the sidebar or click Clear Chat to reset the active conversation.',
    },
  ],
  admin: [
    {
      target: 'admin-tabs',
      title: 'Governance Consoles',
      description: 'Switch between User Directory (manage non-admin roles & sessions), Audit History (CSV export), and Security.',
    },
  ],
  settings: [
    {
      target: 'settings-nav',
      title: 'Platform Settings',
      description: 'Configure your Profile, Organization, Security, Integrations, AI Model, Dark/Light Theme, and Sessions.',
    },
  ],
};

export const PageGuideBanner: React.FC<{ tab: AppTab }> = ({ tab }) => {
  const steps = PAGE_GUIDES[tab] || [];
  const [stepIdx, setStepIdx] = useState(0);
  const [isOpen, setIsOpen] = useState(() => {
    try {
      return !localStorage.getItem(`casemind_tour_seen_${tab}`);
    } catch {
      return true;
    }
  });
  const [rect, setRect] = useState<DOMRect | null>(null);

  const dismissTour = () => {
    try {
      localStorage.setItem(`casemind_tour_seen_${tab}`, 'true');
    } catch {
      // ignore storage errors
    }
    setIsOpen(false);
  };

  useEffect(() => {
    setStepIdx(0);
    try {
      setIsOpen(!localStorage.getItem(`casemind_tour_seen_${tab}`));
    } catch {
      setIsOpen(true);
    }
  }, [tab]);

  useEffect(() => {
    if (!isOpen || steps.length === 0) {
      setRect(null);
      return;
    }

    const current = steps[stepIdx];
    if (!current) return;

    const updateRect = () => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect(r);
    };

    const el = document.querySelector(`[data-tour="${current.target}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const t1 = setTimeout(updateRect, 120);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    return () => {
      clearTimeout(t1);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [tab, stepIdx, isOpen, steps]);

  if (steps.length === 0) return null;

  if (!isOpen) {
    return (
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => {
            setStepIdx(0);
            setIsOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cm-bg-card)] hover:bg-[var(--cm-bg-elevated)] border border-[#38BDF8]/40 text-xs font-mono text-[#38BDF8] cursor-pointer transition-colors shadow-xs"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Start Page Tour</span>
        </button>
      </div>
    );
  }

  const current = steps[stepIdx] || steps[0];
  const isLast = stepIdx >= steps.length - 1;

  // Position tooltip safely inside viewport
  const cardWidth = 340;
  let top = 120;
  let left = Math.max(16, Math.round((window.innerWidth - cardWidth) / 2));

  if (rect) {
    const spaceBelow = window.innerHeight - rect.bottom;
    top = spaceBelow > 210 ? rect.bottom + 14 : Math.max(16, rect.top - 195);
    left = Math.min(
      window.innerWidth - cardWidth - 16,
      Math.max(16, rect.left)
    );
  }

  return (
    <>
      {/* Subtle Spotlight Ring around the target UI element */}
      {rect && (
        <div
          className="fixed z-40 pointer-events-none rounded-xl border-2 border-[#38BDF8] shadow-[0_0_0_9999px_rgba(5,7,11,0.58)] transition-all duration-200"
          style={{
            top: rect.top - 5,
            left: rect.left - 5,
            width: rect.width + 10,
            height: rect.height + 10,
          }}
        />
      )}

      {/* Floating Walkthrough Popover Card */}
      <div
        role="dialog"
        aria-label="Page Walkthrough"
        className="fixed z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0B111C] border border-[#38BDF8]/60 p-4 shadow-2xl space-y-3 text-xs"
        style={{ top, left }}
      >
        <div className="flex items-center justify-between">
          <span className="px-2 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8] font-mono text-[10px] font-bold">
            STEP {stepIdx + 1} OF {steps.length}
          </span>
          <button
            onClick={dismissTour}
            aria-label="Close walkthrough"
            className="p-1 rounded text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div>
          <h4 className="text-sm font-bold text-white">{current.title}</h4>
          <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{current.description}</p>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
          <button
            onClick={dismissTour}
            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <SkipForward className="w-3 h-3" />
            <span>Skip</span>
          </button>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                if (isLast) {
                  dismissTour();
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
            >
              <span>{isLast ? 'Finish' : 'Continue'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};
