/**
 * 安东尼亚堡（D-379，四步法第二批第二处）：尺寸与构件全部读视觉标准
 * `src/data/archaeology/visualSpecs/antonia_fortress.json`（约瑟夫《犹太战记》5.238–246 + 以色列博物馆模型照片），这里不写死数字。
 * 形制：四面营房翼楼围一个露天院子；四角方塔，东南角那座最高（俯瞰全殿）；墙头塔顶垛口；岩基贴光滑石板护坡；
 * 堡前一圈 3 肘矮墙；朝圣殿一面两道台阶下到西廊、北廊（徒 21:35）。
 * 本地坐标与 monuments.ts 的 place() 一致；东南角由方位角换算，不假设朝向。
 */
import type * as THREE from 'three';
import spec from '../../../../data/archaeology/visualSpecs/antonia_fortress.json';
import { bearingToRotY } from './geo';
import type { MonumentPalette } from './monuments';

type BoxFn = (bw: number, bh: number, bd: number, lx: number, ly: number, lz: number, col: THREE.Color, uv?: number, sink?: number) => void;

const C = Object.fromEntries(spec.components.map((c) => [c.id, c])) as unknown as Record<string, Record<string, number | string>>;
const cu = (n: number | string) => Number(n) * spec.cubitM;

/** 堡身（营房翼楼）高度，米；规划 her-antonia 的高度与它核对 */
export const ANTONIA_BODY_H = cu(C.curtain_walls.heightCubits);

/** 本地 (lx,lz) 在世界里朝东、朝南的分量（与 place() 同一套旋转） */
function worldDir(rotDeg: number, lx: number, lz: number): { east: number; south: number } {
  const r = bearingToRotY(rotDeg);
  return { east: lx * Math.cos(r) + lz * Math.sin(r), south: -lx * Math.sin(r) + lz * Math.cos(r) };
}

export interface AntoniaBuilt {
  built: Record<string, number>;
  /** 四角塔：本地中心与高度，门禁换算到世界核对哪座最高 */
  towers: Array<{ lx: number; lz: number; h: number }>;
  /** 台阶：本地中心 */
  stairs: Array<{ lx: number; lz: number }>;
}

