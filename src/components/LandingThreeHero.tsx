import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AlertTriangle, Cpu, Database, Layers, Server, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

export interface InfraNodeMeta {
  id: string;
  label: string;
  kind: 'GATEWAY' | 'MICROSERVICE' | 'DATABASE' | 'CACHE';
  cluster: string;
  status: 'HEALTHY' | 'FAILED' | 'IMPACTED';
  latencyMs: number;
  errorRate: string;
  dependencies: string[];
  position: [number, number, number];
}

export const DEMO_INFRA_NODES: InfraNodeMeta[] = [
  {
    id: 'core-ingress-gw',
    label: 'core-ingress-gw',
    kind: 'GATEWAY',
    cluster: 'us-east-prod-01',
    status: 'HEALTHY',
    latencyMs: 14,
    errorRate: '0.01%',
    dependencies: ['auth-gateway-v2', 'checkout-api'],
    position: [0, 1.4, 0],
  },
  {
    id: 'auth-gateway-v2',
    label: 'auth-gateway-v2',
    kind: 'MICROSERVICE',
    cluster: 'us-east-prod-01',
    status: 'HEALTHY',
    latencyMs: 28,
    errorRate: '0.04%',
    dependencies: ['redis-session-cluster', 'token-signer'],
    position: [-2.8, 0.5, 2.2],
  },
  {
    id: 'checkout-api',
    label: 'checkout-api',
    kind: 'MICROSERVICE',
    cluster: 'us-east-prod-01',
    status: 'HEALTHY',
    latencyMs: 42,
    errorRate: '0.02%',
    dependencies: ['payment-consumer', 'pg-primary-eu'],
    position: [2.8, 0.5, 2.2],
  },
  {
    id: 'redis-session-cluster',
    label: 'redis-session-cluster',
    kind: 'CACHE',
    cluster: 'cache-mesh-01',
    status: 'HEALTHY',
    latencyMs: 3,
    errorRate: '0.00%',
    dependencies: [],
    position: [-5.2, 0.35, 3.8],
  },
  {
    id: 'token-signer',
    label: 'token-signer',
    kind: 'MICROSERVICE',
    cluster: 'sec-enclave-02',
    status: 'HEALTHY',
    latencyMs: 19,
    errorRate: '0.00%',
    dependencies: [],
    position: [-4.6, 0.35, -1.6],
  },
  {
    id: 'payment-consumer',
    label: 'payment-consumer',
    kind: 'MICROSERVICE',
    cluster: 'eu-west-prod-02',
    status: 'HEALTHY',
    latencyMs: 65,
    errorRate: '0.03%',
    dependencies: ['pg-primary-eu'],
    position: [5.0, 0.35, 3.8],
  },
  {
    id: 'pg-primary-eu',
    label: 'pg-primary-eu',
    kind: 'DATABASE',
    cluster: 'db-ha-eu-01',
    status: 'HEALTHY',
    latencyMs: 11,
    errorRate: '0.00%',
    dependencies: [],
    position: [4.2, 0.35, -2.4],
  },
  {
    id: 'telemetry-collector',
    label: 'telemetry-collector',
    kind: 'MICROSERVICE',
    cluster: 'obs-pipeline-01',
    status: 'HEALTHY',
    latencyMs: 9,
    errorRate: '0.00%',
    dependencies: ['core-ingress-gw'],
    position: [-1.8, 0.4, -3.6],
  },
  {
    id: 'memory-index-svc',
    label: 'memory-index-svc',
    kind: 'DATABASE',
    cluster: 'ai-vector-01',
    status: 'HEALTHY',
    latencyMs: 16,
    errorRate: '0.00%',
    dependencies: ['core-ingress-gw'],
    position: [1.8, 0.4, -3.6],
  },
];

const DEMO_EDGES: Array<[string, string]> = [
  ['core-ingress-gw', 'auth-gateway-v2'],
  ['core-ingress-gw', 'checkout-api'],
  ['auth-gateway-v2', 'redis-session-cluster'],
  ['auth-gateway-v2', 'token-signer'],
  ['checkout-api', 'payment-consumer'],
  ['checkout-api', 'pg-primary-eu'],
  ['payment-consumer', 'pg-primary-eu'],
  ['telemetry-collector', 'core-ingress-gw'],
  ['memory-index-svc', 'core-ingress-gw'],
  ['auth-gateway-v2', 'checkout-api'],
];

interface LandingThreeHeroProps {
  className?: string;
  demoIncidentActive: boolean;
  selectedNodeId: string | null;
  onSelectNode: (node: InfraNodeMeta | null) => void;
  reducedMotion?: boolean;
}

