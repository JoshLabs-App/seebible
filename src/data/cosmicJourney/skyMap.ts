/**
 * 真实全天星图的坐标与层级（事项 243 · T3）：只有数字和换算，不引入三维库，单测直接用。
 * 本文件只被按需下载的飞行包引用（realSkySphere.ts），主场景包和界面包都不引。
 */
import { GAL_CENTER_DIR, GAL_L90_DIR, GAL_NORTH_DIR, type Vec3 } from './galactic';
import { EQ_TO_GAL } from './nebulaCatalog';

const smooth01 = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** 淡入起点 */
export const SKY_FADE_IN: [number, number] = [1.5, 1.75];
/** 淡出区间（飞出银盘） */
export const SKY_FADE_OUT: [number, number] = [3.15, 3.35];
/** 星图可见（满）时程序背景星与程序光带各减掉多少 */
export const SKY_DIM_STARS = 0.7;
export const SKY_DIM_GLOW = 0.7;

/**
 * 银河模型坐标里的方向换成星图的图面坐标（u 向右、v 向上，0 到 1）；着色器里是同一套算法。
 * 赤经向左增加、图中心 0h：u = 0.5 - 赤经/2π，v = 0.5 + 赤纬/π。
 */
export function skyUvFromModelDir(d: Vec3): [number, number] {
  const dot = (a: Vec3) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
  const g = [dot(GAL_CENTER_DIR), dot(GAL_L90_DIR), dot(GAL_NORTH_DIR)];
  // 赤道 = 银道转换矩阵的转置 × 银道
  const e = [0, 1, 2].map((j) => EQ_TO_GAL[0][j] * g[0] + EQ_TO_GAL[1][j] * g[1] + EQ_TO_GAL[2][j] * g[2]);
  const ra = Math.atan2(e[1], e[0]);
  const dec = Math.asin(Math.max(-1, Math.min(1, e[2])));
  let u = 0.5 - ra / (Math.PI * 2);
  if (u < 0) u += 1;
  return [u, 0.5 + dec / Math.PI];
}

/** 星图在这一级的整体亮度（0–1） */
export function skyLevelWeight(level: number): number {
  return smooth01(SKY_FADE_IN[0], SKY_FADE_IN[1], level) * (1 - smooth01(SKY_FADE_OUT[0], SKY_FADE_OUT[1], level));
}

