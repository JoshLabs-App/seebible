/**
 * 希律圣殿内院与圣所（D-368 / D-370）：尺寸、数量、材质全部读视觉标准
 * `src/data/archaeology/visualSpecs/herod_temple.json`（照片转数据），这里不写死数字。
 * 东端妇女院（柱廊、四角无顶小院、东门与南北门）；十五级半圆台阶上到尼迦挪铜门；
 * 抬高的以色列院 / 祭司院（南北各三门、四角塔楼）；圣所前宽后窄、正面金饰、十二级殿前台阶。
 * 每个函数都返回 built（构件 id 到实际建了几个），`check:visual-spec` 拿它和标准逐项对。
 * 本地坐标：-z 朝方位角方向（东），与 monuments.ts 的 place() 一致。
 */
import * as THREE from 'three';
import spec from '../../../../data/archaeology/visualSpecs/herod_temple.json';
import { applyWorldUv, worldBox, type AnchoredPart } from './anchoredBatch';
import type { LocalMonument } from './cityLayout';
import { bearingToRotY, type XZ } from './geo';
import type { MonumentPalette } from './monuments';
import type { TerrainGrid } from './terrainGrid';

type Comp = {
  id: string;
  lengthCubits?: number;
  side?: string;
  count?: number;
  countPerSide?: number;
  sizeCubits?: number[];
  riseCubits?: number;
  riseCubitsEach?: number;
  widthCubits?: number;
  heightCubits?: number;
  material?: string;
  columnHeightM?: number;
  columnSpacingM?: number;
  insetM?: number;
  roofDepthM?: number;
  gateGapM?: number;
};
const C = Object.fromEntries((spec.components as Comp[]).map((c) => [c.id, c])) as Record<string, Comp>;
const CU = spec.cubitM;

/** 上层院子比妇女院高出的米数（15 级 × 半肘） */
export const HEROD_TERRACE_LIFT = (C.upper_court_lift.riseCubits ?? 7.5) * CU;
/** 殿前台阶总高（12 级 × 半肘），即圣所台基高 */
export const HEROD_PORCH_RISE = (C.porch_steps.count ?? 12) * (C.porch_steps.riseCubitsEach ?? 0.5) * CU;

export type BuiltCounts = Record<string, number>;
export type BoxFn = (bw: number, bh: number, bd: number, lx: number, ly: number, lz: number, col: THREE.Color, uv?: number, sink?: number) => void;

const matColor = (pal: MonumentPalette, material: string | undefined) => (material === 'bronze' ? pal.bronze : pal.gold);

export interface HerodCourtsBuild {
  parts: AnchoredPart[];
  /** 抬高的以色列院 / 祭司院范围（世界 XZ 多边形），落脚高度要加 HEROD_TERRACE_LIFT */
  terrace: XZ[];
  built: BuiltCounts;
}

