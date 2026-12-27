/** 地球球面主题图层：十二支派疆界、逃城、古商道；数据在第一次打开图层时才下载（D-398） */
import * as THREE from 'three';
// 支派 / 逃城 / 古道数据只在用户打开对应图层时才下载（D-398：不随 3D 场景首屏一起下）
type ThematicData = typeof import('../../data/thematicAtlasLayers');
import { latLonToSphereVec3 } from './MiddleEastAtlasSystem';

export interface ThematicLayerFlags {
  tribes: boolean;
  refuge: boolean;
  roads: boolean;
}

export interface ThematicProjectedLabel {
  id: string;
  kind: 'tribe' | 'refuge' | 'road';
  label: string;
  sub: string;
  x: number;
  y: number;
  lat: number;
  lon: number;
}

interface LabelAnchor {
  id: string;
  kind: 'tribe' | 'refuge' | 'road';
  label: string;
  sub: string;
  lat: number;
  lon: number;
  localPos: THREE.Vector3;
  priority: number;
}

interface RefugeVisual {
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  core: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  phase: number;
}

const TRIBE_COLOR_TOKENS: ReadonlyArray<{ token: string; fallback: [number, number, number] }> = [
  { token: '--world-route-abraham', fallback: [0.79, 0.44, 0.14] },
  { token: '--world-route-jacob', fallback: [0.24, 0.48, 0.31] },
  { token: '--world-route-joseph', fallback: [0.15, 0.45, 0.54] },
  { token: '--cosmic-route-gold', fallback: [0.95, 0.75, 0.39] },
  { token: '--world-route-esau', fallback: [0.66, 0.28, 0.20] },
  { token: '--accent-olive', fallback: [0.29, 0.42, 0.24] },
  { token: '--accent-ochre', fallback: [0.61, 0.35, 0.15] },
  { token: '--accent-river', fallback: [0.18, 0.44, 0.45] },
  { token: '--cosmic-nebula-rose', fallback: [0.85, 0.31, 0.54] },
  { token: '--cosmic-nebula-cyan', fallback: [0.23, 0.72, 0.75] },
  { token: '--cosmic-nebula-gold', fallback: [0.91, 0.66, 0.28] },
  { token: '--world-route-primeval', fallback: [0.55, 0.41, 0.26] },
  { token: '--accent-covenant', fallback: [0.54, 0.29, 0.16] },
];

const ROAD_COLOR_TOKENS: Record<string, { token: string; fallback: [number, number, number] }> = {
  road_via_maris: { token: '--cosmic-hud-cyan', fallback: [0.34, 0.84, 0.90] },
  road_kings_highway: { token: '--cosmic-route-gold', fallback: [0.95, 0.75, 0.39] },
  road_ridge_route: { token: '--world-route-jacob', fallback: [0.24, 0.48, 0.31] },
};

function readTokenColor(tokenName: string, fallbackRgb: [number, number, number]): THREE.Color {
  const color = new THREE.Color().setRGB(fallbackRgb[0], fallbackRgb[1], fallbackRgb[2]);
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') {
    return color;
  }
  const raw = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
  if (!raw) return color;
  try {
    color.setStyle(raw);
  } catch {
    // 保持 fallback 颜色
  }
  return color;
}

