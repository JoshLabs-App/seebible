/**
 * 全圣地与列邦城邑生活烟火微道具合批模块（最多 3 个 DrawCall + 30m DEM 实时吸附）
 * - 自动避让 plan.structures 与 plan.roads，只在安全广场角、城门口、农田旁、水井边、港口栈桥与营地外缘生成陈设：
 *   1. 通用生活：双轮木货车（载亚麻谷袋）、赤陶双耳罐组与雪松柴垛、石圈篝火余烬；
 *   2. 圣地农业（judean_highland / galilee_basalt / coastal_negev）：梯田木桩葡萄架与绿藤、水井旁双耳陶罐；
 *   3. 古埃及（egypt_nile）：圣池岸边绿芦苇丛与石阶、门侧微型方尖碑墩；
 *   4. 美索不达米亚（mesopotamia_mudbrick）：储酒大陶瓮阵与泥砖垛；
 *   5. 希腊罗马（greco_roman）：阿哥拉石条凳、尖底双耳陶瓶（Amphorae）货堆、大理石碑座；
 *   6. 游牧营地（nomad_camp）：外围石砌矮羊圈段、篝火石圈与木架水囊。
 */

import * as THREE from 'three';
import type { IsraelSettlementSpec } from '../../../data/israelSettlementCatalog';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import type { IsraelVillagePlan } from './israelVillageGenerator';

export interface VillageMicroPropsHandle {
  group: THREE.Group;
  resnapTerrain: (sampleLocalY: (x: number, z: number) => number) => void;
}

interface PropPart {
  g: THREE.BufferGeometry;
  col: THREE.Color;
  ax: number;
  az: number;
}

interface PropVertexRange {
  startVert: number;
  endVert: number;
  ax: number;
  az: number;
  appliedY: number;
}

function makePart(
  raw: THREE.BufferGeometry,
  ax: number,
  ay: number,
  az: number,
  col: THREE.Color,
  rotY = 0,
  ox = 0,
  oz = 0,
): PropPart {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (g !== raw) raw.dispose();
  if (rotY !== 0) g.rotateY(rotY);
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  g.translate(ax + ox * c + oz * s, ay, az - ox * s + oz * c);
  g.computeVertexNormals();
  return { g, col, ax, az };
}

function mergeParts(parts: PropPart[], mat: THREE.Material, name: string): { mesh: THREE.Mesh; ranges: PropVertexRange[] } | null {
  if (parts.length === 0) return null;
  let total = 0;
  for (const p of parts) total += p.g.getAttribute('position').count;
  const posOut = new Float32Array(total * 3);
  const normOut = new Float32Array(total * 3);
  const colOut = new Float32Array(total * 3);
  const ranges: PropVertexRange[] = [];
  let cursor = 0;
  for (const p of parts) {
    const pos = p.g.getAttribute('position') as THREE.BufferAttribute;
    const norm = p.g.getAttribute('normal') as THREE.BufferAttribute;
    const count = pos.count;
    posOut.set(pos.array as ArrayLike<number>, cursor * 3);
    normOut.set(norm.array as ArrayLike<number>, cursor * 3);
    for (let i = 0; i < count; i++) {
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      const dir = ny > 0.55 ? 1.18 : nx > 0.45 || nz > 0.45 ? 0.62 : 1.05;
      const idx = (cursor + i) * 3;
      colOut[idx] = Math.min(1, p.col.r * dir);
      colOut[idx + 1] = Math.min(1, p.col.g * dir);
      colOut[idx + 2] = Math.min(1, p.col.b * dir);
    }
    ranges.push({ startVert: cursor, endVert: cursor + count, ax: p.ax, az: p.az, appliedY: 0 });
    cursor += count;
    p.g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posOut, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  return { mesh, ranges };
}

function distSqToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const len2 = vx * vx + vz * vz;
  if (len2 < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2));
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return dx * dx + dz * dz;
}

