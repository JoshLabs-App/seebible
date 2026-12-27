/**
 * 贴地合批：把很多个盒子 / 几何体合成一张网格（一个 DrawCall），每块记住自己的落地规则，
 * 地形网格更新后整批重算 y：
 * - anchor：整块随锚点高度平移（塔楼、殿宇、平台上的建筑）；
 * - drape：底面顶点（原始 y ≤ 0）各自贴到自身位置的地形下方，上部顶点随锚点（城墙沿起伏、平台四壁落到谷底）。
 */
import * as THREE from 'three';
import type { TerrainGrid } from './terrainGrid';

export interface AnchoredPart {
  geo: THREE.BufferGeometry;
  color: THREE.Color;
  /** 返回这一块的基准高度（本地 y） */
  base: (t: TerrainGrid) => number;
  /** 底面顶点贴地并下插多少米；不填则整块平移 */
  drapeSink?: number;
}

interface PartRange {
  start: number;
  count: number;
  base: AnchoredPart['base'];
  drapeSink?: number;
}

export interface AnchoredBatch {
  mesh: THREE.Mesh;
  resnap: (t: TerrainGrid) => void;
}

/** 世界尺度 UV 的盒子（非索引），uvScale = 每米多少个贴图周期 */
export function worldBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  uvScale = 0.2,
): THREE.BufferGeometry {
  const raw = new THREE.BoxGeometry(w, h, d);
  const g = raw.toNonIndexed();
  raw.dispose();
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(x, y, z);
  applyWorldUv(g, uvScale);
  return g;
}

export function applyWorldUv(g: THREE.BufferGeometry, uvScale: number): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const norm = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    if (ny > 0.6) {
      uv[i * 2] = vx * uvScale;
      uv[i * 2 + 1] = vz * uvScale;
    } else if (nx > 0.6) {
      uv[i * 2] = vz * uvScale;
      uv[i * 2 + 1] = vy * uvScale;
    } else {
      uv[i * 2] = vx * uvScale;
      uv[i * 2 + 1] = vy * uvScale;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** 顶点色烘一层 AoE2 式明暗：顶面亮、西北面略亮、东南面压暗、越低越暗 */
function shade(ny: number, nx: number, nz: number, hNorm: number): number {
  const dir = ny > 0.6 ? 1.22 : nx > 0.45 || nz > 0.45 ? 0.62 : 1.08;
  return (0.62 + hNorm * 0.38) * dir;
}

export function buildAnchoredBatch(parts: AnchoredPart[], material: THREE.Material, name: string): AnchoredBatch {
  let total = 0;
  for (const p of parts) total += p.geo.getAttribute('position').count;
  const pos = new Float32Array(total * 3);
  const orig = new Float32Array(total);
  const nrm = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  const ranges: PartRange[] = [];
  let cur = 0;
  for (const p of parts) {
    const pa = p.geo.getAttribute('position') as THREE.BufferAttribute;
    if (!p.geo.getAttribute('normal')) p.geo.computeVertexNormals();
    const na = p.geo.getAttribute('normal') as THREE.BufferAttribute;
    const ua = p.geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const n = pa.count;
    pos.set(pa.array as ArrayLike<number>, cur * 3);
    nrm.set(na.array as ArrayLike<number>, cur * 3);
    if (ua) uv.set(ua.array as ArrayLike<number>, cur * 2);
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const y = pa.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const span = Math.max(0.5, maxY - minY);
    for (let i = 0; i < n; i++) {
      const k = cur + i;
      orig[k] = pa.getY(i);
      const s = shade(na.getY(i), na.getX(i), na.getZ(i), (pa.getY(i) - minY) / span);
      col[k * 3] = Math.min(1, p.color.r * s);
      col[k * 3 + 1] = Math.min(1, p.color.g * s);
      col[k * 3 + 2] = Math.min(1, p.color.b * s);
    }
    ranges.push({ start: cur, count: n, base: p.base, drapeSink: p.drapeSink });
    cur += n;
    p.geo.dispose();
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  const resnap = (t: TerrainGrid) => {
    for (const r of ranges) {
      const b = r.base(t);
      for (let i = r.start; i < r.start + r.count; i++) {
        const y0 = orig[i];
        if (r.drapeSink !== undefined && y0 <= 0.001) {
          pos[i * 3 + 1] = Math.min(b, t.heightAt(pos[i * 3], pos[i * 3 + 2])) + y0 - r.drapeSink;
        } else {
          pos[i * 3 + 1] = b + y0;
        }
      }
    }
    posAttr.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  return { mesh, resnap };
}

export function texturedMaterial(map: THREE.Texture | null, roughness = 0.82): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0.03 });
  if (map) m.map = map;
  return m;
}

/** 不贴地的静态合批（房屋变体母版用）：烘顶点色明暗，返回一张几何体 */
export function mergeColored(parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color }>): THREE.BufferGeometry {
  const batch = buildAnchoredBatch(
    parts.map((p) => ({ geo: p.geo, color: p.color, base: () => 0 })),
    new THREE.MeshBasicMaterial(),
    'tmp',
  );
  const g = batch.mesh.geometry;
  (batch.mesh.material as THREE.Material).dispose();
  g.computeBoundingSphere();
  return g;
}