export function buildHerodCourts(m: LocalMonument, pal: MonumentPalette, base: (t: TerrainGrid) => number): HerodCourtsBuild {
  const [w, d, h] = m.src.size;
  const rotY = bearingToRotY(m.src.rotDeg);
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const place = (lx: number, lz: number): XZ => [m.x + lx * c + lz * s, m.z - lx * s + lz * c];
  const parts: AnchoredPart[] = [];
  const built: BuiltCounts = {};
  const mark = (id: string, n = 1) => {
    built[id] = (built[id] ?? 0) + n;
  };
  const box: BoxFn = (bw, bh, bd, lx, ly, lz, col, uv = 0.16, sink) => {
    const [x, z] = place(lx, lz);
    parts.push({ geo: worldBox(bw, bh, bd, x, ly, z, rotY, uv), color: col, base, drapeSink: sink });
  };
  const halfStep = (r: number, hh: number, lz: number, col: THREE.Color) => {
    // 半圆台阶：圆弧朝东（-z），平边贴尼迦挪门
    const g = new THREE.CylinderGeometry(r, r, hh, 28, 1, false, Math.PI / 2, Math.PI).toNonIndexed();
    g.translate(0, hh / 2, lz);
    g.rotateY(rotY);
    g.translate(m.x, 0, m.z);
    applyWorldUv(g, 0.2);
    parts.push({ geo: g, color: col, base });
  };
  const merlons = (x0: number, z0: number, x1: number, z1: number, y: number) => {
    const n = Math.max(2, Math.floor(Math.hypot(x1 - x0, z1 - z0) / 3.2));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      box(1.4, 1.1, 1.4, x0 + (x1 - x0) * t, y + 0.55, z0 + (z1 - z0) * t, pal.stone, 0.3);
    }
    mark('court_crenellation', n);
  };
  // 门楼：石墙石顶（顶缘垛口），金属只在门扇和门楣上（D-370 对拍发现屋顶被整片涂成金 / 铜色）
  const gateHouse = (lx: number, lz: number, alongX: boolean, gw: number, gh: number, door: THREE.Color, doorOut: number, id: string) => {
    box(alongX ? gw : 9, gh, alongX ? 9 : gw, lx, gh / 2, lz, pal.stoneShade, 0.16, 2);
    box(alongX ? gw + 1 : 10, 0.9, alongX ? 10 : gw + 1, lx, gh + 0.45, lz, pal.stone, 0.2);
    const ox = alongX ? 0 : doorOut;
    const oz = alongX ? doorOut : 0;
    box(alongX ? 6 : 0.4, gh * 0.55, alongX ? 0.4 : 6, lx + ox, gh * 0.28, lz + oz, door, 0.3);
    box(alongX ? 8 : 0.5, 0.9, alongX ? 0.5 : 8, lx + ox * 1.02, gh * 0.6, lz + oz * 1.02, door, 0.3);
    for (const e of [-1, 1]) {
      const ex = alongX ? e * (gw / 2 - 0.7) : 0;
      const ez = alongX ? 0 : e * (gw / 2 - 0.7);
      box(1.2, 1.2, 1.2, lx + ex + ox * 0.9, gh + 1.5, lz + ez + oz * 0.9, pal.stone, 0.3);
    }
    mark(id);
  };

  const k = d / 322;
  const T = 3;
  const L = HEROD_TERRACE_LIFT;
  const womenLen = (C.women_court.sizeCubits?.[1] ?? 135) * k;
  const zE = -d / 2;
  const zN = zE + womenLen;
  const zW = d / 2;
  const hw = w / 2;
  const gw = 16;
  const gold = pal.gold;

  // 1. 外墙四面 + 垛口
  box(w, h, T, 0, h / 2, zE, pal.stone, 0.16, 2);
  box(w, h, T, 0, h / 2, zW, pal.stone, 0.16, 2);
  box(T, h, d, -hw, h / 2, 0, pal.stone, 0.16, 2);
  box(T, h, d, hw, h / 2, 0, pal.stone, 0.16, 2);
  merlons(-hw, zE - 1, hw, zE - 1, h);
  merlons(-hw, zW + 1, hw, zW + 1, h);
  merlons(-hw - 1, zE, -hw - 1, zW, h);
  merlons(hw + 1, zE, hw + 1, zW, h);

  // 2. 抬高的以色列院 / 祭司院
  box(w - T, L, zW - zN - T / 2, 0, L / 2, (zN + zW) / 2, pal.linen, 0.12, 1);
  mark('upper_court_lift');

  // 3. 尼迦挪墙 + 尼迦挪门（材质读标准：铜）+ 半圆台阶
  for (const side of [-1, 1]) box(hw - gw / 2, h, T, side * (gw / 2 + (hw - gw / 2) / 2), h / 2, zN, pal.stone, 0.16, 2);
  merlons(-hw, zN, -gw / 2, zN, h);
  merlons(gw / 2, zN, hw, zN, h);
  gateHouse(0, zN, true, gw, h + 4, matColor(pal, C.nicanor_gate.material), -4.2, 'nicanor_gate');
  const steps = C.semicircle_steps.count ?? 15;
  for (let i = 0; i < steps; i++) halfStep(12 - i * (7.5 / steps), (L * (i + 1)) / steps, zN - 4, i % 2 ? pal.linen : pal.stone);
  mark('semicircle_steps', steps);

  // 4. 妇女院：两侧与东面柱廊
  const colH = 7;
  const porch = (x0: number, z0: number, x1: number, z1: number, inward: [number, number]) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.floor(len / 4.2));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      box(0.9, colH, 0.9, x0 + (x1 - x0) * t + inward[0] * 4, colH / 2, z0 + (z1 - z0) * t + inward[1] * 4, pal.linen, 0.3);
    }
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    box(along ? len : 5, 0.7, along ? 5 : len, (x0 + x1) / 2 + inward[0] * 2.2, colH + 0.35, (z0 + z1) / 2 + inward[1] * 2.2, pal.stoneShade, 0.25);
  };
  const ch = (C.women_court_corner_chambers.sizeCubits?.[0] ?? 40) * k;
  const zMid = (zE + zN) / 2;
  porch(-hw + T / 2, zE + ch, -hw + T / 2, zN - ch, [1, 0]);
  porch(hw - T / 2, zE + ch, hw - T / 2, zN - ch, [-1, 0]);
  porch(-hw + ch, zE + T / 2, -gw / 2 - 1, zE + T / 2, [0, 1]);
  porch(gw / 2 + 1, zE + T / 2, hw - ch, zE + T / 2, [0, 1]);
  mark('women_court_colonnades', 3);
  // 四角无顶小院（40 肘见方，矮墙围合、不加顶）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (hw - ch / 2);
      const cz = sz < 0 ? zE + ch / 2 : zN - ch / 2;
      box(ch, 5, 1.2, cx, 2.5, cz - sz * (ch / 2), pal.stoneShade, 0.16, 1);
      box(1.2, 5, ch, cx - sx * (ch / 2), 2.5, cz, pal.stoneShade, 0.16, 1);
      mark('women_court_corner_chambers');
    }
  }

  // 5. 妇女院东门（材质读标准：金）+ 门前三级台阶；南北二门
  gateHouse(0, zE, true, gw, h + 6, matColor(pal, C.beautiful_gate.material), -4.7, 'beautiful_gate');
  for (let i = 0; i < 3; i++) box(14 + i * 2, 1.5 - i * 0.5, 2, 0, (1.5 - i * 0.5) / 2, zE - 5.8 - i * 2, pal.linen, 0.2, 1);
  for (const sx of [-1, 1]) gateHouse(sx * hw, zMid, false, 12, h + 3, gold, sx * 4.7, 'women_court_side_gates');

  // 6. 上层院子：四角塔楼 + 南北各若干门（数量读标准）
  for (const sx of [-1, 1]) {
    for (const zc of [zN, zW]) {
      box(8, h + 6, 8, sx * hw, (h + 6) / 2, zc, pal.stoneShade, 0.16, 2);
      merlons(sx * hw - 3.5, zc - 3.5, sx * hw + 3.5, zc - 3.5, h + 6);
      mark('upper_court_corner_towers');
    }
    const per = C.upper_court_gates.countPerSide ?? 3;
    for (let i = 0; i < per; i++) gateHouse(sx * hw, zN + ((zW - zN) * (i + 1)) / (per + 1), false, 10, h + 3, gold, sx * 4.7, 'upper_court_gates');
  }

  // 7. 上层院子南北两侧柱廊（D-386）：柱落在抬高的院面上，避开三座门楼
  const uc = C.upper_court_colonnades;
  const ucH = uc.columnHeightM ?? 7;
  const ucInset = uc.insetM ?? 4;
  const ucGap = uc.gateGapM ?? 7;
  const gateZs = Array.from({ length: C.upper_court_gates.countPerSide ?? 3 }, (_, i) => zN + ((zW - zN) * (i + 1)) / ((C.upper_court_gates.countPerSide ?? 3) + 1));
  const ucZ0 = zN + 6;
  const ucZ1 = zW - 6;
  const ucN = Math.max(2, Math.floor((ucZ1 - ucZ0) / (uc.columnSpacingM ?? 4.2)));
  for (const sx of [-1, 1]) {
    let first = ucZ1;
    let last = ucZ0;
    for (let i = 0; i < ucN; i++) {
      const lz = ucZ0 + ((ucZ1 - ucZ0) * (i + 0.5)) / ucN;
      if (gateZs.some((g) => Math.abs(lz - g) < ucGap)) continue;
      box(0.9, ucH, 0.9, sx * (hw - T / 2 - ucInset), L + ucH / 2, lz, pal.linen, 0.3);
      first = Math.min(first, lz);
      last = Math.max(last, lz);
    }
    // 廊顶横梁：柱列首尾之间一整条，门楼处留空靠柱列断开
    box(uc.roofDepthM ?? 5, 0.7, last - first + 1.8, sx * (hw - T / 2 - ucInset + (uc.roofDepthM ?? 5) / 2 - 0.6), L + ucH + 0.35, (first + last) / 2, pal.stoneShade, 0.25);
    mark('upper_court_colonnades');
  }

  const terrace: XZ[] = [place(-hw, zN), place(hw, zN), place(hw, zW), place(-hw, zW)];
  return { parts, terrace, built };
}

