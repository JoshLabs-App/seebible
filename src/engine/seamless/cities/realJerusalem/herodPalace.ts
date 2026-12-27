/**
 * 希律王宫与三塔（D-395，四步法第三批）：尺寸与分层全部读视觉标准
 * `src/data/archaeology/visualSpecs/herod_palace.json`（约瑟夫《犹太战记》5.4.3 至 5.4.4），这里不写死数字。
 * 王宫：30 肘外墙围一个大院，墙上等距小塔，院内两座大厅、两排柱廊、水池与林园。
 * 三塔：希皮克、法萨兹、米利暗尼，各自按「实心塔基 + 上层」分节堆叠，通高等于约瑟夫给的肘数。
 * 本地坐标与 monuments.ts 的 place() 一致；原点在体块中心，北为 -z。只在希律时代规划里出现。
 */
import type * as THREE from 'three';
import spec from '../../../../data/archaeology/visualSpecs/herod_palace.json';
import type { MonumentPalette } from './monuments';

type BoxFn = (bw: number, bh: number, bd: number, lx: number, ly: number, lz: number, col: THREE.Color, uv?: number, sink?: number) => void;

const C = Object.fromEntries(spec.components.map((c) => [c.id, c])) as unknown as Record<string, Record<string, any>>;
const cu = (n: number | string) => Number(n) * spec.cubitM;

/** 王宫外墙高，米；规划 her-palace 的高度与它核对 */
export const PALACE_WALL_H = cu(C.palace_wall.heightCubits);

/** 规划里哪些地标按这份标准建 */
export const PALACE_ID: string = spec.monumentIds.palace;
export const PALACE_TOWER_IDS: string[] = spec.monumentIds.towers;

export interface PalaceBuilt {
  built: Record<string, number>;
  /** 墙上小塔：本地中心与通高，门禁核对等距与高度 */
  wallTowers: Array<{ lx: number; lz: number; h: number; side: 'n' | 's' | 'w' | 'e' }>;
  /** 两座大厅的本地中心、宽、深、高 */
  halls: Array<{ lx: number; lz: number; w: number; d: number; h: number }>;
}

