/**
 * 真实比例房屋铺城：外观套件（judeanDwellingKit / judeanCompoundKit，D-346/347）只烘少量变体母版，
 * 几百上千栋房屋用 InstancedMesh 合批（逐实例旋转、缩放、色差、贴高程）。
 * 远景（LOD far）只画一张低模方块实例网格。
 * 远近统一上色（JOSHUA 2026-12-10「屏幕里看到的统一上色」）：低模方块与精模共用同一墙面材质，
 * 方块颜色 = 对应精模从斜上方看的面积加权平均色 × 同一逐栋色差，远近切换时只多细节、不跳颜色。
 */
import * as THREE from 'three';
import { applyWorldUv, mergeColored } from './anchoredBatch';
import type { HouseSlot } from './cityLayout';
import { emitVariant, VARIANTS, type Bucket, type VariantDef } from './houseVariants';
import type { TerrainGrid } from './terrainGrid';

function bakeVariant(v: VariantDef): Record<Bucket, THREE.BufferGeometry> {
  const lists: Record<Bucket, Array<{ geo: THREE.BufferGeometry; color: THREE.Color }>> = { stone: [], plaster: [], accent: [] };
  emitVariant(v, (b, w, h, d, x, y, z, col) => {
    const raw = new THREE.BoxGeometry(w, h, d);
    const g = raw.toNonIndexed();
    raw.dispose();
    g.translate(x, y, z);
    applyWorldUv(g, b === 'stone' ? 0.17 : 0.2);
    lists[b].push({ geo: g, color: col });
  });
  // 母版底面 = 护基下插后的最低点；y=0 是室内地坪
  return {
    stone: mergeColored(lists.stone),
    plaster: mergeColored(lists.plaster),
    accent: mergeColored(lists.accent),
  };
}

/** 精模从斜上方（地图常用俯角）看的面积加权平均顶点色：朝上的面权重大，立面次之，朝下的不算 */
function viewAverageColor(geos: THREE.BufferGeometry[]): THREE.Color {
  let r = 0, g = 0, b = 0, wsum = 0;
  const a = new THREE.Vector3(), bb = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const geo of geos) {
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    if (!pos || !col) continue;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      bb.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);
      n.subVectors(bb, a).cross(c.clone().sub(a));
      const area = n.length() / 2;
      if (area <= 0) continue;
      const ny = n.y / (area * 2);
      const w = area * Math.max(0, 0.35 + 0.65 * ny);
      if (w <= 0) continue;
      for (let k = 0; k < 3; k++) {
        r += col.getX(i + k) * w / 3;
        g += col.getY(i + k) * w / 3;
        b += col.getZ(i + k) * w / 3;
      }
      wsum += w;
    }
  }
  return wsum > 0 ? new THREE.Color(r / wsum, g / wsum, b / wsum) : new THREE.Color(1, 1, 1);
}

export interface HouseFieldHandle {
  near: THREE.Group;
  far: THREE.InstancedMesh;
  resnap: (t: TerrainGrid) => void;
  /** 只给镜头附近（半径内、最多 maxNear 栋）画精模，其余画低模；near=false 时全部低模 */
  focus: (near: boolean, cx: number, cz: number, radius: number, maxNear: number) => void;
  /** 当前精模栋数与顶点数 */
  nearStats: () => { houses: number; vertices: number };
  vertexCount: number;
  drawCalls: number;
}