/** 希律圣所：前宽后窄、台基 = 十二级殿前台阶高、正面金门与金饰、屋顶金尖钉。box 由调用方给（含废墟 / 在建处理）。 */
export function buildHerodSanctuary(box: BoxFn, w: number, d: number, h: number, pal: MonumentPalette): BuiltCounts {
  const built: BuiltCounts = {};
  const mark = (id: string, n = 1) => {
    built[id] = (built[id] ?? 0) + n;
  };
  const pl = HEROD_PORCH_RISE;
  const sw = w * ((C.sanctuary_rear.widthCubits ?? 70) / (C.sanctuary_facade.widthCubits ?? 100));
  const gold = matColor(pal, C.facade_gold.material);
  box(w * 1.12, pl, d * 1.08, 0, pl / 2, 0, pal.stoneShade, 0.16, 2);
  box(sw, h * 0.62, d * 0.78, 0, pl + h * 0.31, d * 0.1, pal.linen);
  box(w * 0.94, h * 0.34, d * 0.6, 0, pl + h * 0.17, d * 0.14, pal.stone);
  mark('sanctuary_rear');
  box(w, h, d * 0.18, 0, pl + h * 0.5, -d * 0.4, pal.linen);
  mark('sanctuary_facade');
  // 正面：金门、金饰带、四柱金柱头、檐口金带
  box(w * 0.3, h * 0.55, 0.6, 0, pl + h * 0.28, -d * 0.49 - 0.2, gold);
  box(w * 1.02, 0.9, d * 0.2, 0, pl + h + 0.45, -d * 0.4, gold, 0.3);
  box(w * 0.5, h * 0.08, 0.5, 0, pl + h * 0.8, -d * 0.49 - 0.3, gold, 0.3);
  for (const kx of [-0.4, -0.22, 0.22, 0.4]) {
    box(1.6, h * 0.72, 1.6, w * kx, pl + h * 0.36, -d * 0.49 - 0.9, pal.linen, 0.3);
    box(2.2, 1.4, 2.2, w * kx, pl + h * 0.72 + 0.7, -d * 0.49 - 0.9, gold, 0.3);
  }
  mark('facade_gold');
  // 屋顶金尖钉：正面顶缘 + 后部两端
  const spikes = Math.max(6, Math.round(w / 3));
  for (let i = 0; i < spikes; i++) box(0.7, 1.4, 0.7, -w / 2 + (w / spikes) * (i + 0.5), pl + h + 1.6, -d * 0.49, gold, 0.3);
  const backSpikes = Math.max(4, Math.round(sw / 3));
  for (let i = 0; i < backSpikes; i++) {
    const lx = -sw / 2 + (sw / backSpikes) * (i + 0.5);
    for (const lz of [-d * 0.29, d * 0.49]) box(0.7, 1.2, 0.7, lx, pl + h * 0.62 + 0.6, lz, gold, 0.3);
  }
  mark('raven_repeller', spikes + backSpikes * 2);
  // 殿前台阶：级数与每级高度读标准
  const n = C.porch_steps.count ?? 12;
  const rise = pl / n;
  const tread = (C.porch_steps as Comp & { treadCubitsEach?: number }).treadCubitsEach ?? 1;
  const td = tread * CU;
  for (let i = 0; i < n; i++) {
    const hh = pl - i * rise;
    box(w * 0.6, hh, td, 0, hh / 2, -d * 0.5 - 1.6 - td / 2 - i * td, pal.linen, 0.2);
  }
  mark('porch_steps', n);
  return built;
}