export function buildHerodPalace(box: BoxFn, w: number, d: number, pal: MonumentPalette): PalaceBuilt {
  const built: Record<string, number> = {};
  const add = (k: string, n = 1) => (built[k] = (built[k] ?? 0) + n);
  const H = PALACE_WALL_H;
  const t = Number(C.palace_wall.thicknessM);

  // 外墙四面（贴边，院子在里面露天）
  box(w, H, t, 0, H / 2, -d / 2 + t / 2, pal.stone, 0.16, 3);
  box(w, H, t, 0, H / 2, d / 2 - t / 2, pal.stone, 0.16, 3);
  box(t, H, d - t * 2, -w / 2 + t / 2, H / 2, 0, pal.stone, 0.16, 3);
  box(t, H, d - t * 2, w / 2 - t / 2, H / 2, 0, pal.stone, 0.16, 3);
  add('palace_wall', 4);
  // 院子地面
  box(w - t * 2, 0.5, d - t * 2, 0, 0.25, 0, pal.linen, 0.16, 1);

  // 墙上等距小塔：每边按间距均分，四角各一座并入两边，不重复
  const sp = Number(C.wall_towers.spacingM);
  const tw = Number(C.wall_towers.widthM);
  const th = cu(C.wall_towers.totalHeightCubits);
  const wallTowers: PalaceBuilt['wallTowers'] = [];
  const tower = (lx: number, lz: number, side: 'n' | 's' | 'w' | 'e') => {
    box(tw, th, tw, lx, th / 2, lz, pal.stone, 0.16, 3);
    box(tw + 0.8, 0.5, tw + 0.8, lx, th - 0.25, lz, pal.stoneShade, 0.2);
    wallTowers.push({ lx, lz, h: th, side });
    add('wall_towers');
  };
  const along = (len: number) => {
    const n = Math.max(1, Math.round(len / sp));
    const step = len / n;
    return Array.from({ length: n + 1 }, (_, i) => -len / 2 + step * i);
  };
  const cx = w / 2 - tw / 2;
  const cz = d / 2 - tw / 2;
  // 长边（南北走向的东西两墙）含两端角塔，短边只补中间的塔
  for (const s of [-1, 1]) {
    for (const z of along(d - tw)) tower(s * cx, Math.max(-cz, Math.min(cz, z)), s < 0 ? 'w' : 'e');
    const xs = along(w - tw).slice(1, -1);
    for (const x of xs) tower(x, s * cz, s < 0 ? 'n' : 's');
  }

  // 两座大厅：沿南北轴排开，宽为院宽 0.6，北厅偏北、南厅偏南，中间留林园
  const hw = (w - t * 2) * Number(C.great_halls.widthRatio);
  const hd = Number(C.great_halls.depthM);
  const hh = cu(C.great_halls.heightCubits);
  const halls: PalaceBuilt['halls'] = [];
  for (const lz of [-d * 0.12, d * 0.3]) {
    box(hw, hh, hd, 0, hh / 2, lz, pal.stone, 0.16, 2);
    box(hw + 1.2, 0.8, hd + 1.2, 0, hh + 0.4, lz, pal.stoneShade, 0.25);
    box(hw * 0.7, 0.6, hd * 0.85, 0, hh + 1.1, lz, pal.cedar, 0.3);
    halls.push({ lx: 0, lz, w: hw, d: hd, h: hh });
    add('great_halls');
  }

  // 两排柱廊：贴东西内壁，柱距按标准
  const csp = Number(C.colonnades.columnSpacingM);
  const ch = cu(C.colonnades.columnHeightCubits);
  const len = d - t * 2 - 30;
  const nCol = Math.max(2, Math.floor(len / csp));
  for (const side of [-1, 1]) {
    const lx = side * (w / 2 - t - 3);
    for (let i = 0; i < nCol; i++) box(1.1, ch, 1.1, lx, ch / 2, -len / 2 + (len / nCol) * (i + 0.5), pal.linen, 0.3);
    box(2.6, 0.7, len, lx, ch + 0.35, 0, pal.stoneShade, 0.25);
    add('colonnades');
  }

  // 水池（水色浅板）与林园（深色低体块）：放在两厅之间与南北端空地，不压厅
  const [pw, pd] = C.ponds.sizeM as number[];
  for (const [lx, lz] of [[-w * 0.2, d * 0.09], [w * 0.2, d * 0.09]] as const) {
    box(pw, 0.4, pd, lx, 0.55, lz, pal.water, 0.1);
    box(pw + 2, 0.7, pd + 2, lx, 0.35, lz, pal.stoneShade, 0.2);
    add('ponds');
  }
  const [gw, gd, gh] = C.groves.sizeM as number[];
  const gx = w * 0.36; // 在大厅边缘之外、柱廊之内，也让开水池
  const gz = [-d * 0.36, d * 0.09, d * 0.42];
  for (const z of gz) {
    for (const s of [-1, 1]) {
      box(gw, gh, gd, s * gx, gh / 2, z, pal.deep, 0.4);
      add('groves');
    }
  }
  return { built, wallTowers, halls };
}

export interface TowerBuilt {
  built: Record<string, number>;
  /** 每一节：起止高与宽，门禁核对分层与通高 */
  sections: Array<{ id: string; bottom: number; top: number; width: number }>;
  top: number;
}

/** 三塔：按标准 sections 自下而上堆叠；w 为规划塔宽（等于标准肘数换算） */
export function buildHerodTower(box: BoxFn, id: string, w: number, pal: MonumentPalette): TowerBuilt {
  const def = spec.components.find((c: any) => c.monumentId === id) as any;
  const built: Record<string, number> = {};
  const sections: TowerBuilt['sections'] = [];
  if (!def) return { built, sections, top: 0 };
  let y = 0;
  for (const s of def.sections) {
    const h = cu(s.heightCubits);
    const sw = w * s.widthRatio;
    box(sw, h, sw, 0, y + h / 2, 0, pal.stone, 0.16, s.id === 'solid_base' ? 6 : undefined);
    if (s.id === 'cloister') {
      // 回廊垛墙：沿回廊顶一圈薄板
      box(sw + 0.6, 0.6, sw + 0.6, 0, y + h - 0.3, 0, pal.stoneShade, 0.2);
    }
    if (s.id === 'battlement_turrets' || s.id === 'inner_tower' || s.id === 'upper_house') {
      // 顶部垛口 / 角楼：四角四块，压在节顶之下，不超出标准通高
      const m = Math.min(1.2, sw * 0.12);
      for (const [ux, uz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        box(m, Math.min(h * 0.3, 1.0), m, ux * (sw / 2 - m / 2), y + h - Math.min(h * 0.3, 1.0) / 2, uz * (sw / 2 - m / 2), pal.stoneShade, 0.3);
      }
    }
    sections.push({ id: s.id, bottom: y, top: y + h, width: sw });
    built[s.id] = (built[s.id] ?? 0) + 1;
    y += h;
  }
  return { built, sections, top: y };
}