export function buildAntonia(box: BoxFn, w: number, d: number, rotDeg: number, pal: MonumentPalette): AntoniaBuilt {
  const built: Record<string, number> = {};
  const add = (k: string, n = 1) => (built[k] = (built[k] ?? 0) + n);
  const H = ANTONIA_BODY_H;
  const short = Math.min(w, d);
  const wing = short * Number(C.open_court.wingRatio);
  const ts = short * Number(C.corner_towers.sizeRatio);

  // 岩基护坡：光滑石板，两级收分，往地里埋深，顺山势
  box(w + 6, 3, d + 6, 0, 1.5, 0, pal.linen, 0.1, 8);
  box(w + 3, 2.5, d + 3, 0, 3.6, 0, pal.linen, 0.1, 2);
  add('rock_facing');

  // 四面营房翼楼（外墙即堡墙），中间留露天院子
  box(w, H, wing, 0, H / 2, -d / 2 + wing / 2, pal.stone, 0.16, 5);
  box(w, H, wing, 0, H / 2, d / 2 - wing / 2, pal.stone, 0.16, 5);
  box(wing, H, d - wing * 2, -w / 2 + wing / 2, H / 2, 0, pal.stone, 0.16, 5);
  box(wing, H, d - wing * 2, w / 2 - wing / 2, H / 2, 0, pal.stone, 0.16, 5);
  add('curtain_walls', 4);
  // 院子地面（略高出岩基），营房朝院一侧的木檐
  box(w - wing * 2, 0.6, d - wing * 2, 0, 4.2, 0, pal.stoneShade, 0.16, 1);
  box(w - wing * 2 + 2, 0.5, d - wing * 2 + 2, 0, H - 0.25, 0, pal.cedar, 0.3);
  add('open_court');

  // 墙头垛口（外沿一圈）
  const merlon = (len: number, along: 'x' | 'z', off: number) => {
    const n = Math.max(2, Math.floor(len / 2.6));
    for (let i = 0; i < n; i++) {
      const s = -len / 2 + (len / n) * (i + 0.5);
      if (along === 'x') box(1.2, 1.2, 0.9, s, H + 0.6, off, pal.stoneShade, 0.3);
      else box(0.9, 1.2, 1.2, off, H + 0.6, s, pal.stoneShade, 0.3);
      add('crenellation');
    }
  };
  merlon(w - ts * 2, 'x', -d / 2 + 0.45);
  merlon(w - ts * 2, 'x', d / 2 - 0.45);
  merlon(d - ts * 2, 'z', -w / 2 + 0.45);
  merlon(d - ts * 2, 'z', w / 2 - 0.45);

  // 四角塔：东南角（世界坐标东 + 南最大）那座按 se_tower，其余按 corner_towers
  const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([ux, uz]) => ({
    lx: ux * (w / 2 - ts / 2),
    lz: uz * (d / 2 - ts / 2),
  }));
  const seScore = (c: { lx: number; lz: number }) => {
    const v = worldDir(rotDeg, c.lx, c.lz);
    return v.east + v.south;
  };
  const se = corners.reduce((a, b) => (seScore(b) > seScore(a) ? b : a));
  const towers: AntoniaBuilt['towers'] = [];
  for (const c of corners) {
    const th = c === se ? cu(C.se_tower.heightCubits) : cu(C.corner_towers.heightCubits);
    box(ts, th, ts, c.lx, th / 2, c.lz, pal.stone, 0.16, 6);
    box(ts + 1, 0.7, ts + 1, c.lx, th - 0.35, c.lz, pal.stoneShade, 0.2);
    for (const [mx, mz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      box(1.3, 1.4, 1.3, c.lx + mx * (ts / 2 - 0.6), th + 0.7, c.lz + mz * (ts / 2 - 0.6), pal.stoneShade, 0.3);
    }
    add('crenellation', 8);
    towers.push({ ...c, h: th });
    add(c === se ? 'se_tower' : 'corner_towers');
  }
  built.corner_towers = (built.corner_towers ?? 0) + (built.se_tower ?? 0); // 四角塔共 4 座，其中 1 座是东南高塔

  // 堡前 3 肘矮墙：岩基外一圈
  const lw = cu(C.outer_low_wall.heightCubits);
  const g = 6;
  box(w + g * 2, lw, 0.8, 0, lw / 2, -d / 2 - g, pal.stone, 0.2, 2);
  box(w + g * 2, lw, 0.8, 0, lw / 2, d / 2 + g, pal.stone, 0.2, 2);
  box(0.8, lw, d + g * 2, -w / 2 - g, lw / 2, 0, pal.stone, 0.2, 2);
  box(0.8, lw, d + g * 2, w / 2 + g, lw / 2, 0, pal.stone, 0.2, 2);
  add('outer_low_wall', 4);

  // 台阶：朝圣殿（世界南面）那条长边上，靠西一道（接西廊）、居中偏东一道（接北廊），从墙脚斜下
  const edges = [
    { lx: 0, lz: -d / 2, alongX: true },
    { lx: 0, lz: d / 2, alongX: true },
    { lx: -w / 2, lz: 0, alongX: false },
    { lx: w / 2, lz: 0, alongX: false },
  ];
  const south = edges.reduce((a, b) => (worldDir(rotDeg, b.lx, b.lz).south > worldDir(rotDeg, a.lx, a.lz).south ? b : a));
  const len = south.alongX ? w : d;
  const westSign = (() => {
    const p = south.alongX ? worldDir(rotDeg, 1, 0) : worldDir(rotDeg, 0, 1);
    return p.east > 0 ? -1 : 1; // 沿边的正方向若朝东，西端在负方向
  })();
  const stairs: AntoniaBuilt['stairs'] = [];
  const out = south.alongX ? Math.sign(south.lz) : Math.sign(south.lx);
  for (const t of [0.32, -0.05]) {
    const s = westSign * len * t;
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const sh = 4.5 - i * 0.5;
      const o = g + 1.5 + i * 1.1;
      const lx = south.alongX ? s : south.lx + out * o;
      const lz = south.alongX ? south.lz + out * o : s;
      box(south.alongX ? 5 : 1.1, sh, south.alongX ? 1.1 : 5, lx, sh / 2, lz, pal.stone, 0.2, 1);
    }
    stairs.push(south.alongX ? { lx: s, lz: south.lz + out * (g + 5) } : { lx: south.lx + out * (g + 5), lz: s });
    add('stairs_to_cloisters');
  }
  return { built, towers, stairs };
}
