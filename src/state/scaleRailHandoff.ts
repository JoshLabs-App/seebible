/**
 * 远近拉杆在地面段与太空段之间交接的闸（D-538）。
 *
 * 快速来回拖时，同一时刻只准有一次交接在路上：已经发出、对面画面还没挂好之前，
 * 不再发第二次，也不发反方向的，免得两套画面抢镜头。对面拉杆挂上时放闸。
 */

import { RAIL_SPACE_ENTRY_LEVEL } from '../data/scaleRulerSpec';

export type RailRealm = 'ground' | 'space';

/** 闸最多关这么久：交接万一没成（分包下载失败等），到点自动放开，不会把拉杆卡死 */
const LATCH_MAX_MS = 6000;

let pendingTo: RailRealm | null = null;
let pendingAt = 0;
/** 去太空的交接先等地图退场动画，这段时间还能撤销；真正开始切画面后就不能撤了 */
let committed = false;
let cancelled = false;
/** 拉杆交进太空后该落在哪一级 */
let spaceEntry: { level: number; fly: boolean } | null = null;
/** 进太空后要沿路线飞去的目标层级（飞行界面层挂上后取走，T9）；等于 RAIL_FLY_FROM_START 就是从地球起照常自动飞 */
let spaceFly: number | null = null;
export const RAIL_FLY_FROM_START = 1.7;

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function isRailHandoffPending(): boolean {
  if (pendingTo && now() - pendingAt > LATCH_MAX_MS) pendingTo = null;
  return pendingTo !== null;
}

/** 发起一次交接；已有交接在路上就不发，返回 false */
export function requestRailHandoff(to: RailRealm, run: () => void): boolean {
  if (isRailHandoffPending()) return false;
  pendingTo = to;
  pendingAt = now();
  committed = to === 'ground';
  cancelled = false;
  run();
  return true;
}

/** 去太空的交接还没真正切画面时，人又拉回地面：撤销 */
export function cancelRailHandoffToSpace(): void {
  if (pendingTo !== 'space' || committed) return;
  cancelled = true;
  pendingTo = null;
  spaceEntry = null;
  spaceFly = null;
}

/** 真正切画面前问一次：被撤销了返回 true、不切；没撤销则从此不可撤 */
export function consumeRailHandoffCancel(): boolean {
  const was = cancelled;
  cancelled = false;
  if (!was && pendingTo === 'space') committed = true;
  return was;
}

/** 某一段的拉杆挂好了：放闸 */
export function settleRailHandoff(realm: RailRealm): void {
  if (pendingTo === realm) pendingTo = null;
  if (realm === 'ground') {
    spaceEntry = null;
    spaceFly = null;
  }
}

/**
 * 记下进太空后该落在哪一级。fly = false：手正拖着，直接落在手的位置；
 * fly = true：先落在交接那一级（地球大小接得上），再由飞行界面层按时间加速一路飞过去（T9，不再瞬移）。
 */
export function setRailSpaceEntry(level: number | null, fly = false): void {
  spaceEntry = level === null ? null : { level, fly };
  spaceFly = level !== null && fly ? level : null;
}

/** 飞行界面层挂上时取走「进太空后要飞去哪」（取完即清） */
export function takeRailSpaceFly(): number | null {
  const lv = spaceFly;
  spaceFly = null;
  return lv;
}

/** 宇宙层就位时调用：有拉杆留下的落点就应用（取完即清） */
export function applyRailSpaceEntry(setLevel: (level: number, instant: boolean) => void): void {
  const entry = spaceEntry;
  spaceEntry = null;
  if (!entry) return;
  if (entry.fly) {
    setLevel(RAIL_SPACE_ENTRY_LEVEL, true);
  } else {
    setLevel(entry.level, true);
  }
}
