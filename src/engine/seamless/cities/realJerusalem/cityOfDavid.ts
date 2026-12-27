/**
 * 大卫城东坡两件石构（D-387，四步法）：阶梯石结构与大石结构，全部读视觉标准
 * `src/data/archaeology/visualSpecs/city_of_david.json`（Kenyon、Shiloh、E. Mazar 发掘 + 参考照片 city_of_david_ridge-2）。
 * 阶梯石结构：东坡下段退台石座，上段斜坡石衣，顶部平台；大石结构：四面厚墙围成的方形建筑，室内一整块地面。
 * 本地坐标与 monuments.ts 的 place() 一致：东为 +x（坡向汲沦谷下降），北为 -z。
 */
import type * as THREE from 'three';
import spec from '../../../../data/archaeology/visualSpecs/city_of_david.json';
import type { MonumentPalette } from './monuments';

type BoxFn = (bw: number, bh: number, bd: number, lx: number, ly: number, lz: number, col: THREE.Color, uv?: number, sink?: number) => void;

const C = Object.fromEntries(spec.components.map((c) => [c.id, c])) as unknown as Record<string, Record<string, number | string | number[]>>;
const num = (id: string, k: string) => Number(C[id][k]);

/** 规划里哪些地标按大卫城标准建 */
export const DAVID_VARIANTS = spec.monumentVariants as Record<string, 'stepped_structure' | 'large_stone_structure'>;

/** 斜坡石衣用几层薄板近似斜面 */
export const GLACIS_SLICES = 10;

export interface SteppedBuilt {
  built: Record<string, number>;
  /** 每个体块：东边缘 x、顶高，门禁据此核对由东往西只升不降、最高点等于规划高 */
  blocks: Array<{ eastX: number; top: number; kind: 'terrace' | 'glacis' }>;
}

export function buildSteppedStructure(box: BoxFn, w: number, d: number, h: number, pal: MonumentPalette): SteppedBuilt {
  const built: Record<string, number> = {};
  const blocks: SteppedBuilt['blocks'] = [];
  const add = (k: string) => (built[k] = (built[k] ?? 0) + 1);
  const east = w / 2;
  const nT = num('terraces', 'count');
  const terraceW = w * num('terraces', 'shareOfWidth');
  const terraceH = h * num('terraces', 'shareOfHeight');
  const glacisW = w * num('glacis', 'shareOfWidth');
  const plateauW = w * num('top_plateau', 'shareOfWidth');
  // 下段：每级向西退一格、向上升一格，块从东边缘一直铺到下段西界（高的盖住低的）
  const stepW = terraceW / nT;
  for (let k = 0; k < nT; k++) {
    const top = (terraceH * (k + 1)) / nT;
    const eastX = east - stepW * k;
    const bw = terraceW - stepW * k;
    box(bw, top, d, eastX - bw / 2, top / 2, 0, pal.rubble, 0.2, 6);
    blocks.push({ eastX, top, kind: 'terrace' });
    add('terraces');
  }
  // 上段：斜坡石衣，十层薄板，坡面由 terraceH 升到 h
  const glacisEast = east - terraceW;
  const sl = glacisW / GLACIS_SLICES;
  for (let j = 0; j < GLACIS_SLICES; j++) {
    const top = terraceH + ((h - terraceH) * (j + 1)) / GLACIS_SLICES;
    const eastX = glacisEast - sl * j;
    const bw = glacisW - sl * j;
    box(bw, top, d, eastX - bw / 2, top / 2, 0, pal.rubbleShade, 0.2, 6);
    blocks.push({ eastX, top, kind: 'glacis' });
  }
  add('glacis');
  // 顶部平台：与斜坡顶齐高，承大石结构
  box(plateauW, h, d, -east + plateauW / 2, h / 2, 0, pal.rubble, 0.2, 6);
  blocks.push({ eastX: -east + plateauW, top: h, kind: 'glacis' });
  add('top_plateau');
  return { built, blocks };
}

export interface LargeStoneBuilt {
  built: Record<string, number>;
  wallThicknessM: number;
}

export function buildLargeStone(box: BoxFn, w: number, d: number, h: number, pal: MonumentPalette): LargeStoneBuilt {
  const built: Record<string, number> = {};
  const t = num('large_walls', 'thicknessM');
  box(w, h, t, 0, h / 2, -d / 2 + t / 2, pal.rubble, 0.16, 3);
  box(w, h, t, 0, h / 2, d / 2 - t / 2, pal.rubble, 0.16, 3);
  box(t, h, d - t * 2, -w / 2 + t / 2, h / 2, 0, pal.rubble, 0.16, 3);
  box(t, h, d - t * 2, w / 2 - t / 2, h / 2, 0, pal.rubble, 0.16, 3);
  built.large_walls = 4;
  box(w - t * 2, 0.5, d - t * 2, 0, 0.25, 0, pal.rubbleShade, 0.16, 1);
  built.large_floor = 1;
  return { built, wallThicknessM: t };
}
