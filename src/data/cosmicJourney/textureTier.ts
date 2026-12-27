/**
 * 太空段天体贴图的升降档规则（事项 243 · T2；纯数字，单测 tests/cosmos-bodies.test.mjs）。
 *
 * 进太空后每个天体先用 1K；镜头靠近哪一颗，那一颗升到这台设备能用的最高档（手机 2K，月球、金星桌面且网络好才 4K）；
 * 别的退回 1K；离开太空全部释放。「靠近」按视角半径算：天体半径 ÷ 离镜头的距离，越大越近。
 * 只用 data 里的数字，飞行包与单测共用，主场景包不引。
 */

/** 视角半径超过这个数才升档（约占屏幕高度 18%，1K 贴图开始显得糊） */
export const PROMOTE_RATIO = 0.07;
/** 已经升档的那颗，视角半径低于这个数才退回（比升档低，免得在边界上来回换） */
export const DEMOTE_RATIO = 0.045;
/** 另一颗要比正在升档的那颗大这么多倍才换（同样为了不来回换） */
export const SWITCH_MARGIN = 1.25;
/** 进太空开始取贴图的层级、离开后释放的层级（太阳系在 2.52 到 2.62 淡出；月球 1.3 起出现） */
export const BODY_LOAD_FROM = 1.28;
export const BODY_LOAD_TO = 2.7;
export const BODY_RELEASE_BELOW = 1.2;
export const BODY_RELEASE_ABOVE = 2.85;

export interface NearCandidate {
  id: string;
  /** 天体半径 ÷ 离镜头的距离 */
  ratio: number;
}

/** 这一刻该升档的是哪一颗（null = 都不升）；current 是现在已升档的那颗 */
export function pickNearBody(cands: readonly NearCandidate[], current: string | null): string | null {
  let best: NearCandidate | null = null;
  let cur: NearCandidate | null = null;
  for (const c of cands) {
    if (!(c.ratio > 0)) continue;
    if (!best || c.ratio > best.ratio) best = c;
    if (c.id === current) cur = c;
  }
  if (cur && cur.ratio >= DEMOTE_RATIO) {
    return best && best.id !== cur.id && best.ratio >= PROMOTE_RATIO && best.ratio > cur.ratio * SWITCH_MARGIN ? best.id : cur.id;
  }
  return best && best.ratio >= PROMOTE_RATIO ? best.id : null;
}

/** 这个层级需要不需要这些贴图在显存里 */
export function bodyTexturesWanted(level: number, held: boolean): boolean {
  if (level < BODY_RELEASE_BELOW || level > BODY_RELEASE_ABOVE) return false;
  if (held) return true;
  return level > BODY_LOAD_FROM && level < BODY_LOAD_TO;
}