export function buildVillageMicroProps(
  spec: IsraelSettlementSpec,
  plan: IsraelVillagePlan,
): VillageMicroPropsHandle | null {
  const warmParts: PropPart[] = [];
  const stoneParts: PropPart[] = [];
  const foliageParts: PropPart[] = [];

  const cWood = new THREE.Color(readTokenColor('--arch-acacia'));
  const cCedar = new THREE.Color(readTokenColor('--arch-cedar'));
  const cTerra = new THREE.Color(readTokenColor('--map-settlement-roof'));
  const cLinen = new THREE.Color(readTokenColor('--arch-linen'));
  const cStone = new THREE.Color(readTokenColor('--arch-limestone-shade'));
  const cStoneDark = new THREE.Color(readTokenColor('--world-rock-basalt'));
  const cReed = new THREE.Color(readTokenColor('--flora-fig-canopy'));
  const cVine = new THREE.Color(readTokenColor('--flora-olive-silver'));
  const cEmber = new THREE.Color(readTokenColor('--arch-ember'));
  const cGold = new THREE.Color(readTokenColor('--arch-gold'));
  const cLapis = new THREE.Color(readTokenColor('--arch-blue'));
  const cScarlet = new THREE.Color(readTokenColor('--arch-scarlet'));
  const cWater = new THREE.Color(readTokenColor('--arch-water'));

  const placedSpots: Array<{ x: number; z: number; r: number }> = [];
  const clampLand = (x: number, z: number): boolean => {
    if (spec.ringOnly && Math.hypot(x, z) < 33) return false;
    if (!spec.landAngleRange) return true;
    const [aMin, aMax] = spec.landAngleRange;
    const a = Math.atan2(z, x);
    const normA = a < aMin - Math.PI ? a + Math.PI * 2 : a > aMax + Math.PI ? a - Math.PI * 2 : a;
    return normA >= aMin && normA <= aMax;
  };

  const canPlaceProp = (x: number, z: number, r: number): boolean => {
    if (!clampLand(x, z)) return false;
    for (const s of plan.structures) {
      const sr = Math.max(s.w, s.d) * 0.56 + r;
      if (Math.hypot(x - s.x, z - s.z) < sr) return false;
    }
    for (const t of plan.tents) {
      if (Math.hypot(x - t.x, z - t.z) < Math.max(t.w, t.d) * 0.6 + r) return false;
    }
    for (const rd of plan.roads) {
      const minD = rd.width * 0.5 + r * 0.65;
      for (let i = 0; i < rd.points.length - 1; i++) {
        const [ax, az] = rd.points[i];
        const [bx, bz] = rd.points[i + 1];
        if (distSqToSegment(x, z, ax, az, bx, bz) < minD * minD) return false;
      }
    }
    for (const p of placedSpots) {
      if (Math.hypot(x - p.x, z - p.z) < p.r + r) return false;
    }
    return true;
  };

  const reserve = (x: number, z: number, r: number): boolean => {
    if (!canPlaceProp(x, z, r)) return false;
    placedSpots.push({ x, z, r });
    return true;
  };

  const pushCart = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 1.9)) return;
    warmParts.push(makePart(new THREE.BoxGeometry(1.5, 0.44, 2.05), x, 0.56, z, cCedar, rotY));
    warmParts.push(makePart(new THREE.BoxGeometry(0.16, 0.14, 1.25), x, 0.38, z, cWood, rotY, -0.4, 1.38));
    warmParts.push(makePart(new THREE.BoxGeometry(0.16, 0.14, 1.25), x, 0.38, z, cWood, rotY, 0.4, 1.38));
    for (const sx of [-0.82, 0.82]) {
      const wheel = new THREE.CylinderGeometry(0.48, 0.48, 0.15, 8);
      wheel.rotateZ(Math.PI * 0.5);
      warmParts.push(makePart(wheel, x, 0.48, z, cWood, rotY, sx, -0.08));
    }
    stoneParts.push(makePart(new THREE.DodecahedronGeometry(0.4, 0), x, 0.94, z, cLinen, rotY, -0.22, -0.18));
    stoneParts.push(makePart(new THREE.DodecahedronGeometry(0.38, 0), x, 0.94, z, cGold, rotY, 0.24, 0.14));
  };

  const pushJarCluster = (x: number, z: number, rotY: number, amphora = false) => {
    if (!reserve(x, z, 1.4)) return;
    const jars: ReadonlyArray<readonly [number, number, number, number]> = [
      [-0.48, -0.3, 0.3, 0.78],
      [0.14, -0.42, 0.28, 0.72],
      [-0.18, 0.28, 0.34, 0.88],
    ];
    for (const [ox, oz, rad, h] of jars) {
      const topR = amphora ? rad * 0.42 : rad * 0.72;
      warmParts.push(makePart(new THREE.CylinderGeometry(topR, rad * 0.65, h, 8), x, h * 0.5, z, cTerra, rotY, ox, oz));
    }
    stoneParts.push(makePart(new THREE.BoxGeometry(0.8, 0.42, 0.58), x, 0.21, z, cLinen, rotY, 0.58, 0.22));
    warmParts.push(makePart(new THREE.BoxGeometry(0.86, 0.38, 0.48), x, 0.19, z, cWood, rotY, 0.54, -0.38));
  };

  const pushHearth = (x: number, z: number) => {
    if (!reserve(x, z, 1.1)) return;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      stoneParts.push(makePart(new THREE.DodecahedronGeometry(0.24, 0), x, 0.12, z, cStoneDark, 0, Math.cos(a) * 0.52, Math.sin(a) * 0.52));
    }
    warmParts.push(makePart(new THREE.DodecahedronGeometry(0.3, 0), x, 0.18, z, cEmber, 0));
  };

  const pushTrellis = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 2.7)) return;
    for (const ox of [-2.1, 2.1]) {
      for (const oz of [-1.05, 1.05]) {
        warmParts.push(makePart(new THREE.CylinderGeometry(0.1, 0.12, 1.55, 5), x, 0.78, z, cWood, rotY, ox, oz));
      }
      warmParts.push(makePart(new THREE.BoxGeometry(0.14, 0.12, 2.35), x, 1.54, z, cCedar, rotY, ox, 0));
    }
    warmParts.push(makePart(new THREE.BoxGeometry(4.5, 0.12, 0.14), x, 1.6, z, cCedar, rotY, 0, 0));
    foliageParts.push(makePart(new THREE.DodecahedronGeometry(0.92, 0), x, 1.64, z, cVine, rotY, -1.2, 0));
    foliageParts.push(makePart(new THREE.DodecahedronGeometry(0.98, 0), x, 1.68, z, cReed, rotY, 0.1, 0.1));
    foliageParts.push(makePart(new THREE.DodecahedronGeometry(0.88, 0), x, 1.62, z, cVine, rotY, 1.3, -0.1));
  };

  const pushBenchAndPlinth = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 1.5)) return;
    stoneParts.push(makePart(new THREE.BoxGeometry(2.1, 0.44, 0.65), x, 0.22, z, cLinen, rotY));
    stoneParts.push(makePart(new THREE.CylinderGeometry(0.32, 0.38, 1.05, 8), x, 0.52, z, cStone, rotY, 1.35, 0));
  };

  const pushSheepPenArc = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 2.4)) return;
    for (let k = -1; k <= 1; k++) {
      stoneParts.push(makePart(new THREE.BoxGeometry(1.75, 0.58, 0.45), x, 0.29, z, cStoneDark, rotY + k * 0.45, k * 1.45, Math.abs(k) * 0.35));
    }
  };

  const pushClothRack = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 1.5)) return;
    for (const sx of [-0.95, 0.95]) {
      warmParts.push(makePart(new THREE.CylinderGeometry(0.08, 0.1, 1.85, 5), x, 0.92, z, cWood, rotY, sx, 0));
    }
    warmParts.push(makePart(new THREE.BoxGeometry(2.2, 0.12, 0.12), x, 1.82, z, cCedar, rotY, 0, 0));
    warmParts.push(makePart(new THREE.BoxGeometry(0.68, 1.1, 0.18), x, 1.24, z, cScarlet, rotY, -0.45, 0));
    warmParts.push(makePart(new THREE.BoxGeometry(0.68, 1.05, 0.18), x, 1.26, z, cLapis, rotY, 0.45, 0));
  };

  const pushKilnForge = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 1.9)) return;
    stoneParts.push(makePart(new THREE.CylinderGeometry(0.95, 1.25, 1.35, 9), x, 0.68, z, cStone, rotY));
    warmParts.push(makePart(new THREE.DodecahedronGeometry(0.42, 0), x, 0.32, z, cEmber, rotY, 0, 0.92));
    warmParts.push(makePart(new THREE.CylinderGeometry(0.24, 0.32, 0.65, 7), x, 0.32, z, cTerra, rotY, -1.25, 0.4));
    warmParts.push(makePart(new THREE.BoxGeometry(0.82, 0.4, 0.52), x, 0.2, z, cWood, rotY, 1.2, -0.35));
  };

  const pushWaterTroughAndHay = (x: number, z: number, rotY: number) => {
    if (!reserve(x, z, 1.7)) return;
    stoneParts.push(makePart(new THREE.BoxGeometry(1.9, 0.56, 0.9), x, 0.28, z, cStone, rotY));
    warmParts.push(makePart(new THREE.BoxGeometry(1.62, 0.16, 0.62), x, 0.52, z, cWater, rotY));
    warmParts.push(makePart(new THREE.CylinderGeometry(0.58, 0.72, 0.95, 7), x, 0.48, z, cGold, rotY, 1.45, 0.1));
  };

  const pushHarborBoat = (x: number, z: number, rotY: number) => {
    if (spec.ringOnly && Math.hypot(x, z) < 33) return;
    warmParts.push(makePart(new THREE.BoxGeometry(1.5, 0.65, 3.8), x, 0.32, z, cWood, rotY));
    warmParts.push(makePart(new THREE.ConeGeometry(0.78, 1.2, 4), x, 0.42, z, cCedar, rotY + Math.PI * 0.25, 0, 2.2));
    warmParts.push(makePart(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 5), x, 1.7, z, cCedar, rotY));
    stoneParts.push(makePart(new THREE.BoxGeometry(1.45, 0.95, 0.14), x, 2.2, z, cLinen, rotY, 0, 0.18));
  };

  const isAmphora = spec.biome === 'greco_roman';
  // 1. 沿已有道路旁侧点缀货车 / 陶罐摊位
  for (let rIdx = 0; rIdx < plan.roads.length && rIdx < 2; rIdx++) {
    const pts = plan.roads[rIdx].points;
    if (pts.length < 2) continue;
    const mid = pts[Math.floor(pts.length * 0.5)];
    const nxt = pts[Math.min(pts.length - 1, Math.floor(pts.length * 0.5) + 1)];
    const dx = nxt[0] - mid[0];
    const dz = nxt[1] - mid[1];
    const len = Math.max(1e-4, Math.hypot(dx, dz));
    const nx = -dz / len;
    const nz = dx / len;
    const rot = Math.atan2(dx, dz);
    const off = plan.roads[rIdx].width * 0.5 + 2.4;
    if (rIdx === 0) pushCart(mid[0] + nx * off, mid[1] + nz * off, rot);
    pushJarCluster(mid[0] - nx * off, mid[1] - nz * off, rot + 0.3, isAmphora);
  }

  // 2. 围绕广场集市、水井、圣池或城门布设文明专属微道具
  for (const st of plan.structures) {
    if (st.kind === 'gate_market' || st.kind === 'city_gatehouse') {
      pushJarCluster(st.x + Math.cos(st.rotY) * (st.w * 0.65), st.z + Math.sin(st.rotY) * (st.w * 0.65), st.rotY, isAmphora);
      pushWaterTroughAndHay(st.x - Math.cos(st.rotY) * (st.w * 0.72), st.z - Math.sin(st.rotY) * (st.w * 0.72), st.rotY);
    } else if (st.kind === 'stone_well') {
      pushJarCluster(st.x + 2.3, st.z + 1.6, 0.4, isAmphora);
      pushClothRack(st.x - 2.8, st.z + 1.8, 0.6);
    } else if (st.kind === 'courtyard_farm') {
      pushClothRack(st.x + Math.cos(st.rotY) * (st.w * 0.68), st.z + Math.sin(st.rotY) * (st.w * 0.68), st.rotY + 0.4);
    } else if (st.kind === 'harbor_pier') {
      const seaCos = Math.cos(st.rotY);
      const seaSin = Math.sin(st.rotY);
      pushHarborBoat(st.x + seaCos * (st.w * 0.65) - seaSin * 4.2, st.z + seaSin * (st.w * 0.65) + seaCos * 4.2, st.rotY + 0.4);
      pushHarborBoat(st.x + seaCos * (st.w * 0.72) + seaSin * 4.5, st.z + seaSin * (st.w * 0.72) - seaCos * 4.5, st.rotY - 0.3);
    } else if (st.kind === 'garden_pool' && spec.biome === 'egypt_nile') {
      for (const sx of [-1, 1]) {
        const rx = st.x + sx * (st.w * 0.56);
        const rz = st.z + st.d * 0.25;
        if (reserve(rx, rz, 1.2)) {
          foliageParts.push(makePart(new THREE.ConeGeometry(0.4, 1.5, 5), rx, 0.72, rz, cReed, sx * 0.5));
          foliageParts.push(makePart(new THREE.ConeGeometry(0.32, 1.25, 5), rx + 0.45, 0.6, rz - 0.3, cReed, sx * 0.9));
        }
      }
    } else if (st.kind === 'roman_agora') {
      pushBenchAndPlinth(st.x + st.w * 0.62, st.z, st.rotY);
      pushClothRack(st.x - st.w * 0.62, st.z + 2.2, st.rotY + 1.1);
    } else if (st.kind === 'ziggurat_terrace') {
      const px = st.x + st.w * 0.6;
      const pz = st.z + st.d * 0.25;
      if (reserve(px, pz, 1.2)) {
        warmParts.push(makePart(new THREE.BoxGeometry(0.95, 1.35, 0.95), px, 0.68, pz, cLapis, st.rotY));
      }
    }
  }

  // 3. 按生态区补充农耕葡萄架、陶窑铁匠作坊或游牧石圈羊栏 + 篝火
  if (spec.kind === 'nomad_camp') {
    pushHearth(4.5, 3.8);
    pushSheepPenArc(-6.5, -5.2, 0.4);
    pushClothRack(-3.8, 5.4, 0.8);
  } else {
    if (!spec.isUnnamed && (spec.biome === 'judean_highland' || spec.biome === 'galilee_basalt' || spec.biome === 'coastal_negev')) {
      const ang = (spec.seed % 12) * 0.52;
      const dist = Math.max(22, spec.radiusUnits * 0.58);
      pushTrellis(Math.cos(ang) * dist, Math.sin(ang) * dist, ang + 0.3);
      pushTrellis(Math.cos(ang + 0.45) * (dist + 4), Math.sin(ang + 0.45) * (dist + 4), ang + 0.6);
    }
    if (plan.hearths.length > 0) {
      pushHearth(plan.hearths[0].x + 2.6, plan.hearths[0].z + 2.2);
    }
    if (!spec.isUnnamed && spec.kind !== 'wilderness_outpost') {
      const kAng = ((spec.seed % 9) / 9) * Math.PI * 2;
      const kR = Math.max(12, spec.radiusUnits * 0.36);
      pushKilnForge(Math.cos(kAng) * kR, Math.sin(kAng) * kR, kAng);
    }
  }

  if (warmParts.length === 0 && stoneParts.length === 0 && foliageParts.length === 0) return null;

  const group = new THREE.Group();
  group.name = 'village-aoe-micro-props';
  const warmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.04 });
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });
  const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0 });

  const bundles = [
    mergeParts(warmParts, warmMat, 'village-props-warm'),
    mergeParts(stoneParts, stoneMat, 'village-props-stone'),
    mergeParts(foliageParts, foliageMat, 'village-props-foliage'),
  ].filter((b): b is { mesh: THREE.Mesh; ranges: PropVertexRange[] } => b !== null);

  for (const b of bundles) group.add(b.mesh);

  const resnapTerrain = (sampleLocalY: (x: number, z: number) => number) => {
    for (const b of bundles) {
      const pos = b.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      let changed = false;
      for (const rg of b.ranges) {
        const ty = sampleLocalY(rg.ax, rg.az);
        const dy = ty - rg.appliedY;
        if (Math.abs(dy) < 0.01) continue;
        changed = true;
        rg.appliedY = ty;
        for (let v = rg.startVert; v < rg.endVert; v++) arr[v * 3 + 1] += dy;
      }
      if (changed) {
        pos.needsUpdate = true;
        b.mesh.geometry.computeBoundingSphere();
      }
    }
  };

  return { group, resnapTerrain };
}
