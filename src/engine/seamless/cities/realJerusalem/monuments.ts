/**
 * 真实比例地标（D-355）：圣殿山平台（多边形挤出，四壁落到谷底）、圣殿、祭坛、王宫、堡垒、塔、柱廊、水池、泉。
 * 先用有体量和细节的程序化体块（真实尺寸），以后再细化。
 * 神学红线：约柜不在任何外观里（至圣所内不可见）；铜海只出现在第一圣殿期 plan（check:cities 校验 plan）。
 */
import * as THREE from 'three';
import { applyWorldUv, buildAnchoredBatch, worldBox, type AnchoredBatch, type AnchoredPart } from './anchoredBatch';
import type { LocalMonument } from './cityLayout';
import { bearingToRotY, pointInPolygon, polygonBounds, type XZ } from './geo';
import type { TerrainGrid } from './terrainGrid';
import { buildAntonia } from './antoniaFortress';
import { buildLargeStone, buildSteppedStructure, DAVID_VARIANTS } from './cityOfDavid';
import { buildSiloam, SILOAM_VARIANTS } from './siloamPool';
import { buildHerodPalace, buildHerodTower, PALACE_ID, PALACE_TOWER_IDS } from './herodPalace';
import { buildHerodAltar, buildHerodCourts, buildHerodSanctuary, HEROD_PORCH_RISE, HEROD_TERRACE_LIFT } from './herodCourts';
import { buildSanctuaryFillLight, type SanctuaryFillLight } from './sanctuaryFillLight';

export interface MonumentPalette {
  stone: THREE.Color;
  stoneShade: THREE.Color;
  /** 大卫城乱石（阶梯石结构、大石结构）：照片里偏灰，与凿石贴图相乘后贴近照片色（D-387） */
  rubble: THREE.Color;
  rubbleShade: THREE.Color;
  linen: THREE.Color;
  plaster: THREE.Color;
  gold: THREE.Color;
  bronze: THREE.Color;
  cedar: THREE.Color;
  deep: THREE.Color;
  water: THREE.Color;
}

type BaseFn = (t: TerrainGrid) => number;

/** 局部 (lx,lz) 绕中心旋转后的本地坐标 */
function place(m: LocalMonument, lx: number, lz: number): XZ {
  const r = bearingToRotY(m.src.rotDeg);
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [m.x + lx * c + lz * s, m.z - lx * s + lz * c];
}

function centroid(poly: XZ[]): XZ {
  let x = 0, z = 0;
  for (const p of poly) {
    x += p[0];
    z += p[1];
  }
  return [x / poly.length, z / poly.length];
}

export interface MonumentBuild {
  stone: AnchoredBatch;
  /** 金饰单独一批（D-386）：不吃凿石材质的整体自发光，否则金色被洗成灰白 */
  gold: AnchoredBatch | null;
  water: AnchoredBatch | null;
  /** 平台顶面（供人物 / 其他件落脚） */
  platformTopAt: (t: TerrainGrid, x: number, z: number) => number | null;
  /** 希律圣所正面弱补光（只在圣殿完好时有，D-381） */
  fillLight: SanctuaryFillLight | null;
}

