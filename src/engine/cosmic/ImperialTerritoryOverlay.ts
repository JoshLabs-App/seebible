/**
 * 4K 地球古帝国疆域球面叠加层（ImperialTerritoryOverlay）
 *
 * 将 `IMPERIAL_EPOCHS` 中的 8 个连续历史时期疆域轮廓（[lat, lon][]）与核心都城坐标，
 * 通过球面三角网格细分（贴合 `earthRadius * 1.0024`）与球面边界环线（`earthRadius * 1.0032`）
 * 真实叠绘到 4K 地球球面，并在 `capitalLatLon` 处绘制双层脉动首都圆环标。
 *
 * 颜色严格从 `tokens.css` 动态读取，零硬编码色值。
 */

import * as THREE from 'three';
// 疆域数据只在用户打开某个帝国时期时才下载（D-398：不随 3D 场景首屏一起下）
import type { ImperialEpochSpec } from '../../data/historicalAtlasLayers';
import { latLonToSphereVec3 } from './MiddleEastAtlasSystem';

const FILL_RADIUS_FACTOR = 1.0024;
const BORDER_RADIUS_FACTOR = 1.0032;
const CAPITAL_RADIUS_FACTOR = 1.0038;

const EPOCH_COLOR_TOKENS: Record<string, string> = {
  sumer_middle_egypt: '--world-route-primeval',
  egypt_new_kingdom: '--world-route-abraham',
  monarchy_assyria: '--world-route-esau',
  babylon_persia: '--cosmic-route-gold',
  intertestamental_400: '--cosmic-hud-cyan',
  roman_augustus_gospels: '--world-route-jacob',
  roman_apostolic: '--world-route-joseph',
  roman_flavian_revelation: '--cosmic-nebula-rose',
};

interface EpochOverlayEntry {
  id: string;
  container: THREE.Group;
  fillMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  borderLine: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  capitalInner: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  capitalPulse: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
}

function readTokenColor(tokenName: string): THREE.Color {
  if (typeof document !== 'undefined' && typeof getComputedStyle === 'function') {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
    if (raw) {
      return new THREE.Color(raw);
    }
  }
  return new THREE.Color(1, 1, 1);
}

/**
 * 球面两点单位方向向量之间的球面线性插值（SLERP），返回归一化方向向量。
 */
function slerpDirection(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const dot = THREE.MathUtils.clamp(a.dot(b), -1, 1);
  const omega = Math.acos(dot);
  if (omega < 1e-5) {
    return a.clone().lerp(b, t).normalize();
  }
  const sinOmega = Math.sin(omega);
  const wA = Math.sin((1 - t) * omega) / sinOmega;
  const wB = Math.sin(t * omega) / sinOmega;
  return new THREE.Vector3(
    a.x * wA + b.x * wB,
    a.y * wA + b.y * wB,
    a.z * wA + b.z * wB,
  ).normalize();
}

/**
 * 为闭合经纬度多边形构建贴合球面的扇形细分网格（从球面质心向各边沿球面插值展开）。
 */
