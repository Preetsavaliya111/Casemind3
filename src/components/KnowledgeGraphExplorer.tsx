import React, { useMemo, useState } from 'react';
import { MOCK_GRAPH_NODES, MOCK_GRAPH_EDGES } from '../data/mockIncidents';
import { GraphEdge, GraphNode, Incident, KnowledgeArticle } from '../types';
import {
  Network,
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Box,
  GitBranch,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { ThreeMemoryScene } from './ThreeMemoryScene';
import { Badge, Button, Card, Input, Select } from './ui';

interface KnowledgeGraphExplorerProps {
  incidents?: Incident[];
  knowledgeArticles?: KnowledgeArticle[];
  onSelectIncident?: (id: string) => void;
}

export const KnowledgeGraphExplorer: React.FC<KnowledgeGraphExplorerProps> = ({
  incidents = [],
  knowledgeArticles = [],
  onSelectIncident,
}) => {
  const [nodeFilter, setNodeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [graphMode, setGraphMode] = useState<'2D' | '3D'>('2D');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Build unified, evenly-spaced graph from live incidents, KB articles, deployments, and core topology
  const { nodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeList: GraphEdge[] = [...MOCK_GRAPH_EDGES];

    // Seed core nodes
    for (const n of MOCK_GRAPH_NODES) {
      nodeMap.set(n.id, { ...n });
    }

    // Add live incident, service, runbook, and deployment nodes
    incidents.forEach((inc) => {
      if (!nodeMap.has(inc.id)) {
        nodeMap.set(inc.id, {
          id: inc.id,
          name: `${inc.id} · ${inc.service}`,
          type: 'INCIDENT',
          severity: inc.severity.startsWith('P0')
            ? 'CRITICAL'
            : inc.severity.startsWith('P1')
            ? 'WARN'
            : 'HEALTHY',
          x: 0,
          y: 0,
          metadata: `${inc.severity} · ${inc.status} · ${inc.title}`,
        });
      }

      const svcId = `svc-${inc.service}`;
      if (!nodeMap.has(svcId)) {
        nodeMap.set(svcId, {
          id: svcId,
          name: inc.service,
          type: 'SERVICE',
          severity: inc.status === 'RESOLVED' ? 'HEALTHY' : 'WARN',
          x: 0,
          y: 0,
          metadata: `Cluster: ${inc.cluster}`,
        });
      }
      edgeList.push({
        from: inc.id,
        to: svcId,
        label: 'IMPACTS',
        highlighted: inc.status !== 'RESOLVED',
      });

      const rbId = inc.runbook.id;
      if (!nodeMap.has(rbId)) {
        nodeMap.set(rbId, {
          id: rbId,
          name: `${rbId} · ${inc.runbook.name.slice(0, 22)}`,
          type: 'RUNBOOK',
          severity: 'HEALTHY',
          x: 0,
          y: 0,
          metadata: `v${inc.runbook.version} · Risk ${inc.runbook.riskLevel}`,
        });
      }
      edgeList.push({ from: rbId, to: inc.id, label: 'MITIGATES' });

      const depId = `dep-${inc.cluster}`;
      if (!nodeMap.has(depId)) {
        nodeMap.set(depId, {
          id: depId,
          name: inc.cluster,
          type: 'DEPLOYMENT',
          severity: 'HEALTHY',
          x: 0,
          y: 0,
          metadata: `Kubernetes Cluster ${inc.cluster}`,
        });
      }
      edgeList.push({ from: svcId, to: depId, label: 'RUNS_ON' });
    });

    // Add Knowledge Document nodes
    knowledgeArticles.slice(0, 4).forEach((art) => {
      if (!nodeMap.has(art.id)) {
        nodeMap.set(art.id, {
          id: art.id,
          name: art.title.slice(0, 26),
          type: 'KNOWLEDGE',
          severity: 'HEALTHY',
          x: 0,
          y: 0,
          metadata: `${art.category} · ${art.tags.join(', ')}`,
        });
      }
      art.relatedIncidents.forEach((relInc) => {
        if (nodeMap.has(relInc)) {
          edgeList.push({ from: art.id, to: relInc, label: 'DOCUMENTS' });
        }
      });
    });

    // Deterministic radial-ring layout by node type so 2D topology is always clean, symmetric, and readable
    const allNodes = Array.from(nodeMap.values());
    const cx = 440;
    const cy = 265;
    const groups: Record<GraphNode['type'], GraphNode[]> = {
      SERVICE: [],
      DATABASE: [],
      INCIDENT: [],
      RUNBOOK: [],
      KNOWLEDGE: [],
      DEPLOYMENT: [],
      FAILURE_MODE: [],
    };
    allNodes.forEach((n) => groups[n.type].push(n));

    const placeRing = (list: GraphNode[], rx: number, ry: number, phase = 0) => {
      list.forEach((node, idx) => {
        const angle = phase + (idx / Math.max(1, list.length)) * Math.PI * 2;
        node.x = Math.round(cx + rx * Math.cos(angle));
        node.y = Math.round(cy + ry * Math.sin(angle));
      });
    };

    placeRing([...groups.SERVICE, ...groups.DATABASE], 135, 95, 0);
    placeRing(groups.INCIDENT, 275, 175, 0.35);
    placeRing([...groups.RUNBOOK, ...groups.KNOWLEDGE, ...groups.DEPLOYMENT, ...groups.FAILURE_MODE], 365, 220, 0.7);

    // Deduplicate edges
    const seenEdge = new Set<string>();
    const uniqueEdges = edgeList.filter((e) => {
      const k = `${e.from}->${e.to}:${e.label}`;
      if (seenEdge.has(k) || !nodeMap.has(e.from) || !nodeMap.has(e.to)) return false;
      seenEdge.add(k);
      return true;
    });

    return { nodes: allNodes, edges: uniqueEdges };
  }, [incidents, knowledgeArticles]);

  const [selectedNodeId, setSelectedNodeId] = useState<string>(nodes[0]?.id || '');

  const filteredNodes = useMemo(
    () =>
      nodes.filter((node) => {
        const matchesFilter = nodeFilter === 'ALL' || node.type === nodeFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          node.name.toLowerCase().includes(q) ||
          node.id.toLowerCase().includes(q) ||
          (node.metadata && node.metadata.toLowerCase().includes(q));
        return matchesFilter && matchesSearch;
      }),
    [nodes, nodeFilter, searchQuery]
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || filteredNodes[0] || null;

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id);
  }, [edges, selectedNode]);

  const getNodeColor = (node: GraphNode) => {
    switch (node.type) {
      case 'INCIDENT':
        return '#EF4444';
      case 'SERVICE':
        return '#38BDF8';
      case 'RUNBOOK':
        return '#22C55E';
      case 'KNOWLEDGE':
        return '#0EA5E9';
      case 'DEPLOYMENT':
        return '#F59E0B';
      case 'DATABASE':
        return '#06B6D4';
      default:
        return '#94A3B8';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)] flex items-center gap-2">
            <Network className="w-5 h-5 text-[#38BDF8]" />
            Organizational Memory Graph
          </h1>
          <p className="text-xs text-[var(--cm-text-secondary)] mt-0.5">
            {nodes.length} nodes · {edges.length} directed relationships across incidents, services, runbooks, deployments & knowledge docs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-[var(--cm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search nodes..."
              className="pl-8"
            />
          </div>

          <Select
            value={nodeFilter}
            onChange={(e) => setNodeFilter(e.target.value)}
            aria-label="Filter node type"
          >
            <option value="ALL">All Types ({nodes.length})</option>
            <option value="INCIDENT">Incidents</option>
            <option value="SERVICE">Services</option>
            <option value="RUNBOOK">Runbooks</option>
            <option value="KNOWLEDGE">Knowledge Docs</option>
            <option value="DEPLOYMENT">Deployments</option>
            <option value="DATABASE">Databases</option>
          </Select>

          <div className="flex items-center p-1 rounded-lg bg-[var(--cm-bg-card)] border border-[var(--cm-border)]" data-tour="graph-mode">
            <button
              onClick={() => setGraphMode('2D')}
              className={`px-2.5 py-1 rounded text-xs font-mono font-semibold cursor-pointer ${
                graphMode === '2D' ? 'bg-[#0EA5E9] text-[#05070B]' : 'text-[var(--cm-text-secondary)]'
              }`}
            >
              2D Architecture Map
            </button>
            <button
              onClick={() => setGraphMode('3D')}
              className={`px-2.5 py-1 rounded text-xs font-mono font-semibold cursor-pointer ${
                graphMode === '3D' ? 'bg-[#0EA5E9] text-[#05070B]' : 'text-[var(--cm-text-secondary)]'
              }`}
            >
              3D WebGL
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Graph Canvas + Details Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 overflow-hidden flex flex-col">
          {/* Canvas Toolbar */}
          <div className="px-4 py-2.5 border-b border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] flex items-center justify-between text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              {[
                { label: 'Incident', color: '#EF4444' },
                { label: 'Service', color: '#38BDF8' },
                { label: 'Runbook', color: '#22C55E' },
                { label: 'Knowledge', color: '#0EA5E9' },
                { label: 'Deployment', color: '#F59E0B' },
              ].map((item) => (
                <span key={item.label} className="flex items-center gap-1.5 text-[11px] text-[var(--cm-text-secondary)]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}
                </span>
              ))}
            </div>

            {graphMode === '2D' && (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => setZoom((z) => Math.min(2, z + 0.2))}>
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setZoom((z) => Math.max(0.5, z - 0.2))}>
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>

          <div className="relative h-[530px] bg-[#060911]">
            {graphMode === '3D' ? (
              <ThreeMemoryScene
                activeIncident={incidents[0] || null}
                heightClass="h-[530px]"
                onSelectNode={(nodeId) => {
                  const found = nodes.find((n) => n.id === nodeId);
                  if (found) setSelectedNodeId(found.id);
                }}
              />
            ) : (
              <svg
                className="w-full h-full cursor-grab active:cursor-grabbing"
                viewBox="0 0 880 530"
                onMouseDown={(e) => {
                  setIsDragging(true);
                  setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
                }}
                onMouseMove={(e) => {
                  if (isDragging) {
                    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
                  }
                }}
                onMouseUp={() => setIsDragging(false)}
                onMouseLeave={() => setIsDragging(false)}
              >
                <defs>
                  <pattern id="cm-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" fill="#1E293B" />
                  </pattern>
                  <marker
                    id="cm-arrow"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" fillOpacity="0.65" />
                  </marker>
                </defs>

                <rect width="880" height="530" fill="url(#cm-dot-grid)" />

                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {/* Subtle concentric topology rings */}
                  <ellipse cx={440} cy={265} rx={135} ry={95} fill="none" stroke="#1E293B" strokeDasharray="4 4" />
                  <ellipse cx={440} cy={265} rx={275} ry={175} fill="none" stroke="#1E293B" strokeDasharray="4 4" />

                  {/* Curved Bezier Dependency Edges */}
                  {edges.map((edge, idx) => {
                    const from = filteredNodes.find((n) => n.id === edge.from);
                    const to = filteredNodes.find((n) => n.id === edge.to);
                    if (!from || !to) return null;
                    const isConnected =
                      selectedNode && (edge.from === selectedNode.id || edge.to === selectedNode.id);
                    const mx = (from.x + to.x) / 2;
                    const my = (from.y + to.y) / 2 - 18;
                    return (
                      <g key={`${edge.from}-${edge.to}-${idx}`}>
                        <path
                          d={`M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`}
                          fill="none"
                          stroke={isConnected ? '#38BDF8' : edge.highlighted ? '#EF4444' : '#334155'}
                          strokeWidth={isConnected ? 2.2 : 1.2}
                          strokeOpacity={isConnected ? 0.95 : 0.45}
                          markerEnd="url(#cm-arrow)"
                        />
                        {isConnected && (
                          <text
                            x={mx}
                            y={my}
                            textAnchor="middle"
                            className="fill-[#38BDF8] text-[9px] font-mono select-none"
                          >
                            {edge.label}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Node Pills */}
                  {filteredNodes.map((node) => {
                    const isSelected = selectedNode?.id === node.id;
                    const color = getNodeColor(node);
                    const label = node.name.length > 20 ? `${node.name.slice(0, 18)}..` : node.name;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <circle r={20} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.5} />
                        )}
                        <circle
                          r={isSelected ? 12 : 9}
                          fill="#0B111C"
                          stroke={color}
                          strokeWidth={isSelected ? 2.5 : 1.8}
                        />
                        <circle r={4} fill={color} />
                        <rect
                          x={-54}
                          y={14}
                          width={108}
                          height={18}
                          rx={5}
                          fill="#0B111C"
                          fillOpacity={0.9}
                          stroke={isSelected ? color : '#1E293B'}
                          strokeWidth={1}
                        />
                        <text
                          y={26}
                          textAnchor="middle"
                          className="fill-[#E2E8F0] text-[9px] font-mono select-none"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}
          </div>
        </Card>

        {/* Node Details & Relationship Explorer */}
        <Card className="p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-[var(--cm-border)] pb-3" data-tour="graph-inspector">
            <h2 className="text-sm font-semibold text-[var(--cm-text-primary)] flex items-center gap-2">
              <Box className="w-4 h-4 text-[#38BDF8]" />
              Node Inspector
            </h2>
            {selectedNode && <Badge variant="info">{selectedNode.type}</Badge>}
          </div>

          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <div className="font-mono text-xs text-[#38BDF8]">{selectedNode.id}</div>
                <h3 className="text-base font-bold text-[var(--cm-text-primary)] mt-0.5">
                  {selectedNode.name}
                </h3>
                {selectedNode.metadata && (
                  <p className="text-xs text-[var(--cm-text-secondary)] mt-1">
                    {selectedNode.metadata}
                  </p>
                )}
              </div>

              {selectedNode.type === 'INCIDENT' && onSelectIncident && (
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  onClick={() => onSelectIncident(selectedNode.id)}
                >
                  <span>Open Incident Workspace</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              )}

              <div className="space-y-2 pt-2 border-t border-[var(--cm-border)]">
                <div className="text-xs font-semibold text-[var(--cm-text-primary)] flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Connected Relationships ({connectedEdges.length})
                </div>

                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {connectedEdges.map((edge, i) => {
                    const otherId = edge.from === selectedNode.id ? edge.to : edge.from;
                    const otherNode = nodes.find((n) => n.id === otherId);
                    return (
                      <button
                        key={i}
                        onClick={() => otherNode && setSelectedNodeId(otherNode.id)}
                        className="w-full text-left p-2.5 rounded-lg bg-[var(--cm-bg-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] text-[#38BDF8]">{edge.label}</span>
                          <div className="font-medium text-[var(--cm-text-primary)] truncate">
                            {otherNode?.name || otherId}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--cm-text-muted)] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--cm-text-muted)]">Select a node to inspect its relationships.</p>
          )}
        </Card>
      </div>
    </div>
  );
};
