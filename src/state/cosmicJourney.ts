/**
 * 宇宙之旅（事项 216）的一点点全局状态：只放开关与信号，逻辑和界面在按需下载的
 * src/features/cosmic-journey/ 里。
 */

import { signal } from '@preact/signals';

export type JourneyStatus = 'idle' | 'playing' | 'paused' | 'ended';

/**
 * idle：没开始过旅程（嵌入模式、直接打开太空页），纯手动；
 * playing：在飞（人一动手就让位，停手自己接着飞）；paused：按了暂停键，一直停到再按继续；ended：到了「无限」。
 */
export const journeyStatus = signal<JourneyStatus>('idle');
/** 自增请求号：有人要求「从当前位置开始飞」 */
export const journeyStartRequest = signal<number>(0);
/** 天体名称不得压住经文：经文块上沿在画面里的纵坐标（像素），名称落在它下面就不出；没有经文时为无穷大 */
export const cosmicLabelFloorY = signal<number>(Number.POSITIVE_INFINITY);
/** 手正按着右边拉杆 */
export const journeyRailHeld = signal<boolean>(false);

function urlFlag(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get(key) === value;
  } catch {
    return false;
  }
}

/**
 * 太空段手动模式的「资料」开关：关（默认）= 只有画面、一节经文、一行小字；
 * 开 = 顶栏工具、行星切换、四角经文、遥测数字、行星标签都出来。
 * 网址带 hud=0（宿主不要顶栏，也就没有开关）时默认开着，免得资料点不到。
 */
export const cosmicDetailsOpen = signal<boolean>(urlFlag('hud', '0') || urlFlag('hud', 'false'));

let armed = false;
let pendingStart: { fromStart: boolean } | null = null;

/** 从地面把拉杆拖过「地球」进了太空：记一笔，这次松手就开始自动飞。嵌入模式不自动开始（force：人明确点了「巡礼」）。 */
export function armJourney(force = false): void {
  if (force || !urlFlag('embed', '1')) armed = true;
}

/** 请求开始自动飞行：fromStart = 从地球重新飞；否则从当前位置接着往外飞。界面层还没下载完也不丢，挂载时取走。 */
export function requestJourney(fromStart: boolean): void {
  pendingStart = { fromStart };
  journeyStartRequest.value += 1;
}

export function takeJourneyRequest(): { fromStart: boolean } | null {
  const p = pendingStart;
  pendingStart = null;
  return p;
}

export function isJourneyArmed(): boolean {
  return armed;
}

export function disarmJourney(): void {
  armed = false;
  pendingStart = null;
}

/** 拉杆被按住：自动飞行让位给人（导演减速到停），松手约 1 秒后从拉杆所在位置接着飞（第三轮：无感继续） */
export function noteRailGrab(): void {
  journeyRailHeld.value = true;
}

/** 拉杆松手：如果是刚从地面拖进太空的那一次，就开始自动飞 */
export function noteRailRelease(): void {
  journeyRailHeld.value = false;
  if (armed) {
    armed = false;
    requestJourney(false);
  }
}

/**
 * 「点一下就移动」的统一入口（T9）：点档位、「资料」选星体、路线上点天体都走这里，
 * 用同一套按时间加速的真飞行（缓加速、星线、缓减速、到了接着飞），不再瞬移。
 * 飞行界面层没挂上、嵌入模式、或目标在地球段（脚本外）时退回引擎自带的缓动。
 */
export interface JourneyFlyOptions {
  /** 飞行时长的下限与上限（秒，按距离在两者之间伸缩）；不给就用点一下的短程默认值 */
  minSec?: number;
  maxSec?: number;
}
export const journeyFlyRequest = signal<number>(0);
let pendingFly: ({ level: number } & JourneyFlyOptions) | null = null;
let flyLayerLive = false;

export function requestJourneyFlyTo(level: number, opts: JourneyFlyOptions = {}): void {
  pendingFly = { level, ...opts };
  journeyFlyRequest.value += 1;
}

export function takeJourneyFly(): ({ level: number } & JourneyFlyOptions) | null {
  const p = pendingFly;
  pendingFly = null;
  return p;
}

/** 飞行界面层挂上 / 卸下时登记，统一入口据此决定走真飞行还是退回引擎缓动 */
export function setFlyLayerLive(live: boolean): void {
  flyLayerLive = live;
  if (!live) pendingFly = null;
}

export function flyCosmicTo(world: { setCosmicLevel: (level: number, instant?: boolean) => void } | null | undefined, level: number): void {
  if (flyLayerLive && level >= 1.69 && !urlFlag('embed', '1')) requestJourneyFlyTo(level);
  else world?.setCosmicLevel(level, false);
}

/** 返回现场请求：宇宙之旅慢速倒放回地球后，由遥测层交回无缝地图（圣地现场） */
export const journeyReturnRequest = signal<number>(0);
let pendingReturn = false;
export function requestJourneyReturnToScene(): void {
  pendingReturn = true;
  journeyReturnRequest.value += 1;
}
export function takeJourneyReturnToScene(): boolean {
  const p = pendingReturn;
  pendingReturn = false;
  return p;
}