function buildSphericalPolygonFillGeometry(
  points: [number, number][],
  radius: number,
): THREE.BufferGeometry {
  const dirs = points.map(([lat, lon]) => latLonToSphereVec3(lat, lon, 1).normalize());
  const centroid = new THREE.Vector3();
  for (const d of dirs) {
    centroid.add(d);
  }
  if (centroid.lengthSq() < 1e-6 && dirs.length > 0) {
    centroid.copy(dirs[0]);
  } else {
    centroid.normalize();
  }

  const radialSteps = 4;
  const positions: number[] = [];
  const indices: number[] = [];
  let vertexCursor = 0;

  const pushDir = (dir: THREE.Vector3): number => {
    positions.push(dir.x * radius, dir.y * radius, dir.z * radius);
    return vertexCursor++;
  };

  const centerIdx = pushDir(centroid);

  for (let i = 0; i < dirs.length; i++) {
    const dirA = dirs[i];
    const dirB = dirs[(i + 1) % dirs.length];
    const angleDeg = THREE.MathUtils.radToDeg(
      Math.acos(THREE.MathUtils.clamp(dirA.dot(dirB), -1, 1)),
    );
    const edgeSteps = Math.max(2, Math.min(12, Math.ceil(angleDeg / 2.2)));

    // 生成该扇区 (radialSteps + 1) × (edgeSteps + 1) 的球面网格点索引
    const ringRows: number[][] = [];
    for (let r = 1; r <= radialSteps; r++) {
      const rFrac = r / radialSteps;
      const row: number[] = [];
      for (let e = 0; e <= edgeSteps; e++) {
        const eFrac = e / edgeSteps;
        const edgeDir = slerpDirection(dirA, dirB, eFrac);
        const ptDir = slerpDirection(centroid, edgeDir, rFrac);
        row.push(pushDir(ptDir));
      }
      ringRows.push(row);
    }

    // 最内圈连接质心
    const firstRow = ringRows[0];
    for (let e = 0; e < edgeSteps; e++) {
      indices.push(centerIdx, firstRow[e], firstRow[e + 1]);
    }

    // 其余同心环带
    for (let r = 0; r < radialSteps - 1; r++) {
      const inner = ringRows[r];
      const outer = ringRows[r + 1];
      for (let e = 0; e < edgeSteps; e++) {
        indices.push(inner[e], outer[e], outer[e + 1]);
        indices.push(inner[e], outer[e + 1], inner[e + 1]);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 为闭合经纬度多边形构建沿球面大圆弧采样的 crisp 边界线几何。
 */
function buildSphericalBorderGeometry(
  points: [number, number][],
  radius: number,
): THREE.BufferGeometry {
  const dirs = points.map(([lat, lon]) => latLonToSphereVec3(lat, lon, 1).normalize());
  const positions: number[] = [];

  for (let i = 0; i < dirs.length; i++) {
    const dirA = dirs[i];
    const dirB = dirs[(i + 1) % dirs.length];
    const angleDeg = THREE.MathUtils.radToDeg(
      Math.acos(THREE.MathUtils.clamp(dirA.dot(dirB), -1, 1)),
    );
    const steps = Math.max(2, Math.min(14, Math.ceil(angleDeg / 1.8)));
    for (let s = 0; s < steps; s++) {
      const dir = slerpDirection(dirA, dirB, s / steps);
      positions.push(dir.x * radius, dir.y * radius, dir.z * radius);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

export class ImperialTerritoryOverlay {
  public readonly group = new THREE.Group();

  private readonly earthRadius: number;
  private readonly entries = new Map<string, EpochOverlayEntry>();
  private activeEpochId: string | null = null;

  private loadState: 'idle' | 'loading' | 'ready' = 'idle';
  private disposed = false;
  private readonly onReady?: () => void;

  constructor(earthRadius: number, onReady?: () => void) {
    this.earthRadius = earthRadius;
    this.onReady = onReady;
    this.group.name = 'ImperialTerritoryOverlay';
    this.group.visible = false;
  }

  /** 第一次选中帝国时期时才下载疆域数据并建网格（D-398） */
  private ensureLoaded(): void {
    if (this.loadState !== 'idle') return;
    this.loadState = 'loading';
    void import('../../data/historicalAtlasLayers').then(({ IMPERIAL_EPOCHS }) => {
      if (this.disposed) return;
      for (const epoch of IMPERIAL_EPOCHS) {
        if (epoch.territoryPoints.length >= 3) {
          const entry = this.createEpochEntry(epoch);
          this.entries.set(epoch.id, entry);
          this.group.add(entry.container);
        }
      }
      this.loadState = 'ready';
      this.setActiveEpoch(this.activeEpochId);
      this.onReady?.();
    }, () => {
      this.loadState = 'idle';
    });
  }

  private createEpochEntry(epoch: ImperialEpochSpec): EpochOverlayEntry {
    const tokenName = EPOCH_COLOR_TOKENS[epoch.id] ?? '--cosmic-route-gold';
    const color = readTokenColor(tokenName);

    const container = new THREE.Group();
    container.name = `ImperialEpoch_${epoch.id}`;
    container.visible = false;

    // 1. 球面半透明疆域填充
    const fillGeo = buildSphericalPolygonFillGeometry(
      epoch.territoryPoints,
      this.earthRadius * FILL_RADIUS_FACTOR,
    );
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.renderOrder = 3;
    container.add(fillMesh);

    // 2. 球面疆域外圈边界线
    const borderGeo = buildSphericalBorderGeometry(
      epoch.territoryPoints,
      this.earthRadius * BORDER_RADIUS_FACTOR,
    );
    const borderMat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const borderLine = new THREE.LineLoop(borderGeo, borderMat);
    borderLine.renderOrder = 4;
    container.add(borderLine);

    // 3. 核心都城双层圆环标（贴合球面切平面）
    const capitalPos = latLonToSphereVec3(
      epoch.capitalLatLon[0],
      epoch.capitalLatLon[1],
      this.earthRadius * CAPITAL_RADIUS_FACTOR,
    );
    const normal = capitalPos.clone().normalize();
    const ringQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      normal,
    );

    const ringBaseRadius = this.earthRadius * 0.012;
    const innerGeo = new THREE.RingGeometry(ringBaseRadius * 0.42, ringBaseRadius * 0.95, 28);
    const innerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const capitalInner = new THREE.Mesh(innerGeo, innerMat);
    capitalInner.position.copy(capitalPos);
    capitalInner.quaternion.copy(ringQuat);
    capitalInner.renderOrder = 5;
    container.add(capitalInner);

    const pulseGeo = new THREE.RingGeometry(ringBaseRadius * 1.05, ringBaseRadius * 1.48, 32);
    const pulseMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const capitalPulse = new THREE.Mesh(pulseGeo, pulseMat);
    capitalPulse.position.copy(capitalPos);
    capitalPulse.quaternion.copy(ringQuat);
    capitalPulse.renderOrder = 5;
    container.add(capitalPulse);

    return {
      id: epoch.id,
      container,
      fillMesh,
      borderLine,
      capitalInner,
      capitalPulse,
    };
  }

  public setActiveEpoch(epochId: string | null): void {
    this.activeEpochId = epochId;
    if (epochId !== null) this.ensureLoaded();
    for (const [id, entry] of this.entries) {
      entry.container.visible = epochId !== null && id === epochId;
    }
    this.group.visible = epochId !== null && this.entries.has(epochId);
  }

  public update(elapsedSec: number, opacity: number): void {
    if (!this.activeEpochId || opacity <= 0.004) {
      this.group.visible = false;
      return;
    }

    const active = this.entries.get(this.activeEpochId);
    if (!active) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const breath = 0.88 + 0.12 * Math.sin(elapsedSec * 1.8);

    active.fillMesh.material.opacity = 0.24 * opacity * breath;
    active.borderLine.material.opacity = 0.9 * opacity * (0.9 + 0.1 * Math.sin(elapsedSec * 1.8));
    active.capitalInner.material.opacity = 0.95 * opacity;

    const ringPhase = (elapsedSec * 0.45) % 1;
    const pulseScale = 1 + ringPhase * 0.72;
    active.capitalPulse.scale.setScalar(pulseScale);
    active.capitalPulse.material.opacity = (1 - ringPhase) * 0.78 * opacity;
  }

  public dispose(): void {
    for (const entry of this.entries.values()) {
      entry.fillMesh.geometry.dispose();
      entry.fillMesh.material.dispose();
      entry.borderLine.geometry.dispose();
      entry.borderLine.material.dispose();
      entry.capitalInner.geometry.dispose();
      entry.capitalInner.material.dispose();
      entry.capitalPulse.geometry.dispose();
      entry.capitalPulse.material.dispose();
    }
    this.entries.clear();
    this.group.clear();
    this.activeEpochId = null;
    this.disposed = true;
  }
}