export function buildHouseField(
  houses: HouseSlot[],
  mats: { stone: THREE.Material; plaster: THREE.Material; accent: THREE.Material },
): HouseFieldHandle {
  const near = new THREE.Group();
  near.name = 'real-jlm-houses-near';
  const tint = new THREE.Color();
  const tintOf = (s: number, out: THREE.Color) => {
    const k = 0.9 + ((s >> 3) % 17) / 100;
    return out.setRGB(k, k * (0.98 + ((s >> 5) % 5) / 100), k * (0.95 + ((s >> 7) % 7) / 100));
  };

  // 把每栋房分给同类变体（同类里按种子轮换）
  const byVariant: HouseSlot[][] = VARIANTS.map(() => []);
  for (const h of houses) {
    const cands = VARIANTS.map((v, i) => ({ v, i })).filter((c) => c.v.kind === h.kind);
    byVariant[cands[h.seed % cands.length].i].push(h);
  }

  const meshes: Array<{ mesh: THREE.InstancedMesh; slots: HouseSlot[]; v: VariantDef }> = [];
  let vertexCount = 0;
  const variantOf = new Map<HouseSlot, number>();
  const avgColor = VARIANTS.map(() => new THREE.Color(1, 1, 1));
  VARIANTS.forEach((v, vi) => {
    const slots = byVariant[vi];
    if (slots.length === 0) return;
    for (const h of slots) variantOf.set(h, vi);
    const geos = bakeVariant(v);
    avgColor[vi] = viewAverageColor(Object.values(geos));
    for (const b of ['stone', 'plaster', 'accent'] as Bucket[]) {
      const mesh = new THREE.InstancedMesh(geos[b], mats[b], slots.length);
      mesh.name = `real-jlm-house-${v.kind}-${vi}-${b}`;
      for (let i = 0; i < slots.length; i++) mesh.setColorAt(i, tintOf(slots[i].seed, tint));
      vertexCount += geos[b].getAttribute('position').count * slots.length;
      near.add(mesh);
      meshes.push({ mesh, slots, v });
    }
  });

  const farGeo = new THREE.BoxGeometry(1, 1, 1);
  farGeo.translate(0, 0.5, 0);
  // 墙面材质开了顶点色：方块顶点色全白，颜色全由逐栋 instanceColor 给
  farGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(farGeo.getAttribute('position').count * 3).fill(1), 3));
  const far = new THREE.InstancedMesh(farGeo, mats.stone, Math.max(1, houses.length));
  const farTone = new THREE.Color();
  far.name = 'real-jlm-houses-far';

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const baseOf = (t: TerrainGrid, h: HouseSlot) => t.footprint(h.x, h.z, Math.max(h.w, h.d) * 0.4).avg;
  // 每栋两套矩阵（精模 / 低模）先算好，focus 时只按下标搬运
  const nearMat = meshes.map((m) => new Float32Array(m.slots.length * 16));
  const farMtx = new Float32Array(houses.length * 16);
  const slotIndex = new Map<HouseSlot, number>();
  houses.forEach((h, i) => slotIndex.set(h, i));
  let isNearOn = false;
  let focusKey = '';
  let nearHouses = 0;
  let nearVerts = 0;
  const resnap = (t: TerrainGrid) => {
    meshes.forEach(({ slots, v }, mi) => {
      for (let i = 0; i < slots.length; i++) {
        const h = slots[i];
        q.setFromAxisAngle(up, h.rotY);
        p.set(h.x, baseOf(t, h), h.z);
        sc.set(h.w / v.w, 1, h.d / v.d);
        m4.compose(p, q, sc).toArray(nearMat[mi], i * 16);
      }
    });
    houses.forEach((h, i) => {
      q.setFromAxisAngle(up, h.rotY);
      p.set(h.x, baseOf(t, h) - 3, h.z);
      sc.set(h.w * 0.96, 3 + (h.kind === 'courtyard' ? 6.5 : 5.6), h.d * 0.96);
      m4.compose(p, q, sc).toArray(farMtx, i * 16);
    });
    focusKey = '';
    apply(lastFocus);
  };
  let lastFocus = { near: false, cx: 0, cz: 0, radius: 0, maxNear: 0 };
  const apply = (f: typeof lastFocus) => {
    const key = `${f.near}|${Math.round(f.cx / 40)}|${Math.round(f.cz / 40)}|${Math.round(f.radius / 40)}|${f.maxNear}`;
    if (key === focusKey) return;
    focusKey = key;
    isNearOn = f.near;
    const chosen = new Set<HouseSlot>();
    if (f.near) {
      const r2 = f.radius * f.radius;
      const cands = houses
        .map((h) => ({ h, d2: (h.x - f.cx) ** 2 + (h.z - f.cz) ** 2 }))
        .filter((c) => c.d2 < r2)
        .sort((a, b) => a.d2 - b.d2)
        .slice(0, f.maxNear);
      for (const c of cands) chosen.add(c.h);
    }
    nearHouses = chosen.size;
    nearVerts = 0;
    meshes.forEach(({ mesh, slots }, mi) => {
      const arr = mesh.instanceMatrix.array as Float32Array;
      let n = 0;
      for (let i = 0; i < slots.length; i++) {
        if (!chosen.has(slots[i])) continue;
        arr.set(nearMat[mi].subarray(i * 16, i * 16 + 16), n * 16);
        n++;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      nearVerts += n * mesh.geometry.getAttribute('position').count;
    });
    const farArr = far.instanceMatrix.array as Float32Array;
    let n = 0;
    for (const h of houses) {
      if (chosen.has(h)) continue;
      const i = slotIndex.get(h)!;
      farArr.set(farMtx.subarray(i * 16, i * 16 + 16), n * 16);
      far.setColorAt(n, farTone.copy(avgColor[variantOf.get(h) ?? 0]).multiply(tintOf(h.seed, tint)));
      n++;
    }
    far.count = n;
    far.instanceMatrix.needsUpdate = true;
    if (far.instanceColor) far.instanceColor.needsUpdate = true;
    far.computeBoundingSphere();
  };
  const focus: HouseFieldHandle['focus'] = (nearOn, cx, cz, radius, maxNear) => {
    lastFocus = { near: nearOn, cx, cz, radius, maxNear };
    apply(lastFocus);
  };
  void isNearOn;
  return { near, far, resnap, focus, nearStats: () => ({ houses: nearHouses, vertices: nearVerts }), vertexCount, drawCalls: meshes.length };
}
