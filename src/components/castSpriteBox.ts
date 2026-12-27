/**
 * 人物栏立绘的大小与占位（纯函数，单测 tests/cast-sprite-box.test.mjs）。
 *
 * - 站姿人物：等比缩放到同一显示高度、脚底同一条线（D-556），不拉伸。
 * - 躺着、坐着的（马槽里的婴孩、蒲草箱、褥子上的病人）：按真实高矮比例缩小，不放成站姿那么高（D-575）。
 * - 占位跟着图里人物的实际宽度走：宽的多占，窄的保持最小占位，谁也不压谁（D-575）。
 */

/** 图里人物实际像素范围，都是占方形显示框边长的比例（透明边不算） */
export interface SpriteBox {
  /** 高 */
  h: number;
  /** 脚底到框顶 */
  bottom: number;
  /** 宽 */
  w: number;
  /** 左右中心 */
  cx: number;
}

/** 站姿人物统一占显示框的高度 */
export const STAND_CONTENT = 0.9388;

interface LowPose {
  /** 与站立成人的高度比：马槽、蒲草箱高约 0.6 米，坐在地上的成人约 1 米 */
  ratio: number;
  /** 出图时量好的范围：图还没下载、或跨域读不了像素时先用它，占位不跳 */
  box: SpriteBox;
}

/** 不是站姿的立绘。以后新增躺、坐、襁褓的图，在这里登记一行 */
const LOW_POSES: Readonly<Record<string, LowPose>> = {
  // 马槽里的婴孩（路 2:7）
  '/sprites/persons/jesus/infant_manger.webp': { ratio: 0.36, box: { h: 0.613, bottom: 0.979, w: 0.916, cx: 0.499 } },
  // 蒲草箱里的摩西（出 2:3）
  '/sprites/persons/moses/infant_basket.webp': { ratio: 0.36, box: { h: 0.763, bottom: 0.977, w: 0.914, cx: 0.499 } },
  // 坐在褥子上的病人（约 5:5-8）
  '/sprites/persons/invalid_bethesda/prime_mat.webp': { ratio: 0.6, box: { h: 0.921, bottom: 0.980, w: 0.919, cx: 0.500 } },
};

export function lowPoseOf(spriteUrl: string): LowPose | undefined {
  const at = spriteUrl.indexOf('/sprites/');
  return LOW_POSES[(at >= 0 ? spriteUrl.slice(at) : spriteUrl).split('?')[0]];
}

/** 从 n×n 的像素（整张图铺满）量出范围；aspect = 图宽 / 图高，图按 object-fit: contain 放进方形框 */
export function boxFromPixels(d: ArrayLike<number>, n: number, aspect: number): SpriteBox | null {
  let top = n;
  let bot = 0;
  let left = n;
  let right = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (d[(y * n + x) * 4 + 3] <= 24) continue;
      if (y < top) top = y;
      if (y + 1 > bot) bot = y + 1;
      if (x < left) left = x;
      if (x + 1 > right) right = x + 1;
    }
  }
  if (bot <= top) return null;
  const fw = Math.min(1, aspect);
  const fh = Math.min(1, 1 / aspect);
  return {
    h: ((bot - top) / n) * fh,
    bottom: 0.5 + (bot / n - 0.5) * fh,
    w: ((right - left) / n) * fw,
    cx: 0.5 + ((left + right) / 2 / n - 0.5) * fw,
  };
}

export function castScale(box: SpriteBox, spriteUrl: string): number {
  const low = lowPoseOf(spriteUrl);
  if (low) return (low.ratio * STAND_CONTENT) / box.h;
  // 限幅：没登记的蹲、跪姿态不会被放成站姿那么高
  return Math.min(1.12, Math.max(0.85, STAND_CONTENT / box.h));
}

/** 写到 img 上的运行时变量；没量出来也没登记的返回 undefined，按原样显示 */
export function castSpriteVars(
  measured: SpriteBox | null | undefined,
  spriteUrl: string,
  flip: boolean,
): Record<string, string> | undefined {
  const box = measured ?? lowPoseOf(spriteUrl)?.box;
  if (!box) return undefined;
  const s = castScale(box, spriteUrl);
  const r = (v: number) => String(Math.round(v * 10000) / 10000);
  return {
    '--cast-cb': r(box.bottom),
    '--cast-cs': r(s),
    '--cast-cw': r(box.w * s),
    '--cast-cx': r((0.5 - box.cx) * s * (flip ? -1 : 1)),
  };
}