export function buildMonuments(
  list: LocalMonument[],
  pal: MonumentPalette,
  stoneMat: THREE.Material,
  waterMat: THREE.Material,
  state: 'none' | 'building' | 'standing' | 'ruins' = 'standing',
  goldMat: THREE.Material | null = null,
  only: ((m: LocalMonument) => boolean) | null = null,
): MonumentBuild {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const parts: AnchoredPart[] = [];
  const water: AnchoredPart[] = [];
  const platforms = list.filter((m) => m.src.kind === 'temple_platform');
  // 平台顶面：取多边形内地形样本的第 97 百分位（≈ 磐石一带的山顶；80 百分位时山岩会从平台面上露出一大片橙色，D-368），南端低处由四壁补足；plan 的高度是谷底处墙高，不往上加
  const topCache = new WeakMap<LocalMonument, { v: number; ver: number }>();
  const platformTop = (t: TerrainGrid, m: LocalMonument): number => {
    const hit = topCache.get(m);
    if (hit && hit.ver === t.version) return hit.v;
    const b = polygonBounds(m.footprint);
    const hs: number[] = [];
    for (let x = b.minX; x <= b.maxX; x += 15) for (let z = b.minZ; z <= b.maxZ; z += 15) if (pointInPolygon(x, z, m.footprint)) hs.push(t.heightAt(x, z));
    hs.sort((a, c) => a - c);
    const v = (hs.length ? hs[Math.floor(hs.length * 0.97)] : t.heightAt(...centroid(m.footprint))) + 1;
    topCache.set(m, { v, ver: t.version });
    return v;
  };
  const rawTopAt = (t: TerrainGrid, x: number, z: number): number | null => {
    for (const p of platforms) if (pointInPolygon(x, z, p.footprint)) return platformTop(t, p);
    return null;
  };
  // 希律内院的以色列院 / 祭司院比妇女院高一层：坛、殿、人落脚都加这一层（base 在合批时才求值，循环里登记即可）
  const terraces: XZ[][] = [];
  const platformTopAt = (t: TerrainGrid, x: number, z: number): number | null => {
    const top = rawTopAt(t, x, z);
    if (top === null) return null;
    for (const poly of terraces) if (pointInPolygon(x, z, poly)) return top + HEROD_TERRACE_LIFT;
    return top;
  };
  const baseAt = (x: number, z: number): BaseFn => (t) => platformTopAt(t, x, z) ?? t.heightAt(x, z);
  let fillLight: SanctuaryFillLight | null = null;

  for (const m of list) {
    if (only && !only(m)) continue; // 调试出图（只显示圣殿）：平台仍参与落脚高度，只是不画
    const [w, d, h] = m.src.size;
    const rotY = bearingToRotY(m.src.rotDeg);
    const base = baseAt(m.x, m.z);
    // 废墟：高处构件（屋顶、门面、饰带）不画，墙体只剩三到七成残高；在建：圣殿只出地基与半人高墙基
    const ruinable = state === 'ruins' && !['temple_platform', 'pool', 'spring'].includes(m.src.kind);
    const building = state === 'building' && m.src.kind === 'temple_house';
    const box = (bw: number, bh: number, bd: number, lx: number, ly: number, lz: number, col: THREE.Color, uv = 0.16, sink?: number) => {
      const [x, z] = place(m, lx, lz);
      const bottom = ly - bh / 2;
      if ((ruinable || building) && bottom > Math.max(3, h * 0.25)) return;
      const k = building ? Math.min(1, 2.6 / bh) : ruinable ? 0.3 + rand() * 0.4 : 1;
      const nh = bh * k;
      parts.push({ geo: worldBox(bw, nh, bd, x, bottom + nh / 2, z, rotY, uv), color: ruinable ? pal.stoneShade : col, base, drapeSink: sink });
    };
    if (ruinable || building) {
      // 散落的石块（废墟）/ 堆料与香柏木架杆（在建）
      for (let i = 0; i < 14; i++) {
        const lx = (rand() - 0.5) * w * 1.3;
        const lz = (rand() - 0.5) * d * 1.3;
        const [x, z] = place(m, lx, lz);
        const s = 1 + rand() * 2.2;
        if (building && i % 2 === 0) {
          parts.push({ geo: worldBox(0.4, 9, 0.4, x, 4.5, z, rotY, 0.4), color: pal.cedar, base });
        } else {
          parts.push({ geo: worldBox(s * 1.4, s * 0.7, s, x, s * 0.35, z, rotY + rand(), 0.3), color: pal.stoneShade, base, drapeSink: 0.5 });
        }
      }
    }
    switch (m.src.kind) {
      case 'temple_platform':
        parts.push(...platformParts(m, pal, (t) => platformTop(t, m)));
        break;
      case 'temple_house': {
        if (h >= 30) {
          // 希律圣殿：全部读视觉标准（herodCourts.ts，D-370）
          buildHerodSanctuary(box, w, d, h, pal);
          if (state === 'standing') fillLight = buildSanctuaryFillLight(m, HEROD_PORCH_RISE, base);
          break;
        }
        // 长轴沿方位角，正面（门廊）朝方位角方向：本地 -z 端为门廊
        const sw = w * 0.66;
        box(w * 1.12, 2.2, d * 1.08, 0, 1.1, 0, pal.stoneShade, 0.16, 2);
        box(sw, h * 0.62, d * 0.78, 0, 2.2 + h * 0.31, d * 0.1, pal.linen);
        box(w * 0.94, h * 0.34, d * 0.6, 0, 2.2 + h * 0.17, d * 0.14, pal.stone);
        box(w, h, d * 0.18, 0, 2.2 + h * 0.5, -d * 0.4, pal.linen);
        box(w * 0.3, h * 0.55, 0.6, 0, 2.2 + h * 0.28, -d * 0.49 - 0.2, pal.deep);
        box(w * 1.02, 0.9, d * 0.2, 0, 2.2 + h + 0.45, -d * 0.4, pal.cedar, 0.3);
        // 所罗门圣殿：门廊前雅斤、波阿斯两根铜柱（王上 7:21）
        for (const side of [-1, 1]) {
          const [x, z] = place(m, side * w * 0.3, -d * 0.5 - 2.2);
          const g = new THREE.CylinderGeometry(0.9, 0.9, 9, 10).toNonIndexed();
          g.translate(x, 2.2 + 4.5, z);
          applyWorldUv(g, 0.3);
          parts.push({ geo: g, color: pal.bronze, base });
          box(2.4, 1.6, 2.4, side * w * 0.3, 2.2 + 9.8, -d * 0.5 - 2.2, pal.bronze, 0.3);
        }
        // 内院矮墙（三层凿石一层香柏木，王上 6:36）
        const cw = d * 2.2;
        const cd = d * 3.0;
        for (const [bw, bd, lx, lz] of [[cw, 1.6, 0, -cd * 0.4], [cw, 1.6, 0, cd * 0.6], [1.6, cd, -cw / 2, cd * 0.1], [1.6, cd, cw / 2, cd * 0.1]] as const) {
          box(bw, 2.6, bd, lx, 1.3, lz, pal.stone, 0.16, 1);
          box(bw, 0.5, bd, lx, 2.85, lz, pal.cedar, 0.3);
        }
        break;
      }
      case 'altar':
        if (m.src.id === 'her-altar') {
          buildHerodAltar(box, w, d, h, pal); // 坡道朝南、石坛角，读视觉标准（D-370）
          break;
        }
        box(w, h * 0.45, d, 0, h * 0.225, 0, pal.stoneShade, 0.25, 1.5);
        box(w * 0.78, h * 0.55, d * 0.78, 0, h * 0.45 + h * 0.275, 0, pal.stone, 0.25);
        box(w * 0.32, h * 0.6, d * 0.9, 0, h * 0.3, d * 0.9, pal.stone, 0.25, 1.5);
        for (const [ux, uz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
          box(0.9, 0.9, 0.9, ux * w * 0.36, h + 0.45, uz * d * 0.36, pal.bronze, 0.4);
        }
        break;
      case 'palace': {
        if (DAVID_VARIANTS[m.src.id] === 'large_stone_structure') {
          buildLargeStone(box, w, d, h, pal); // 读视觉标准（D-387）
          break;
        }
        if (m.src.id === PALACE_ID) {
          buildHerodPalace(box, w, d, pal); // 读视觉标准（D-395）
          break;
        }
        const ww = Math.min(14, w * 0.25);
        box(w, h, ww, 0, h / 2, -d / 2 + ww / 2, pal.plaster, 0.2, 3);
        box(w, h, ww, 0, h / 2, d / 2 - ww / 2, pal.plaster, 0.2, 3);
        box(ww, h, d - ww * 2, -w / 2 + ww / 2, h / 2, 0, pal.plaster, 0.2, 3);
        box(ww, h, d - ww * 2, w / 2 - ww / 2, h / 2, 0, pal.plaster, 0.2, 3);
        box(w - ww * 2, 0.6, d - ww * 2, 0, 0.3, 0, pal.stone, 0.16, 1);
        box(ww * 1.4, h * 1.45, ww * 1.4, w / 2 - ww * 0.7, h * 0.725, -d / 2 + ww * 0.7, pal.stone, 0.16, 3);
        box(w * 1.01, 0.8, ww * 1.05, 0, h + 0.4, -d / 2 + ww / 2, pal.cedar, 0.3);
        box(w * 1.01, 0.8, ww * 1.05, 0, h + 0.4, d / 2 - ww / 2, pal.cedar, 0.3);
        break;
      }
      case 'fortress': {
        if (m.src.id === 'her-antonia') {
          buildAntonia(box, w, d, m.src.rotDeg, pal); // 读视觉标准（D-379）
          break;
        }
        box(w, h * 0.75, d, 0, h * 0.375, 0, pal.stone, 0.16, 5);
        const tw = Math.min(w, d) * 0.3;
        for (const [ux, uz, k] of [[-1, -1, 1], [1, -1, 1], [1, 1, 1.25], [-1, 1, 1]] as const) {
          box(tw, h * k, tw, ux * (w / 2 - tw / 2), (h * k) / 2, uz * (d / 2 - tw / 2), pal.stoneShade, 0.16, 5);
        }
        break;
      }
      case 'tower':
        if (PALACE_TOWER_IDS.includes(m.src.id)) {
          buildHerodTower(box, m.src.id, w, pal); // 三塔分节堆叠，读视觉标准（D-395）
          break;
        }
        box(w, h, d, 0, h / 2, 0, pal.stone, 0.16, 6);
        box(w * 0.7, h * 0.18, d * 0.7, 0, h + h * 0.09, 0, pal.stoneShade, 0.2);
        for (const [ux, uz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) box(1.4, 1.6, 1.4, ux * (w / 2 - 0.7), h + 0.8, uz * (d / 2 - 0.7), pal.stoneShade, 0.3);
        break;
      case 'colonnade': {
        box(w, 1.4, d, 0, 0.7, 0, pal.stone, 0.16, 2);
        const n = Math.max(2, Math.floor(d / 5.5));
        for (const lx of [-w * 0.42, 0, w * 0.42]) {
          for (let i = 0; i < n; i++) box(1.3, h - 2.4, 1.3, lx, 1.4 + (h - 2.4) / 2, -d / 2 + (d / n) * (i + 0.5), pal.linen, 0.3);
        }
        // 檐口与屋面用米石色（对齐博物馆复原图，不出橙色长条）
        box(w * 1.04, 1.0, d * 1.01, 0, h - 0.5, 0, pal.stoneShade, 0.25);
        box(w * 0.7, 1.2, d * 0.98, 0, h + 0.6, 0, pal.linen, 0.25);
        break;
      }
      case 'pool':
      case 'spring': {
        const addWater = (pw: number, pd: number, lx: number, lz: number, y: number) => {
          const [x, z] = place(m, lx, lz);
          const g = new THREE.PlaneGeometry(pw, pd).toNonIndexed();
          g.rotateX(-Math.PI / 2);
          g.rotateY(rotY);
          g.translate(x, y, z);
          applyWorldUv(g, 0.1);
          water.push({ geo: g, color: pal.water, base });
        };
        if (SILOAM_VARIANTS[m.src.id]) {
          buildSiloam(box, addWater, w, d, SILOAM_VARIANTS[m.src.id], pal); // 读视觉标准（D-387），按时代分凿岩小池 / 大石阶池
          break;
        }
        const rim = m.src.kind === 'spring' ? 1.2 : 3;
        box(w, 1.4, rim, 0, 0.3, -d / 2 + rim / 2, pal.stone, 0.2, 2);
        box(w, 1.4, rim, 0, 0.3, d / 2 - rim / 2, pal.stone, 0.2, 2);
        box(rim, 1.4, d - rim * 2, -w / 2 + rim / 2, 0.3, 0, pal.stone, 0.2, 2);
        box(rim, 1.4, d - rim * 2, w / 2 - rim / 2, 0.3, 0, pal.stone, 0.2, 2);
        const [x, z] = place(m, 0, 0);
        const g = new THREE.PlaneGeometry(w - rim * 2, d - rim * 2).toNonIndexed();
        g.rotateX(-Math.PI / 2);
        g.rotateY(rotY);
        g.translate(x, -0.2, z);
        applyWorldUv(g, 0.1);
        water.push({ geo: g, color: pal.water, base });
        break;
      }
      default:
        if (m.src.id.includes('tunnel')) break; // 希西家水道在地下，不出地面
        if (m.src.id === 'her-inner-courts' && state !== 'ruins') {
          const courts = buildHerodCourts(m, pal, (t) => rawTopAt(t, m.x, m.z) ?? t.heightAt(m.x, m.z));
          parts.push(...courts.parts);
          terraces.push(courts.terrace);
          break;
        }
        if (m.src.id.includes('court')) {
          // 内院：一圈高墙 + 东面门楼（空心，不压圣殿）
          const t = 3;
          box(w, h, t, 0, h / 2, -d / 2, pal.stone, 0.16, 2);
          box(w, h, t, 0, h / 2, d / 2, pal.stone, 0.16, 2);
          box(t, h, d, -w / 2, h / 2, 0, pal.stone, 0.16, 2);
          box(t, h, d, w / 2, h / 2, 0, pal.stone, 0.16, 2);
          box(16, h + 6, 9, 0, (h + 6) / 2, -d / 2, pal.stoneShade, 0.16, 2);
          box(17, 1, 10, 0, h + 6.5, -d / 2, pal.gold, 0.3);
          break;
        }
        if (m.src.id.includes('golgotha')) {
          // 各各他：城外采石场里留下的一块岩丘
          const [x, z] = place(m, 0, 0);
          const g = new THREE.CylinderGeometry(w * 0.18, w * 0.62, h, 9).toNonIndexed();
          g.translate(x, h / 2, z);
          applyWorldUv(g, 0.2);
          parts.push({ geo: g, color: pal.deep, base, drapeSink: 3 });
          break;
        }
        if (DAVID_VARIANTS[m.src.id] === 'stepped_structure') {
          buildSteppedStructure(box, w, d, h, pal); // 阶梯石结构：退台 + 斜坡石衣，读视觉标准（D-387）
          break;
        }
        if (m.src.id.includes('sea')) {
        } else {
          // 其他石构（阶梯石结构、罗宾逊拱、威尔逊拱等）：三级收分体块
          box(w, h * 0.45, d, 0, h * 0.225, 0, pal.stoneShade, 0.16, 3);
          box(w * 0.82, h * 0.35, d * 0.82, 0, h * 0.45 + h * 0.175, 0, pal.stone, 0.16);
          box(w * 0.64, h * 0.2, d * 0.64, 0, h * 0.8 + h * 0.1, 0, pal.stone, 0.16);
        }
    }
  }
  const goldParts = goldMat ? parts.filter((p) => p.color === pal.gold) : [];
  const stoneParts = goldParts.length ? parts.filter((p) => p.color !== pal.gold) : parts;
  return {
    stone: buildAnchoredBatch(stoneParts, stoneMat, 'real-jlm-monuments'),
    gold: goldParts.length && goldMat ? buildAnchoredBatch(goldParts, goldMat, 'real-jlm-gold') : null,
    water: water.length ? buildAnchoredBatch(water, waterMat, 'real-jlm-water') : null,
    platformTopAt,
    fillLight,
  };
}

/** 平台：顶面三角化 + 四周墙面（底边贴谷底，顶边齐顶面）+ 顶缘压檐 */
function platformParts(m: LocalMonument, pal: MonumentPalette, top: BaseFn): AnchoredPart[] {
  const poly = m.footprint;
  const out: AnchoredPart[] = [];
  const base: BaseFn = (t) => top(t) - 1;
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const capRaw = new THREE.ShapeGeometry(shape);
  capRaw.rotateX(-Math.PI / 2);
  const cap = capRaw.toNonIndexed();
  capRaw.dispose();
  cap.translate(0, 1, 0);
  applyWorldUv(cap, 0.08);
  out.push({ geo: cap, color: pal.linen, base });
  const ring = new THREE.BufferGeometry();
  const verts: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    // 外法线朝外的四边形：a底 b底 b顶 / a底 b顶 a顶（多边形逆时针时朝外；双面材质兜底）
    verts.push(a[0], 0, a[1], b[0], 0, b[1], b[0], 1, b[1], a[0], 0, a[1], b[0], 1, b[1], a[0], 1, a[1]);
  }
  ring.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  ring.computeVertexNormals();
  applyWorldUv(ring, 0.12);
  out.push({ geo: ring, color: pal.stone, base, drapeSink: 3 });
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rotY = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    out.push({ geo: worldBox(len + 1.6, 1.4, 1.6, (a[0] + b[0]) / 2, 1.5, (a[1] + b[1]) / 2, rotY, 0.25), color: pal.stoneShade, base });
  }
  return out;
}