/** 希律燔祭坛：坡道方向与尺寸读标准（《米多》3:3 在南面，32×16 肘），坛角为石。本地 +x = 南（方位角 90° 时）。 */
export function buildHerodAltar(box: BoxFn, w: number, d: number, h: number, pal: MonumentPalette): BuiltCounts {
  const built: BuiltCounts = {};
  box(w, h * 0.45, d, 0, h * 0.225, 0, pal.stoneShade, 0.25, 1.5);
  box(w * 0.78, h * 0.55, d * 0.78, 0, h * 0.45 + h * 0.275, 0, pal.stone, 0.25);
  const r = C.altar_ramp;
  const rl = (r.lengthCubits ?? 32) * CU;
  const rw = (r.widthCubits ?? 16) * CU;
  const side = r.side === 'north' ? -1 : 1;
  // 坡道：从坛顶斜下到地面，用三段收分的台体近似
  for (let i = 0; i < 3; i++) {
    const seg = rl / 3;
    const hh = h * (1 - i / 3) * 0.95;
    box(seg, hh, rw, side * (w / 2 + seg * (i + 0.5)), hh / 2, 0, pal.stone, 0.25, 1.5);
  }
  built.altar_ramp = 1;
  const horns = C.altar_horns.count ?? 4;
  for (const [ux, uz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].slice(0, horns)) box(0.9, 0.9, 0.9, ux * w * 0.36, h + 0.45, uz * d * 0.36, C.altar_horns.material === 'stone' ? pal.stone : pal.bronze, 0.4);
  built.altar_horns = horns;
  return built;
}
