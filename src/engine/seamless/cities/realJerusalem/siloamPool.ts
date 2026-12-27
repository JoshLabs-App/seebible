/**
 * 西罗亚池（D-387，四步法）：形制与数量全部读视觉标准 `src/data/archaeology/visualSpecs/siloam_pool.json`。
 * 两种形制按圣经时序：希西家 / 尼希米时代是水道出口的凿岩小池（outlet_pool，水道自希西家才有，王下 20:20）；
 * 希律时代是 2004 年发掘的第二圣殿期大石阶池（stepped_pool，北面三段各五级台阶、段间平台，西东南三面围沿）。
 * 所罗门时代没有西罗亚池，规划里也没有，本文件不管。
 * 本地坐标与 monuments.ts 的 place() 一致：北为 -z，东为 +x。
 */
import type * as THREE from 'three';
import spec from '../../../../data/archaeology/visualSpecs/siloam_pool.json';
import type { MonumentPalette } from './monuments';

type BoxFn = (bw: number, bh: number, bd: number, lx: number, ly: number, lz: number, col: THREE.Color, uv?: number, sink?: number) => void;
/** 水面：宽、深、中心本地坐标、高度 */
export type WaterFn = (pw: number, pd: number, lx: number, lz: number, y: number) => void;

export type SiloamVariant = 'outlet_pool' | 'stepped_pool';

const C = Object.fromEntries(spec.components.map((c) => [c.id, c])) as unknown as Record<string, Record<string, number | string>>;

/** 规划里哪些地标按西罗亚池标准建，及用哪种形制 */
export const SILOAM_VARIANTS = spec.monumentVariants as Record<string, SiloamVariant>;

export interface SiloamBuilt {
  built: Record<string, number>;
  /** 台阶与平台各级顶面高度（本地 y，由北往南降），门禁核对每级落差 */
  levels: number[];
  /** 台阶区南端离池北沿的距离，米 */
  stairDepth: number;
}

export function buildSiloam(box: BoxFn, water: WaterFn, w: number, d: number, variant: SiloamVariant, pal: MonumentPalette): SiloamBuilt {
  const built: Record<string, number> = {};
  const add = (k: string, n = 1) => (built[k] = (built[k] ?? 0) + n);
  const levels: number[] = [];
  const rim = variant === 'stepped_pool' ? 2.5 : 1.2;
  const rimH = 1.4;
  add('pool_basin');

  // 围沿：凿岩小池四面，大石阶池西东南三面（北面是台阶）
  const rimN = variant === 'outlet_pool';
  box(w, rimH, rim, 0, 0.3, d / 2 - rim / 2, pal.stone, 0.2, 2);
  box(rim, rimH, d - rim * (rimN ? 2 : 1), -w / 2 + rim / 2, 0.3, rimN ? 0 : -rim / 2, pal.stone, 0.2, 2);
  box(rim, rimH, d - rim * (rimN ? 2 : 1), w / 2 - rim / 2, 0.3, rimN ? 0 : -rim / 2, pal.stone, 0.2, 2);
  add('rim_walls', 3);
  if (rimN) {
    box(w, rimH, rim, 0, 0.3, -d / 2 + rim / 2, pal.stone, 0.2, 2);
    add('rim_walls');
  }

  let stairDepth = 0;
  if (variant === 'stepped_pool') {
    const flights = Number(C.stair_flights.count);
    const per = Number(C.stair_flights.stepsPerFlight);
    const rise = Number(C.stair_flights.stepRiseM);
    const tread = Number(C.stair_flights.stepTreadM);
    const land = Number(C.landings.widthM);
    const nLevels = flights * per + (flights - 1);
    // 由北往南：每段 per 级，段间一块平台；平台也算一级高差
    let z = -d / 2;
    let k = 0;
    const span = w - rim * 2;
    for (let f = 0; f < flights; f++) {
      for (let s = 0; s < per; s++) {
        const top = (nLevels - k) * rise;
        box(span, top + 0.5, tread, 0, (top - 0.5) / 2, z + tread / 2, pal.linen, 0.2, 3);
        levels.push(top);
        add('stair_steps');
        z += tread;
        k++;
      }
      add('stair_flights');
      if (f < flights - 1) {
        const top = (nLevels - k) * rise;
        box(span, top + 0.5, land, 0, (top - 0.5) / 2, z + land / 2, pal.linen, 0.2, 3);
        levels.push(top);
        z += land;
        k++;
        add('landings');
      }
    }
    stairDepth = z + d / 2;
    water(w - rim * 2, d / 2 - rim - z, 0, (z + d / 2 - rim) / 2, 0.15);
    // 供水口：西沿近北端，凿岩口向池内
    box(1.6, Number(C.tunnel_mouth.heightM), 1.6, -w / 2 + rim + 0.8, Number(C.tunnel_mouth.heightM) / 2, z + 2, pal.deep, 0.3, 1);
  } else {
    water(w - rim * 2, d - rim * 2, 0, 0, -0.2);
    // 供水口：北沿正中，水道出口
    box(1.6, Number(C.tunnel_mouth.heightM), rim + 0.6, 0, Number(C.tunnel_mouth.heightM) / 2, -d / 2 + rim / 2 - 0.3, pal.deep, 0.3, 1);
  }
  add('tunnel_mouth');
  add('water_surface');
  return { built, levels, stairDepth };
}