const ROAD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ROAD_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float dash = smoothstep(0.18, 0.24, fract(vUv.x * 26.0 - uTime * 0.45)) *
                 (1.0 - smoothstep(0.76, 0.82, fract(vUv.x * 26.0 - uTime * 0.45)));
    float core = 1.0 - smoothstep(0.18, 0.5, abs(vUv.y - 0.5));
    float alpha = uOpacity * (0.42 + 0.58 * dash) * (0.55 + 0.45 * core);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export class ThematicMapOverlay {
  public readonly group = new THREE.Group();

  private readonly earthRadius: number;
  private readonly tribesGroup = new THREE.Group();
  private readonly refugeGroup = new THREE.Group();
  private readonly roadsGroup = new THREE.Group();

  private readonly tribeFills: THREE.MeshBasicMaterial[] = [];
  private readonly tribeBorders: THREE.LineBasicMaterial[] = [];
  private readonly refugeVisuals: RefugeVisual[] = [];
  private readonly roadMaterials: THREE.ShaderMaterial[] = [];

  private readonly labelAnchors: LabelAnchor[] = [];
  private flags: ThematicLayerFlags = { tribes: false, refuge: false, roads: false };
  private lastOpacity = 1;

  private readonly tmpCenter = new THREE.Vector3();
  private readonly tmpCamDir = new THREE.Vector3();
  private readonly tmpWorldPos = new THREE.Vector3();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpNdc = new THREE.Vector3();

  constructor(earthRadius: number, onReady?: () => void) {
    this.earthRadius = earthRadius;
    this.group.name = 'ThematicMapOverlay';

    this.tribesGroup.name = 'ThematicTribes';
    this.refugeGroup.name = 'ThematicRefugeCities';
    this.roadsGroup.name = 'ThematicAncientRoads';

    this.group.add(this.tribesGroup, this.refugeGroup, this.roadsGroup);

    this.onReady = onReady;
    this.setLayers(this.flags);
  }

  private data: ThematicData | null = null;
  private loading = false;
  private disposed = false;
  private readonly onReady?: () => void;

  /** 第一次打开任一主题图层时才下载数据并建网格（D-398） */
  private ensureLoaded(): void {
    if (this.data || this.loading) return;
    this.loading = true;
    void import('../../data/thematicAtlasLayers').then((mod) => {
      this.loading = false;
      if (this.disposed) return;
      this.data = mod;
      this.buildTribesLayer();
      this.buildRefugeLayer();
      this.buildRoadsLayer();
      this.setLayers(this.flags);
      this.onReady?.();
    }, () => {
      this.loading = false;
    });
  }

  private buildTribesLayer(): void {
    const fillRadius = this.earthRadius * 1.0038;
    const borderRadius = this.earthRadius * 1.0044;

    (this.data?.TWELVE_TRIBES_TERRITORIES ?? []).forEach((tribe, index) => {
      const palette = TRIBE_COLOR_TOKENS[index % TRIBE_COLOR_TOKENS.length];
      const baseColor = readTokenColor(palette.token, palette.fallback);

      // 1. 球面细分扇形填充
      const centerVec = latLonToSphereVec3(tribe.center[0], tribe.center[1], fillRadius);
      const positions: number[] = [];
      const n = tribe.points.length;
      const edgeSubdivs = 3;

      for (let i = 0; i < n; i++) {
        const p1 = tribe.points[i];
        const p2 = tribe.points[(i + 1) % n];
        for (let s = 0; s < edgeSubdivs; s++) {
          const t0 = s / edgeSubdivs;
          const t1 = (s + 1) / edgeSubdivs;
          const latA = p1[0] + (p2[0] - p1[0]) * t0;
          const lonA = p1[1] + (p2[1] - p1[1]) * t0;
          const latB = p1[0] + (p2[0] - p1[0]) * t1;
          const lonB = p1[1] + (p2[1] - p1[1]) * t1;

          const vA = latLonToSphereVec3(latA, lonA, fillRadius);
          const vB = latLonToSphereVec3(latB, lonB, fillRadius);

          positions.push(
            centerVec.x,
            centerVec.y,
            centerVec.z,
            vA.x,
            vA.y,
            vA.z,
            vB.x,
            vB.y,
            vB.z,
          );
        }
      }

      const fillGeo = new THREE.BufferGeometry();
      fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      fillGeo.computeVertexNormals();

      const fillMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.tribeFills.push(fillMat);
      this.tribesGroup.add(new THREE.Mesh(fillGeo, fillMat));

      // 2. 球面贴合疆界描边
      const borderPts: THREE.Vector3[] = [];
      const borderSubdivs = 6;
      for (let i = 0; i < n; i++) {
        const p1 = tribe.points[i];
        const p2 = tribe.points[(i + 1) % n];
        for (let s = 0; s < borderSubdivs; s++) {
          const t = s / borderSubdivs;
          borderPts.push(
            latLonToSphereVec3(
              p1[0] + (p2[0] - p1[0]) * t,
              p1[1] + (p2[1] - p1[1]) * t,
              borderRadius,
            ),
          );
        }
      }
      if (borderPts.length > 0) {
        borderPts.push(borderPts[0].clone());
      }

      const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
      const borderMat = new THREE.LineBasicMaterial({
        color: baseColor.clone().offsetHSL(0, 0.06, 0.14),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      this.tribeBorders.push(borderMat);
      this.tribesGroup.add(new THREE.Line(borderGeo, borderMat));

      this.labelAnchors.push({
        id: tribe.id,
        kind: 'tribe',
        label: tribe.name.replace(/支派$/, ''),
        sub: tribe.bookRef,
        lat: tribe.center[0],
        lon: tribe.center[1],
        localPos: latLonToSphereVec3(tribe.center[0], tribe.center[1], borderRadius),
        priority: 60,
      });
    });
  }

  private buildRefugeLayer(): void {
    const markerRadius = this.earthRadius * 1.0062;
    const westColor = readTokenColor('--cert-certain-fg', [0.18, 0.38, 0.26]);
    const eastColor = readTokenColor('--cosmic-route-gold', [0.95, 0.75, 0.39]);

    const ringSize = Math.max(0.004, this.earthRadius * 0.0042);
    const coreSize = Math.max(0.002, this.earthRadius * 0.0022);
    const upZ = new THREE.Vector3(0, 0, 1);

    (this.data?.CITIES_OF_REFUGE ?? []).forEach((city, idx) => {
      const color = city.side === 'west' ? westColor : eastColor;
      const pos = latLonToSphereVec3(city.lat, city.lon, markerRadius);
      const normal = pos.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upZ, normal);

      const ringGeo = new THREE.RingGeometry(ringSize * 0.72, ringSize * 1.24, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(pos);
      ring.quaternion.copy(quat);

      const coreGeo = new THREE.CircleGeometry(coreSize, 16);
      const coreMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.copy(pos).multiplyScalar(1.0002);
      core.quaternion.copy(quat);

      this.refugeVisuals.push({ ring, core, phase: idx * 0.9 });
      this.refugeGroup.add(ring, core);

      this.labelAnchors.push({
        id: city.id,
        kind: 'refuge',
        label: city.name,
        sub: `逃城 · ${city.side === 'west' ? '河西' : '河东'}`,
        lat: city.lat,
        lon: city.lon,
        localPos: pos.clone(),
        priority: 120,
      });
    });
  }

  private buildRoadsLayer(): void {
    const roadRadius = this.earthRadius * 1.0052;
    const tubeRadius = Math.max(0.0012, this.earthRadius * 0.0014);

    (this.data?.ANCIENT_TRADE_ROADS ?? []).forEach((road) => {
      const palette = ROAD_COLOR_TOKENS[road.id] ?? {
        token: '--cosmic-route-gold',
        fallback: [0.95, 0.75, 0.39],
      };
      const color = readTokenColor(palette.token, palette.fallback);

      const rawPts = road.wayPoints.map(([lat, lon]) => latLonToSphereVec3(lat, lon, roadRadius));
      const baseCurve = new THREE.CatmullRomCurve3(rawPts, false, 'centripetal', 0.4);
      const sampled = baseCurve
        .getPoints(72)
        .map((p: THREE.Vector3) => p.normalize().multiplyScalar(roadRadius));
      const sphereCurve = new THREE.CatmullRomCurve3(sampled);

      const tubeGeo = new THREE.TubeGeometry(sphereCurve, 80, tubeRadius, 6, false);
      const roadMat = new THREE.ShaderMaterial({
        vertexShader: ROAD_VERTEX_SHADER,
        fragmentShader: ROAD_FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: color },
          uOpacity: { value: 0.92 },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.roadMaterials.push(roadMat);
      this.roadsGroup.add(new THREE.Mesh(tubeGeo, roadMat));

      const midIdx = Math.floor(road.wayPoints.length / 2);
      const [midLat, midLon] = road.wayPoints[midIdx];
      this.labelAnchors.push({
        id: road.id,
        kind: 'road',
        label: road.name,
        sub: road.subtitle.split(' · ')[0],
        lat: midLat,
        lon: midLon,
        localPos: latLonToSphereVec3(midLat, midLon, roadRadius),
        priority: 90,
      });
    });
  }

  public setLayers(flags: ThematicLayerFlags): void {
    this.flags = { ...flags };
    if (flags.tribes || flags.refuge || flags.roads) this.ensureLoaded();
    this.tribesGroup.visible = flags.tribes;
    this.refugeGroup.visible = flags.refuge;
    this.roadsGroup.visible = flags.roads;
  }

  public update(elapsedSec: number, opacity: number): void {
    const clamped = Math.max(0, Math.min(1, opacity));
    this.lastOpacity = clamped;
    this.group.visible = clamped > 0.01 && (this.flags.tribes || this.flags.refuge || this.flags.roads);
    if (!this.group.visible) return;

    if (this.flags.tribes) {
      for (const m of this.tribeFills) {
        m.opacity = 0.24 * clamped;
      }
      for (const m of this.tribeBorders) {
        m.opacity = 0.85 * clamped;
      }
    }

    if (this.flags.refuge) {
      for (const item of this.refugeVisuals) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 2.8 + item.phase);
        const scale = 0.92 + pulse * 0.26;
        item.ring.scale.setScalar(scale);
        item.ring.material.opacity = (0.52 + 0.38 * pulse) * clamped;
        item.core.material.opacity = 0.96 * clamped;
      }
    }

    if (this.flags.roads) {
      for (const m of this.roadMaterials) {
        m.uniforms.uTime.value = elapsedSec;
        m.uniforms.uOpacity.value = 0.92 * clamped;
      }
    }
  }

  public projectLabels(
    camera: THREE.Camera,
    width: number,
    height: number,
    earthMatrixWorld?: THREE.Matrix4,
  ): ThematicProjectedLabel[] {
    if (width <= 0 || height <= 0 || this.lastOpacity <= 0.01) return [];
    if (!this.flags.tribes && !this.flags.refuge && !this.flags.roads) return [];

    const matrix = earthMatrixWorld ?? this.group.matrixWorld;
    this.tmpCenter.setFromMatrixPosition(matrix);
    this.tmpCamDir.copy(camera.position).sub(this.tmpCenter).normalize();

    interface Candidate {
      item: ThematicProjectedLabel;
      score: number;
    }
    const candidates: Candidate[] = [];
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const maxDist = Math.hypot(halfW, halfH) || 1;

    for (const anchor of this.labelAnchors) {
      if (anchor.kind === 'tribe' && !this.flags.tribes) continue;
      if (anchor.kind === 'refuge' && !this.flags.refuge) continue;
      if (anchor.kind === 'road' && !this.flags.roads) continue;

      this.tmpWorldPos.copy(anchor.localPos).applyMatrix4(matrix);
      this.tmpNormal.copy(this.tmpWorldPos).sub(this.tmpCenter).normalize();
      if (this.tmpNormal.dot(this.tmpCamDir) <= 0.22) continue;

      this.tmpNdc.copy(this.tmpWorldPos).project(camera);
      if (this.tmpNdc.z <= -1 || this.tmpNdc.z >= 1) continue;

      const x = (this.tmpNdc.x * 0.5 + 0.5) * width;
      const y = (-this.tmpNdc.y * 0.5 + 0.5) * height;
      if (x < 40 || x > width - 40 || y < 56 || y > height - 40) continue;

      const centerBonus = (1 - Math.min(1, Math.hypot(x - halfW, y - halfH) / maxDist)) * 20;
      candidates.push({
        score: anchor.priority + centerBonus,
        item: {
          id: anchor.id,
          kind: anchor.kind,
          label: anchor.label,
          sub: anchor.sub,
          x,
          y,
          lat: anchor.lat,
          lon: anchor.lon,
        },
      });
    }

    candidates.sort((a, b) => b.score - a.score);

    const accepted: ThematicProjectedLabel[] = [];
    const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const boxW = 92;
    const boxH = 28;

    for (const cand of candidates) {
      const { x, y } = cand.item;
      const x1 = x - boxW * 0.5;
      const x2 = x + boxW * 0.5;
      const y1 = y - boxH * 0.5;
      const y2 = y + boxH * 0.5;

      const overlaps = boxes.some(
        (b) => x1 < b.x2 && x2 > b.x1 && y1 < b.y2 && y2 > b.y1,
      );
      if (overlaps) continue;

      boxes.push({ x1, y1, x2, y2 });
      accepted.push(cand.item);
    }

    return accepted;
  }

  public dispose(): void {
    this.group.traverse((obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m: THREE.Material) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.tribeFills.length = 0;
    this.tribeBorders.length = 0;
    this.refugeVisuals.length = 0;
    this.roadMaterials.length = 0;
    this.disposed = true;
  }
}
