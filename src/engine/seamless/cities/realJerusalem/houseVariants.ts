/**
 * 民居母版变体与「一个变体由哪些盒子组成」（D-380）：houseField 烘母版、check:visual-spec 核对形制标准
 * visualSpecs/judean_house.json，两边调用同一个 emitVariant，不复制。只依赖 three 与两个外观套件，不碰贴图与 DOM。
 */
import type * as THREE from 'three';
import { buildDwellingAoe, type DwellingBoxPush } from '../judeanDwellingKit';
import { buildCourtyardAoe, buildMarketAoe } from '../judeanCompoundKit';
import type { HouseVariantKind } from './cityLayout';

/** 套件尺寸放大系数（AoE2 式略粗的细节，房屋本体仍为真实 8–19 米） */
export const KIT_SCALE = 1.2;

export interface VariantDef {
  kind: HouseVariantKind;
  w: number;
  d: number;
  h: number;
  seed: number;
}

export const VARIANTS: VariantDef[] = [
  { kind: 'dwelling', w: 10, d: 10, h: 5.4, seed: 11 },
  { kind: 'dwelling', w: 10, d: 10, h: 7.6, seed: 23 },
  { kind: 'dwelling', w: 10, d: 10, h: 5.0, seed: 37 },
  { kind: 'dwelling', w: 10, d: 10, h: 6.4, seed: 51 },
  { kind: 'courtyard', w: 16, d: 16, h: 6.2, seed: 7 },
  { kind: 'courtyard', w: 16, d: 16, h: 7.4, seed: 19 },
  { kind: 'market', w: 10.5, d: 10.5, h: 4.6, seed: 9 },
];

export type Bucket = 'stone' | 'plaster' | 'accent';

/** 一个母版变体的全部盒子（已乘 KIT_SCALE，单位米）：烘母版与门禁共用这一份 */
export function emitVariant(v: VariantDef, out: (b: Bucket, w: number, h: number, d: number, x: number, y: number, z: number, col: THREE.Color) => void): void {
  const push = (b: Bucket): DwellingBoxPush => (w, h, d, ox, oy, oz, col) =>
    out(b, w * KIT_SCALE, h * KIT_SCALE, d * KIT_SCALE, ox * KIT_SCALE, oy * KIT_SCALE, oz * KIT_SCALE, col);
  const kit = { stone: push('stone'), plaster: push('plaster'), accent: push('accent') };
  const shape = { w: v.w / KIT_SCALE, h: v.h / KIT_SCALE, d: v.d / KIT_SCALE, plinthSink: 5 / KIT_SCALE };
  if (v.kind === 'courtyard') buildCourtyardAoe(kit, shape, v.seed);
  else if (v.kind === 'market') buildMarketAoe(kit, shape, v.seed);
  else buildDwellingAoe(kit, shape, v.seed);
}