export const LandingThreeHero: React.FC<LandingThreeHeroProps> = ({
  className = 'w-full h-full',
  demoIncidentActive,
  selectedNodeId,
  onSelectNode,
  reducedMotion = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webGlAvailable, setWebGlAvailable] = useState(true);
  const [zoomFactor, setZoomFactor] = useState(1);
  const demoActiveRef = useRef(demoIncidentActive);
  const selectedIdRef = useRef(selectedNodeId);
  const zoomRef = useRef(zoomFactor);

  useEffect(() => {
    demoActiveRef.current = demoIncidentActive;
  }, [demoIncidentActive]);

  useEffect(() => {
    selectedIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  useEffect(() => {
    zoomRef.current = zoomFactor;
  }, [zoomFactor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebGlAvailable(false);
      return;
    }

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 720;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05070b, 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const baseCamPos = new THREE.Vector3(8.2, 6.2, 9.6);
    camera.position.copy(baseCamPos);
    camera.lookAt(-1.2, 0.4, 0);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0x05070b, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Architectural studio lighting (brighter cyan/ice-blue rim lighting)
    const ambient = new THREE.AmbientLight(0xcbd5e1, 1.25);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.8);
    keyLight.position.set(8, 14, 10);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x0ea5e9, 2.2);
    fillLight.position.set(-10, 8, -8);
    scene.add(fillLight);

    // 1. Dark Isometric Architectural Substrate Grid
    const gridHelper = new THREE.GridHelper(28, 28, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -0.35;
    scene.add(gridHelper);

    const substrateGroup = new THREE.Group();
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    const blockMat = new THREE.MeshStandardMaterial({
      color: 0x0b101b,
      roughness: 0.75,
      metalness: 0.3,
    });
    for (let x = -7; x <= 7; x += 2) {
      for (let z = -7; z <= 7; z += 2) {
        if (Math.abs(x) < 2 && Math.abs(z) < 2) continue;
        const h = 0.15 + ((Math.abs(x * 7 + z * 13) % 5) * 0.12);
        const block = new THREE.Mesh(blockGeo, blockMat);
        block.scale.set(1.45, h, 1.45);
        block.position.set(x, -0.35 + h / 2, z);
        substrateGroup.add(block);
      }
    }
    scene.add(substrateGroup);

    // 2. Central Tiered Architectural Core (Concept 1 Picture 13 centerpiece)
    const coreGroup = new THREE.Group();
    const towerSpecs = [
      { pos: [0, 1.35, 0], size: [1.35, 2.7, 1.35] },
      { pos: [-1.25, 0.8, 0], size: [0.95, 1.6, 0.95] },
      { pos: [1.25, 0.8, 0], size: [0.95, 1.6, 0.95] },
      { pos: [0, 0.75, 1.25], size: [0.95, 1.5, 0.95] },
      { pos: [0, 0.75, -1.25], size: [0.95, 1.5, 0.95] },
    ];

    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x162235,
      roughness: 0.2,
      metalness: 0.8,
      transparent: true,
      opacity: 0.94,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });

    towerSpecs.forEach((spec) => {
      const geo = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
      const mesh = new THREE.Mesh(geo, towerMat);
      mesh.position.set(spec.pos[0], spec.pos[1] - 0.3, spec.pos[2]);
      coreGroup.add(mesh);

      const edges = new THREE.EdgesGeometry(geo);
      const line = new THREE.LineSegments(edges, edgeMat);
      line.position.copy(mesh.position);
      coreGroup.add(line);
    });

    // Vertical luminous data beams rising from the central core
    const beamColors = [0x38bdf8, 0x0ea5e9, 0x2dd4bf, 0x7dd3fc];
    const beamOffsets = [
      [0.2, 0.2],
      [-0.25, 0.15],
      [0.15, -0.25],
      [-0.15, -0.2],
    ];
    beamOffsets.forEach(([bx, bz], idx) => {
      const beamGeo = new THREE.CylinderGeometry(0.015, 0.015, 10, 6);
      const beamMat = new THREE.MeshBasicMaterial({
        color: beamColors[idx % beamColors.length],
        transparent: true,
        opacity: 0.55,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(bx, 4.5, bz);
      coreGroup.add(beam);
    });
    scene.add(coreGroup);

    // 3. Interactive Infrastructure Cube Nodes
    const nodeMeshes = new Map<string, THREE.Mesh>();
    const nodeRings = new Map<string, THREE.Mesh>();
    const clickableMeshes: THREE.Mesh[] = [];

    const cubeGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    const ringGeo = new THREE.RingGeometry(0.45, 0.55, 32);

    DEMO_INFRA_NODES.forEach((node) => {
      const baseColor =
        node.kind === 'GATEWAY'
          ? 0x38bdf8
          : node.kind === 'DATABASE'
          ? 0x2dd4bf
          : node.kind === 'CACHE'
          ? 0x7dd3fc
          : 0x0ea5e9;

      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.7,
        transparent: true,
        opacity: 0.95,
      });

      const mesh = new THREE.Mesh(cubeGeo, mat);
      mesh.position.set(node.position[0], node.position[1], node.position[2]);
      mesh.userData = { nodeId: node.id, baseColor };

      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(cubeGeo),
        new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 })
      );
      mesh.add(wire);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(node.position[0], node.position[1] - 0.3, node.position[2]);

      scene.add(mesh);
      scene.add(ring);
      nodeMeshes.set(node.id, mesh);
      nodeRings.set(node.id, ring);
      clickableMeshes.push(mesh);
    });

    // 4. Dependency Connections & Animated Data Packets
    const edgeLines: Array<{ from: string; to: string; line: THREE.Line }> = [];
    const packets: Array<{
      mesh: THREE.Mesh;
      from: THREE.Vector3;
      to: THREE.Vector3;
      t: number;
      speed: number;
    }> = [];

    const packetGeo = new THREE.SphereGeometry(0.055, 8, 8);

    DEMO_EDGES.forEach(([fromId, toId], idx) => {
      const fromNode = DEMO_INFRA_NODES.find((n) => n.id === fromId);
      const toNode = DEMO_INFRA_NODES.find((n) => n.id === toId);
      if (!fromNode || !toNode) return;

      const p1 = new THREE.Vector3(...fromNode.position);
      const p2 = new THREE.Vector3(...toNode.position);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.38,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      edgeLines.push({ from: fromId, to: toId, line });

      const packetMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const packetMesh = new THREE.Mesh(packetGeo, packetMat);
      scene.add(packetMesh);
      packets.push({
        mesh: packetMesh,
        from: p1,
        to: p2,
        t: (idx * 0.17) % 1,
        speed: 0.006 + (idx % 3) * 0.002,
      });
    });

    // 5. Subtle Atmospheric Particles
    const particleCount = 120;
    const particlePos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 18;
      particlePos[i * 3 + 1] = Math.random() * 6;
      particlePos[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.045,
      transparent: true,
      opacity: 0.45,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 6. Mouse Parallax & Raycast Node Selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let targetMouseX = 0;
    let targetMouseY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      targetMouseX = pointer.x * 1.1;
      targetMouseY = pointer.y * 0.6;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
    };

    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        const found = DEMO_INFRA_NODES.find((n) => n.id === hitId) || null;
        onSelectNode(found);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('click', handleClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 7. Animation Loop
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const incidentOn = demoActiveRef.current;
      const currentSelected = selectedIdRef.current;

      // Smooth camera parallax + zoom
      const zScale = 1 / zoomRef.current;
      const desiredPos = new THREE.Vector3(
        baseCamPos.x * zScale + targetMouseX,
        baseCamPos.y * zScale + targetMouseY * 0.5,
        baseCamPos.z * zScale
      );
      camera.position.lerp(desiredPos, 0.05);
      camera.lookAt(0, 0.4, 0);

      // Update node states (Demo Incident propagation)
      DEMO_INFRA_NODES.forEach((node) => {
        const mesh = nodeMeshes.get(node.id);
        const ring = nodeRings.get(node.id);
        if (!mesh || !ring) return;

        const mat = mesh.material as THREE.MeshStandardMaterial;
        const ringMat = ring.material as THREE.MeshBasicMaterial;
        const baseColor = mesh.userData.baseColor as number;

        const isFailed = incidentOn && node.id === 'auth-gateway-v2';
        const isImpacted =
          incidentOn &&
          (node.id === 'redis-session-cluster' ||
            node.id === 'checkout-api' ||
            node.id === 'core-ingress-gw');
        const isSelected = currentSelected === node.id;

        if (isFailed) {
          mat.color.setHex(0xef4444);
          mat.emissive.setHex(0xef4444);
          mat.emissiveIntensity = 0.8 + Math.sin(t * 6) * 0.35;
          ringMat.opacity = 0.75;
          const pulse = 1 + ((t * 1.4) % 1) * 1.1;
          ring.scale.set(pulse, pulse, 1);
        } else if (isImpacted) {
          mat.color.setHex(0xf59e0b);
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = 0.6;
          ringMat.opacity = 0.3;
          ring.scale.set(1.2, 1.2, 1);
        } else {
          mat.color.setHex(baseColor);
          mat.emissive.setHex(baseColor);
          mat.emissiveIntensity = isSelected ? 0.9 : 0.35;
          ringMat.opacity = isSelected ? 0.45 : 0;
          if (isSelected) {
            ringMat.color.setHex(0x38bdf8);
            ring.scale.set(1.3, 1.3, 1);
          }
        }

        if (!reducedMotion) {
          mesh.rotation.y += 0.004;
          mesh.position.y = node.position[1] + Math.sin(t * 1.5 + node.position[0]) * 0.06;
        }
      });

      // Highlight impacted edges
      edgeLines.forEach(({ from, to, line }) => {
        const mat = line.material as THREE.LineBasicMaterial;
        const involvesFailure =
          incidentOn &&
          (from === 'auth-gateway-v2' ||
            to === 'auth-gateway-v2' ||
            from === 'checkout-api' && to === 'pg-primary-eu');
        if (involvesFailure) {
          mat.color.setHex(0xef4444);
          mat.opacity = 0.85;
        } else {
          mat.color.setHex(0x38bdf8);
          mat.opacity = 0.35;
        }
      });

      // Animate packets along edges
      if (!reducedMotion) {
        packets.forEach((p) => {
          p.t = (p.t + p.speed) % 1;
          p.mesh.position.lerpVectors(p.from, p.to, p.t);
          const mat = p.mesh.material as THREE.MeshBasicMaterial;
          mat.color.setHex(incidentOn ? 0xf59e0b : 0x38bdf8);
        });
        particles.rotation.y = t * 0.02;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('click', handleClick);
      renderer.dispose();
    };
  }, [reducedMotion, onSelectNode]);

  if (!webGlAvailable) {
    return (
      <div className={`${className} bg-[#05070B] flex items-center justify-center p-8`}>
        <div className="max-w-lg w-full border border-[#1E293B] bg-[#0B111C] rounded-2xl p-6 space-y-4">
          <div className="text-xs font-mono uppercase tracking-wider text-[#38BDF8]">
            2D Architectural Topology Fallback
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs font-mono">
            {DEMO_INFRA_NODES.slice(0, 6).map((n) => (
              <button
                key={n.id}
                onClick={() => onSelectNode(n)}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  demoIncidentActive && n.id === 'auth-gateway-v2'
                    ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#F87171]'
                    : 'border-[#1E293B] bg-[#111A29] text-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold truncate">
                  {n.kind === 'DATABASE' ? (
                    <Database className="w-3.5 h-3.5 text-[#38BDF8]" />
                  ) : n.kind === 'GATEWAY' ? (
                    <Layers className="w-3.5 h-3.5 text-[#6366F1]" />
                  ) : (
                    <Server className="w-3.5 h-3.5 text-[#818CF8]" />
                  )}
                  <span className="truncate">{n.label}</span>
                </div>
                <div className="text-[10px] text-[#64748B] mt-1">{n.cluster}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div ref={containerRef} className="w-full h-full" />

      {/* Camera Zoom & Reset Controls */}
      <div className="absolute bottom-5 right-5 z-20 flex items-center gap-1.5 bg-[#0B111C]/90 border border-[#1E293B] rounded-lg p-1 backdrop-blur-xs">
        <button
          onClick={() => setZoomFactor((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
          className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer"
          aria-label="Zoom in 3D infrastructure"
          title="Zoom in"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setZoomFactor((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
          className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer"
          aria-label="Zoom out 3D infrastructure"
          title="Zoom out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => {
            setZoomFactor(1);
            onSelectNode(null);
          }}
          className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer"
          aria-label="Reset camera"
          title="Reset camera"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Subtle Legend */}
      <div className="hidden sm:flex absolute bottom-5 left-5 z-20 items-center gap-4 px-3 py-1.5 rounded-lg bg-[#0B111C]/85 border border-[#1E293B] text-[11px] font-mono text-[#94A3B8] backdrop-blur-xs">
        <span className="flex items-center gap-1.5">
          <Cpu className="w-3 h-3 text-[#38BDF8]" /> Click any 3D node to inspect
        </span>
        {demoIncidentActive && (
          <span className="flex items-center gap-1.5 text-[#F87171]">
            <AlertTriangle className="w-3 h-3" /> Illustrative Demo Cascade Active
          </span>
        )}
      </div>
    </div>
  );
};
